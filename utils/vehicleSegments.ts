import type {
  Product,
  SpecificVehicleSegment,
  StorefrontSegmentSlug,
  VehicleSegment,
  VehicleTaxonomyBrand,
  VehicleTaxonomyModel,
} from '@/api/types';

export interface SegmentDefinition {
  id: SpecificVehicleSegment;
  slug: StorefrontSegmentSlug;
  label: string;
  shortTag: '2W' | '4W' | 'CV' | 'EV';
  description: string;
  icon: 'bike' | 'car' | 'truck' | 'zap';
}

export const SPECIFIC_SEGMENTS: readonly SegmentDefinition[] = [
  {
    id: 'TWO_WHEELER',
    slug: 'two-wheeler',
    label: 'Two Wheeler',
    shortTag: '2W',
    description: 'Motorcycles & scooters',
    icon: 'bike',
  },
  {
    id: 'FOUR_WHEELER',
    slug: 'four-wheeler',
    label: 'Four Wheeler',
    shortTag: '4W',
    description: 'Cars, hatchbacks & SUVs',
    icon: 'car',
  },
  {
    id: 'COMMERCIAL',
    slug: 'commercial',
    label: 'Commercial',
    shortTag: 'CV',
    description: '3W, pickups, trucks & buses',
    icon: 'truck',
  },
  {
    id: 'E_VEHICLE',
    slug: 'e-vehicle',
    label: 'E-Vehicle',
    shortTag: 'EV',
    description: 'Electric scooters, 3W & EVs',
    icon: 'zap',
  },
] as const;

export const ALL_SEGMENT_PILLS: readonly { id: VehicleSegment; label: string; shortTag: string }[] = [
  { id: 'ALL', label: 'All', shortTag: 'ALL' },
  ...SPECIFIC_SEGMENTS.map((s) => ({ id: s.id, label: s.label, shortTag: s.shortTag })),
];

const SEGMENT_BY_ID = new Map<SpecificVehicleSegment, SegmentDefinition>(
  SPECIFIC_SEGMENTS.map((s) => [s.id, s])
);

const ALIAS_TO_SEGMENT: Record<string, SpecificVehicleSegment> = {
  two_wheeler: 'TWO_WHEELER',
  'two-wheeler': 'TWO_WHEELER',
  'two-wheelers': 'TWO_WHEELER',
  '2w': 'TWO_WHEELER',
  four_wheeler: 'FOUR_WHEELER',
  'four-wheeler': 'FOUR_WHEELER',
  'four-wheelers': 'FOUR_WHEELER',
  'passenger-car': 'FOUR_WHEELER',
  passenger_car: 'FOUR_WHEELER',
  '4w': 'FOUR_WHEELER',
  commercial: 'COMMERCIAL',
  'commercial-vehicles': 'COMMERCIAL',
  commercial_vehicle: 'COMMERCIAL',
  cv: 'COMMERCIAL',
  e_vehicle: 'E_VEHICLE',
  'e-vehicle': 'E_VEHICLE',
  'e-vehicles': 'E_VEHICLE',
  electric: 'E_VEHICLE',
  ev: 'E_VEHICLE',
};

export function parseVehicleSegment(value: unknown): SpecificVehicleSegment | null {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  return ALIAS_TO_SEGMENT[key] ?? null;
}

export function isSpecificVehicleSegment(value: unknown): value is SpecificVehicleSegment {
  return value === 'TWO_WHEELER' || value === 'FOUR_WHEELER' || value === 'COMMERCIAL' || value === 'E_VEHICLE';
}

export function getSegmentDefinition(segment: VehicleSegment | string | null | undefined): SegmentDefinition | null {
  if (!segment || segment === 'ALL') return null;
  const parsed = parseVehicleSegment(segment);
  return parsed ? SEGMENT_BY_ID.get(parsed) ?? null : null;
}

export function toStorefrontSegmentSlug(segment: VehicleSegment | string | null | undefined): StorefrontSegmentSlug | undefined {
  return getSegmentDefinition(segment)?.slug;
}

export function resolveBrandSlug(brand: { slug?: string | null; name: string } | null | undefined): string | undefined {
  if (!brand) return undefined;
  const raw = brand.slug?.trim();
  if (raw) return raw;
  const slug = brand.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || undefined;
}

export function classifyModelSegment(
  model: Pick<VehicleTaxonomyModel, 'category' | 'name' | 'slug' | 'segment' | 'powertrain'>
): SpecificVehicleSegment {
  const explicit = parseVehicleSegment(model.segment);
  if (explicit) return explicit;

  if (model.powertrain?.toUpperCase() === 'ELECTRIC') return 'E_VEHICLE';

  const cat = model.category?.toUpperCase() ?? '';
  const hay = `${model.name} ${model.slug}`.toLowerCase();

  if (cat.includes('ELECTRIC') || cat === 'EV' || cat === 'E_VEHICLE') return 'E_VEHICLE';
  if (/\b(ev|e-?tron|everito|e-rickshaw|e-auto|ather|chetak|iqube|ola s1|vida|tiago\.ev|nexon\.ev)\b/i.test(hay)) {
    return 'E_VEHICLE';
  }

  if (
    cat === 'FOUR_WHEELER' ||
    cat === 'CAR' ||
    cat === 'SUV' ||
    cat === 'PASSENGER_CAR' ||
    cat === 'HATCHBACK' ||
    cat === 'SEDAN' ||
    cat === 'MPV'
  ) {
    return 'FOUR_WHEELER';
  }

  if (
    cat === 'THREE_WHEELER_PASSENGER' ||
    cat === 'THREE_WHEELER_CARGO' ||
    cat === 'SMALL_COMMERCIAL' ||
    cat === 'LIGHT_TRUCK' ||
    cat === 'HEAVY_TRUCK' ||
    cat === 'BUS' ||
    cat === 'COMMERCIAL'
  ) {
    return 'COMMERCIAL';
  }

  return 'TWO_WHEELER';
}

export function filterTaxonomyBySegment(
  brands: VehicleTaxonomyBrand[],
  segment: VehicleSegment | string
): VehicleTaxonomyBrand[] {
  const target = segment === 'ALL' ? null : parseVehicleSegment(segment);
  if (!target) return brands;
  return brands
    .map((brand): VehicleTaxonomyBrand | null => {
      const models = brand.models.filter((m) => classifyModelSegment(m) === target);
      if (models.length === 0) return null;
      const partCount = models.reduce((sum, m) => sum + (m.partCount ?? 0), 0);
      return {
        ...brand,
        logoUrl: brand.logoUrl ?? brand.logo ?? null,
        modelCount: models.length,
        partCount: partCount > 0 ? partCount : brand.partCount,
        models,
      };
    })
    .filter((b): b is VehicleTaxonomyBrand => b !== null);
}

export interface SegmentStats {
  brands: number;
  models: number;
  parts: number;
}

export function computeSegmentStats(
  brands: VehicleTaxonomyBrand[]
): Record<SpecificVehicleSegment, SegmentStats> {
  const out: Record<SpecificVehicleSegment, SegmentStats> = {
    TWO_WHEELER: { brands: 0, models: 0, parts: 0 },
    FOUR_WHEELER: { brands: 0, models: 0, parts: 0 },
    COMMERCIAL: { brands: 0, models: 0, parts: 0 },
    E_VEHICLE: { brands: 0, models: 0, parts: 0 },
  };
  if (brands.length === 0) return out;

  for (const seg of SPECIFIC_SEGMENTS) {
    const scoped = filterTaxonomyBySegment(brands, seg.id);
    out[seg.id] = {
      brands: scoped.length,
      models: scoped.reduce((sum, b) => sum + b.models.length, 0),
      parts: scoped.reduce(
        (sum, b) => sum + b.models.reduce((mSum, m) => mSum + (m.partCount ?? 0), 0),
        0
      ),
    };
  }
  return out;
}

const EV_KEYWORD_RE = /\b(ev|electric|e-rickshaw|e-auto|lithium|bms|bldc|hub motor|charger 48v|60v|72v|ather|ola|chetak|iqube|vida|e-?tron|everito)\b/i;
const CV_KEYWORD_RE = /\b(truck|bus|lorry|trailer|tipper|tractor|cargo|three wheeler|3w|auto rickshaw|ape|ace|bolero pik|dost|eicher|bharatbenz|ashok leyland|lcv|hcv|commercial)\b/i;
const FOUR_W_KEYWORD_RE = /\b(car|suv|sedan|hatchback|4w|four wheeler|maruti|suzuki swift|alto|wagonr|baleno|dzire|hyundai|creta|verna|punch|nexon|safari|harrier|innova|fortuner|scorpio|xuv|city|civic|ford|chevrolet|opel|kia|jeep|volvo|jaguar|land rover|isuzu|mercedes)\b/i;
const TWO_W_KEYWORD_RE = /\b(bike|motorcycle|scooter|2w|two wheeler|splendor|pulsar|apache|activa|jupiter|access|passion|shine|unicorn|bullet|classic 350|duke|yamaha|mt-15|r15|fzs|hf deluxe|platina|royal enfield)\b/i;

export function inferProductSegment(
  product: Pick<Product, 'segment' | 'name' | 'compatibility' | 'category'>,
  taxonomyBrands?: VehicleTaxonomyBrand[]
): SpecificVehicleSegment | null {
  const explicit = parseVehicleSegment(product.segment);
  if (explicit) return explicit;

  const compatEntries = product.compatibility ?? [];
  if (taxonomyBrands && compatEntries.length > 0) {
    const counts: Record<SpecificVehicleSegment, number> = {
      TWO_WHEELER: 0,
      FOUR_WHEELER: 0,
      COMMERCIAL: 0,
      E_VEHICLE: 0,
    };
    const lowerCompat = compatEntries.map((c) => c.toLowerCase());
    for (const brand of taxonomyBrands) {
      for (const model of brand.models) {
        const modelLower = model.name.toLowerCase();
        if (lowerCompat.some((entry) => entry.includes(modelLower) || modelLower.includes(entry))) {
          counts[classifyModelSegment(model)] += 1;
        }
      }
    }
    const entries = Object.entries(counts) as [SpecificVehicleSegment, number][];
    entries.sort((a, b) => b[1] - a[1]);
    if (entries[0][1] > 0) return entries[0][0];
  }

  const hay = [product.name, product.category?.name ?? '', ...compatEntries].join(' ');
  if (EV_KEYWORD_RE.test(hay)) return 'E_VEHICLE';
  if (CV_KEYWORD_RE.test(hay)) return 'COMMERCIAL';
  if (FOUR_W_KEYWORD_RE.test(hay)) return 'FOUR_WHEELER';
  if (TWO_W_KEYWORD_RE.test(hay)) return 'TWO_WHEELER';
  return null;
}

/**
 * When `serverFiltered` is true, `/api/products` has already executed indexed
 * `ProductCompatibility` filtering on the backend across 38k+ compatibility links,
 * so we preserve all server results unless a product explicitly states a conflicting
 * `product.segment`. When `serverFiltered` is false (offline cache / fallback),
 * we apply strict client-side segment/brand matching.
 */
export function filterProductsBySegmentAndVehicle(
  products: Product[],
  opts: {
    segment: VehicleSegment;
    brand: { id: string; name: string } | null;
    vehicle: { id: string; name: string } | null;
    serverFiltered?: boolean;
  },
  taxonomyBrands?: VehicleTaxonomyBrand[]
): Product[] {
  const { segment, brand, vehicle, serverFiltered = false } = opts;
  if (segment === 'ALL' && !brand && !vehicle) return products;

  if (serverFiltered) {
    if (segment === 'ALL') return products;
    return products.filter((p) => {
      const explicit = parseVehicleSegment(p.segment);
      return explicit === null || explicit === segment;
    });
  }

  const scopedBrands = taxonomyBrands ? filterTaxonomyBySegment(taxonomyBrands, segment) : [];
  const chosenBrand = brand ? scopedBrands.find((b) => b.id === brand.id || b.name === brand.name) : undefined;
  const brandModelNames = chosenBrand?.models.map((m) => m.name.toLowerCase()) ?? [];

  return products.filter((product) => {
    if (segment !== 'ALL') {
      const inferred = inferProductSegment(product, taxonomyBrands);
      if (inferred !== segment) {
        if (!vehicle && inferred === null) return false;
        if (inferred !== null && inferred !== segment) return false;
      }
    }

    if (brand && !vehicle) {
      const compat = (product.compatibility ?? []).map((c) => c.toLowerCase());
      const brandLower = brand.name.toLowerCase();
      const matchesBrandName = compat.some((c) => c.includes(brandLower));
      const matchesBrandModels = brandModelNames.some((m) => compat.some((c) => c.includes(m)));
      if (!matchesBrandName && !matchesBrandModels) return false;
    }

    if (vehicle) {
      const inferred = inferProductSegment(product, taxonomyBrands);
      if (segment !== 'ALL' && inferred !== null && inferred !== segment) return false;
    }

    return true;
  });
}
