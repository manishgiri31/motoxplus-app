/* eslint-disable */
// Session-retention test for the offline cold-start fix.
//
//   node scripts/test-auth-session.js
//
// The project has no JS test runner, so this loads the REAL api/client.ts
// (transpiled with sucrase, already in node_modules) and auth/sessionPolicy.ts
// under plain Node, with React Native-only modules stubbed and axios driven by
// a scripted adapter. It replays the cold-start call (GET /mobile/auth/me) and
// checks whether the stored tokens survive and whether AuthProvider's
// decision (isSessionRejection) would clear the session.

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { transform } = require('sucrase');
const axios = require('axios');

const root = path.resolve(__dirname, '..');

// ---- stubs -----------------------------------------------------------------
const store = { tokens: null };
const events = { authFailures: 0 };
const stubs = {
  '@/auth/secureStorage': {
    secureStorage: {
      getTokens: async () => store.tokens,
      setTokens: async (t) => {
        store.tokens = { ...t };
      },
      clearTokens: async () => {
        store.tokens = null;
      },
    },
  },
  '@/auth/authEvents': {
    emitAuthFailure: () => {
      events.authFailures += 1;
    },
    emitVerificationRequired: () => {},
  },
  '@/config/env': { env: { apiUrl: 'http://api.test' } },
  '@/utils/haptics': { HapticService: { error: () => {} } },
  '@/utils/logger': {
    logger: { info() {}, request() {}, response() {}, networkError() {} },
  },
};

// ---- tiny TS loader ----------------------------------------------------------
const cache = new Map();
function loadTs(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const src = fs.readFileSync(file, 'utf8');
  const { code } = transform(src, { transforms: ['typescript', 'imports'], filePath: file });
  const mod = { exports: {} };
  cache.set(file, mod);
  const localRequire = (spec) => {
    if (stubs[spec]) return stubs[spec];
    let target = null;
    if (spec.startsWith('@/')) target = path.join(root, spec.slice(2));
    else if (spec.startsWith('.')) target = path.resolve(path.dirname(file), spec);
    if (target) {
      for (const ext of ['.ts', '.tsx']) if (fs.existsSync(target + ext)) return loadTs(target + ext);
    }
    return Module.createRequire(file)(spec);
  };
  new Function('require', 'module', 'exports', code)(localRequire, mod, mod.exports);
  return mod.exports;
}

// ---- scripted network ----------------------------------------------------------
// routes: { 'GET /mobile/auth/me': [step, step, ...] } — each request consumes
// the next step; the last one repeats. A step is a status number or 'network'.
let routes = {};
const calls = [];
axios.defaults.adapter = async (config) => {
  const key = `${(config.method || 'get').toUpperCase()} ${config.url}`;
  calls.push(key);
  const queue = routes[key] || [500];
  const step = queue.length > 1 ? queue.shift() : queue[0];
  if (step === 'network') {
    throw new axios.AxiosError('Network Error', 'ERR_NETWORK', config, {});
  }
  if (step === 'timeout') {
    throw new axios.AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED', config, {});
  }
  const body =
    step === 200 && key === 'POST /mobile/auth/refresh'
      ? { accessToken: 'new-access', refreshToken: 'new-refresh' }
      : step === 200
        ? { ok: true }
        : { error: `status ${step}` };
  const response = { data: body, status: step, statusText: String(step), headers: {}, config, request: {} };
  if (step >= 200 && step < 300) return response;
  throw new axios.AxiosError(`Request failed with status code ${step}`, 'ERR_BAD_RESPONSE', config, {}, response);
};

// Loaded after the adapter is set: axios.create() copies defaults.
const { apiClient } = loadTs(path.join(root, 'api/client.ts'));
const { isSessionRejection } = loadTs(path.join(root, 'auth/sessionPolicy.ts'));
const {
  canAccessApp,
  canAccessDealerApp,
  getWorkspaceMode,
  getAvailableWorkspaces,
} = loadTs(path.join(root, 'auth/access.ts'));
const { authService } = loadTs(path.join(root, 'api/services/authService.ts'));
const { calculateCartTotals } = loadTs(path.join(root, 'utils/cartTotals.ts'));

// Mirrors AuthProvider#restoreSession's catch branch.
async function coldStart() {
  try {
    await apiClient.get('/mobile/auth/me');
    return 'signed-in';
  } catch (err) {
    if (isSessionRejection(err)) {
      store.tokens = null; // clearSession()
      return 'logged-out';
    }
    return 'offline';
  }
}

const cases = [
  { name: 'network error keeps tokens', routes: { 'GET /mobile/auth/me': ['network'] }, expect: 'offline', tokensKept: true },
  { name: 'timeout keeps tokens', routes: { 'GET /mobile/auth/me': ['timeout'] }, expect: 'offline', tokensKept: true },
  { name: '500 keeps tokens', routes: { 'GET /mobile/auth/me': [500] }, expect: 'offline', tokensKept: true },
  {
    name: '401, refresh offline -> keeps tokens',
    routes: { 'GET /mobile/auth/me': [401], 'POST /mobile/auth/refresh': ['network'] },
    expect: 'offline',
    tokensKept: true,
  },
  {
    name: '401, refresh 500 -> keeps tokens',
    routes: { 'GET /mobile/auth/me': [401], 'POST /mobile/auth/refresh': [500] },
    expect: 'offline',
    tokensKept: true,
  },
  {
    name: '401, refresh 401 -> clears tokens',
    routes: { 'GET /mobile/auth/me': [401], 'POST /mobile/auth/refresh': [401] },
    expect: 'logged-out',
    tokensKept: false,
    authFailure: true,
  },
  {
    name: '401, refresh 403 -> clears tokens',
    routes: { 'GET /mobile/auth/me': [401], 'POST /mobile/auth/refresh': [403] },
    expect: 'logged-out',
    tokensKept: false,
    authFailure: true,
  },
  { name: '403 on /me clears tokens', routes: { 'GET /mobile/auth/me': [403] }, expect: 'logged-out', tokensKept: false },
  {
    name: '401, refresh ok, replay ok -> signed in',
    routes: { 'GET /mobile/auth/me': [401, 200], 'POST /mobile/auth/refresh': [200] },
    expect: 'signed-in',
    tokensKept: true,
  },
];

(async () => {
  let failed = 0;
  for (const c of cases) {
    store.tokens = { accessToken: 'old-access', refreshToken: 'old-refresh' };
    events.authFailures = 0;
    calls.length = 0;
    routes = JSON.parse(JSON.stringify(c.routes));
    const outcome = await coldStart();
    const kept = store.tokens !== null;
    const problems = [];
    if (outcome !== c.expect) problems.push(`outcome ${outcome}, expected ${c.expect}`);
    if (kept !== c.tokensKept) problems.push(`tokens ${kept ? 'kept' : 'cleared'}`);
    if (c.authFailure && events.authFailures === 0) problems.push('no auth-failure event');
    if (!c.authFailure && events.authFailures > 0) problems.push('unexpected auth-failure event');
    if (problems.length) failed += 1;
    console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${c.name}${problems.length ? '  -> ' + problems.join('; ') : ''}`);
  }
  // --- Dual-role B2C + B2B access & workspace switching checks ----------------
  const b2cUser = {
    id: 'u1',
    name: 'Asha Retail',
    email: 'asha@example.com',
    role: 'CUSTOMER',
    emailVerified: true,
    mobileVerified: true,
    isActive: true,
    customer: {
      id: 'c1',
      deliveryAddress: '12 MG Road',
      deliveryCity: 'Pune',
      deliveryState: 'Maharashtra',
      deliveryPincode: '411001',
    },
  };
  const activeDealer = {
    id: 'd1',
    companyName: 'Asha Spares',
    ownerName: 'Asha Retail',
    phone: '9876543210',
    state: 'Maharashtra',
    city: 'Pune',
    address: '12 MG Road',
    pincode: '411001',
    gstNumber: null,
    status: 'ACTIVE',
    creditLimit: 50000,
  };
  const pendingDealer = { ...activeDealer, status: 'PENDING' };

  const unitChecks = [
    {
      name: 'CUSTOMER (B2C) without dealer enters app in B2C mode',
      run: () => {
        if (!canAccessApp(b2cUser, null)) throw new Error('expected canAccessApp true for CUSTOMER');
        if (canAccessDealerApp(b2cUser, null)) throw new Error('expected canAccessDealerApp false for CUSTOMER');
        if (getWorkspaceMode(b2cUser, null) !== 'B2C') throw new Error('expected B2C mode');
      },
    },
    {
      name: 'CUSTOMER (B2C) with PENDING dealer stays B2C and is not blocked',
      run: () => {
        if (!canAccessApp(b2cUser, pendingDealer)) throw new Error('expected CUSTOMER with pending dealer allowed');
        if (getWorkspaceMode(b2cUser, pendingDealer) !== 'B2C') throw new Error('expected B2C mode');
      },
    },
    {
      name: 'DEALER ACTIVE (B2B) enters app in B2B mode; PENDING DEALER denied',
      run: () => {
        const b2bUser = { ...b2cUser, role: 'DEALER' };
        if (!canAccessApp(b2bUser, activeDealer) || !canAccessDealerApp(b2bUser, activeDealer)) {
          throw new Error('expected ACTIVE DEALER allowed');
        }
        if (getWorkspaceMode(b2bUser, activeDealer) !== 'B2B') throw new Error('expected B2B mode');
        if (canAccessApp(b2bUser, pendingDealer)) throw new Error('expected PENDING DEALER rejected');
      },
    },
    {
      name: 'Staff/admin/disabled roles denied cleanly',
      run: () => {
        if (canAccessApp({ ...b2cUser, role: 'STAFF' }, null)) throw new Error('STAFF must be denied');
        if (canAccessApp({ ...b2cUser, role: 'ADMIN' }, null)) throw new Error('ADMIN must be denied');
        if (canAccessApp({ ...b2cUser, isActive: false }, null)) throw new Error('inactive CUSTOMER must be denied');
      },
    },
    {
      name: 'Dual-profile account exposes CUSTOMER + DEALER workspaces & switchWorkspace updates tokens',
      run: async () => {
        const spaces = getAvailableWorkspaces(b2cUser, activeDealer);
        if (!spaces.includes('CUSTOMER') || !spaces.includes('DEALER')) {
          throw new Error(`expected both workspaces, got ${JSON.stringify(spaces)}`);
        }
        store.tokens = { accessToken: 'b2c-access', refreshToken: 'b2c-refresh' };
        const prevAdapter = apiClient.defaults.adapter;
        try {
          apiClient.defaults.adapter = async (config) => ({
            data: {
              workspace: 'DEALER',
              redirectTo: '/dealer/dashboard',
              accessToken: 'b2b-access',
              refreshToken: 'b2b-refresh',
            },
            status: 200,
            statusText: '200',
            headers: {},
            config,
            request: {},
          });
          const res = await authService.switchWorkspace('DEALER');
          if (res.workspace !== 'DEALER') throw new Error('expected workspace DEALER');
          if (store.tokens?.accessToken !== 'b2b-access' || store.tokens?.refreshToken !== 'b2b-refresh') {
            throw new Error('expected tokens updated after workspace switch');
          }
        } finally {
          apiClient.defaults.adapter = prevAdapter;
        }
      },
    },
    {
      name: 'Cart totals reverse-compute GST in B2C (MRP) vs add GST in B2B',
      run: () => {
        const sampleItem = {
          id: 'i1',
          cartId: 'c1',
          productId: 'p1',
          variantId: null,
          quantity: 1,
          product: { price: 1000, mrp: 1180, gstRate: 18, moq: 5 },
          variant: null,
        };
        const b2c = calculateCartTotals([sampleItem], 'B2C');
        const b2b = calculateCartTotals([sampleItem], 'B2B');
        if (b2c.subtotal !== 1000 || b2c.gstAmount !== 180) {
          throw new Error(`unexpected B2C reverse GST: ${JSON.stringify(b2c)}`);
        }
        if (b2b.subtotal !== 1000 || b2b.gstAmount !== 180) {
          throw new Error(`unexpected B2B GST: ${JSON.stringify(b2b)}`);
        }
      },
    },
  ];

  for (const u of unitChecks) {
    try {
      await u.run();
      console.log(`PASS  ${u.name}`);
    } catch (e) {
      failed += 1;
      console.log(`FAIL  ${u.name}  -> ${e.message}`);
    }
  }

  const totalCount = cases.length + unitChecks.length;
  console.log(`\n${totalCount - failed}/${totalCount} passed`);
  process.exit(failed ? 1 : 0);
})();
