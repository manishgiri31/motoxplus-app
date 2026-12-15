/* eslint-disable */
// Unit checks for segment classification, taxonomy scoping, live segment stats,
// 14 part sections, brand slug resolution, sorting, and queryKeys caching:
//   node scripts/test-vehicle-segments.js

const fs = require('fs');
const path = require('path');
const Module = require('module');
const { transform } = require('sucrase');

const root = path.resolve(__dirname, '..');
const stubs = {
  '@/api/client': { apiClient: {} },
};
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

const {
  classifyModelSegment,
  computeSegmentStats,
  filterTaxonomyBySegment,
  filterProductsBySegmentAndVehicle,
  resolveBrandSlug,
  SPECIFIC_SEGMENTS,
  toStorefrontSegmentSlug,
} = loadTs(path.join(root, 'utils/vehicleSegments.ts'));
const { VEHICLE_PART_SECTIONS } = loadTs(path.join(root, 'utils/vehicleSections.ts'));
const { queryKeys } = loadTs(path.join(root, 'api/queryKeys.ts'));
const { getImageSource, normalizeImageUrl } = loadTs(path.join(root, 'utils/image.ts'));
const { sortProducts, toServerSortParam } = loadTs(path.join(root, 'utils/sortProducts.ts'));

const taxonomy = [
  {
    id: 'b-hero',
    name: 'Hero',
    slug: 'hero',
    logoUrl: null,
    models: [
      { id: 'm-splendor', name: 'Splendor+', slug: 'splendor-plus', category: 'MOTORCYCLE', segment: 'two-wheeler', partCount: 120, heroImage: null, variants: [] },
      { id: 'm-vida', name: 'Vida V1', slug: 'vida-v1', category: 'SCOOTER', powertrain: 'ELECTRIC', segment: 'e-vehicle', partCount: 18, heroImage: null, variants: [] },
    ],
  },
  {
    id: 'b-maruti',
    name: 'Maruti Suzuki',
    slug: 'maruti-suzuki',
    logoUrl: null,
    models: [
      { id: 'm-swift', name: 'Swift', slug: 'swift', category: 'FOUR_WHEELER', segment: 'four-wheeler', partCount: 450, heroImage: null, variants: [] },
    ],
  },
  {
    id: 'b-tata',
    name: 'Tata Motors',
    slug: 'tata-motors',
    logoUrl: null,
    models: [
      { id: 'm-ace', name: 'Ace Gold', slug: 'ace-gold', category: 'SMALL_COMMERCIAL', segment: 'commercial', partCount: 95, heroImage: null, variants: [] },
    ],
  },
];

const products = [
  { id: 'p1', name: 'Splendor Brake Shoe', category: { name: 'Braking', slug: 'braking' }, compatibility: ['Hero Splendor+'] },
  { id: 'p2', name: 'Swift Air Filter', category: { name: 'Filters', slug: 'filters' }, compatibility: ['Maruti Suzuki Swift'] },
  { id: 'p3', name: 'Tata Ace Clutch Plate', category: { name: 'Clutch', slug: 'clutch' }, compatibility: ['Tata Ace Gold'] },
  { id: 'p4', name: 'Vida EV Charger 60V', category: { name: 'Electrical', slug: 'electrical' }, compatibility: ['Vida V1'] },
  { id: 'p5', name: 'Unlisted 4W Radiator Cap', category: { name: 'Cooling', slug: 'cooling' }, compatibility: [] },
];

const tests = [
  {
    name: 'classifyModelSegment and toStorefrontSegmentSlug handle production lowercase + enum keys',
    run: () => {
      if (classifyModelSegment(taxonomy[0].models[0]) !== 'TWO_WHEELER') throw new Error('Splendor+ should be TWO_WHEELER');
      if (classifyModelSegment(taxonomy[0].models[1]) !== 'E_VEHICLE') throw new Error('Vida V1 electric should be E_VEHICLE');
      if (classifyModelSegment(taxonomy[1].models[0]) !== 'FOUR_WHEELER') throw new Error('Swift should be FOUR_WHEELER');
      if (classifyModelSegment(taxonomy[2].models[0]) !== 'COMMERCIAL') throw new Error('Ace Gold should be COMMERCIAL');
      if (toStorefrontSegmentSlug('FOUR_WHEELER') !== 'four-wheeler') throw new Error('expected four-wheeler');
      if (toStorefrontSegmentSlug('e-vehicle') !== 'e-vehicle') throw new Error('expected e-vehicle');
      if (resolveBrandSlug({ name: 'Maruti Suzuki' }) !== 'maruti-suzuki') throw new Error('expected maruti-suzuki slug');
    },
  },
  {
    name: 'computeSegmentStats and filterTaxonomyBySegment aggregate brands, models & live part counts',
    run: () => {
      const stats = computeSegmentStats(taxonomy);
      if (stats.TWO_WHEELER.parts !== 120 || stats.FOUR_WHEELER.parts !== 450 || stats.COMMERCIAL.parts !== 95 || stats.E_VEHICLE.parts !== 18) {
        throw new Error(`unexpected stats: ${JSON.stringify(stats)}`);
      }
      const twoW = filterTaxonomyBySegment(taxonomy, 'two-wheeler');
      if (twoW.length !== 1 || twoW[0].id !== 'b-hero' || twoW[0].models.length !== 1) {
        throw new Error(`unexpected two-wheeler taxonomy: ${JSON.stringify(twoW)}`);
      }
    },
  },
  {
    name: 'All 14 VehiclePartSections including Cooling, Filters & Steering are registered',
    run: () => {
      if (VEHICLE_PART_SECTIONS.length !== 14) throw new Error(`expected 14 sections, got ${VEHICLE_PART_SECTIONS.length}`);
      const slugs = new Set(VEHICLE_PART_SECTIONS.map((s) => s.slug));
      for (const req of ['engine', 'braking', 'cooling', 'filters', 'steering', 'exhaust']) {
        if (!slugs.has(req)) throw new Error(`missing section slug: ${req}`);
      }
    },
  },
  {
    name: 'filterProductsBySegmentAndVehicle strictly scopes offline cache and preserves server-matched 4W rows',
    run: () => {
      const twoWParts = filterProductsBySegmentAndVehicle(
        products,
        { segment: 'TWO_WHEELER', brand: { id: 'b-hero', name: 'Hero' }, vehicle: null, serverFiltered: false },
        taxonomy
      );
      if (twoWParts.length !== 1 || twoWParts[0].id !== 'p1') {
        throw new Error(`expected only p1 offline in TWO_WHEELER, got ${twoWParts.map((p) => p.id)}`);
      }
      const server4W = filterProductsBySegmentAndVehicle(
        [products[1], products[4]],
        { segment: 'FOUR_WHEELER', brand: { id: 'b-maruti', name: 'Maruti Suzuki' }, vehicle: null, serverFiltered: true },
        taxonomy
      );
      if (server4W.length !== 2) throw new Error('expected serverFiltered=true to keep backend ProductCompatibility rows');
    },
  },
  {
    name: 'queryKeys & server/client sorting handle popular, brand_asc, category_asc, price_asc, newest',
    run: () => {
      const k1 = JSON.stringify(queryKeys.products.list({ segment: 'TWO_WHEELER', brand: 'hero', section: 'braking', sort: 'brand_asc' }));
      const k2 = JSON.stringify(queryKeys.products.list({ segment: 'FOUR_WHEELER', brand: 'maruti-suzuki', section: 'cooling', sort: 'category_asc' }));
      if (k1 === k2) throw new Error('expected distinct query keys across segments, sections, and sort modes');
      if (toServerSortParam('brand_asc') !== 'brand_asc' || toServerSortParam('newest') !== 'popular') {
        throw new Error('unexpected toServerSortParam mapping');
      }

      const items = [
        { id: '1', name: 'Z Pad', brand: 'Zeta', price: 300, mrp: 900, createdAt: '2026-10-01T00:00:00Z', category: { name: 'Mudguards', slug: 'mudguards' } },
        { id: '2', name: 'A Bearing', brand: 'Alpha', price: 500, mrp: 600, createdAt: '2026-12-01T00:00:00Z', category: { name: 'Brake Shoes', slug: 'brake-shoes' } },
        { id: '3', name: 'B Bulb', brand: 'Alpha', price: 200, mrp: 800, createdAt: '2026-11-01T00:00:00Z', category: { name: 'Bearings', slug: 'bearings' } },
      ];
      if (sortProducts(items, 'brand_asc').map((p) => p.id).join(',') !== '3,2,1') throw new Error('unexpected brand_asc order');
      if (sortProducts(items, 'category_asc').map((p) => p.id).join(',') !== '3,2,1') throw new Error('unexpected category_asc order');
      if (sortProducts(items, 'price_asc', 'B2C').map((p) => p.id).join(',') !== '2,3,1') throw new Error('unexpected B2C price_asc order');
      if (sortProducts(items, 'newest').map((p) => p.id).join(',') !== '2,3,1') throw new Error('unexpected newest order');
    },
  },
  {
    name: 'Image URL normalizer prefixes relative paths and Commercial shortTag is CV',
    run: () => {
      if (normalizeImageUrl('/vehicles/foo.webp') !== 'https://motoxplus.com/vehicles/foo.webp') {
        throw new Error('expected relative path to resolve against https://motoxplus.com');
      }
      if (normalizeImageUrl('//cdn.example.com/a.webp') !== 'https://cdn.example.com/a.webp') {
        throw new Error('expected protocol-relative URL to resolve with https:');
      }
      if (normalizeImageUrl('   ') !== undefined) throw new Error('expected whitespace URL to return undefined');
      const src = getImageSource('/a.png');
      if (!src || src.uri !== 'https://motoxplus.com/a.png') throw new Error('unexpected getImageSource output');
      const commercial = SPECIFIC_SEGMENTS.find((s) => s.id === 'COMMERCIAL');
      if (!commercial || commercial.shortTag !== 'CV') throw new Error('expected COMMERCIAL shortTag to be CV');
    },
  },
];

let failed = 0;
for (const t of tests) {
  try {
    t.run();
    console.log(`PASS  ${t.name}`);
  } catch (e) {
    failed += 1;
    console.log(`FAIL  ${t.name} -> ${e.message}`);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
