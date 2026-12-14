import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useVehicleTaxonomy } from '@/api/hooks/useVehicles';
import type { SpecificVehicleSegment, VehicleSegment } from '@/api/types';
import { useVehicleStore } from '@/stores/vehicleStore';
import { classifyModelSegment, filterTaxonomyBySegment, isSpecificVehicleSegment } from '@/utils/vehicleSegments';

const STORAGE_KEY = 'mx_vehicle_filter_v1';

export interface SelectedBrandFilter {
  id: string;
  name: string;
  slug?: string;
  logoUrl?: string | null;
}

export interface SelectedVehicleModelFilter {
  id: string;
  name: string;
  slug?: string;
  heroImage?: string | null;
  variantSlug?: string;
  variantLabel?: string;
}

export interface SelectedSectionFilter {
  slug: string;
  name: string;
}

export interface VehicleFilterState {
  selectedSegment: VehicleSegment;
  selectedBrand: SelectedBrandFilter | null;
  selectedVehicle: SelectedVehicleModelFilter | null;
  selectedSection: SelectedSectionFilter | null;
}

const DEFAULT_STATE: VehicleFilterState = {
  selectedSegment: 'ALL',
  selectedBrand: null,
  selectedVehicle: null,
  selectedSection: null,
};

interface VehicleFilterContextValue extends VehicleFilterState {
  isHydrated: boolean;
  hasActiveFilter: boolean;
  setSegment: (segment: VehicleSegment) => void;
  setBrand: (brand: SelectedBrandFilter | null) => void;
  setVehicle: (
    vehicle: SelectedVehicleModelFilter | null,
    opts?: { brand?: SelectedBrandFilter | null; segment?: VehicleSegment }
  ) => void;
  setSection: (section: SelectedSectionFilter | null) => void;
  clearFilters: () => void;
}

const VehicleFilterContext = createContext<VehicleFilterContextValue | null>(null);

function isValidPersistedState(raw: unknown): raw is VehicleFilterState {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  const seg = obj.selectedSegment;
  if (seg !== 'ALL' && !isSpecificVehicleSegment(seg)) return false;
  return true;
}

export function VehicleFilterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<VehicleFilterState>(DEFAULT_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const taxonomyQuery = useVehicleTaxonomy();
  const taxonomyBrands = taxonomyQuery.data?.brands;
  const setLegacyVehicle = useVehicleStore((s) => s.setSelectedVehicle);
  const clearLegacyVehicle = useVehicleStore((s) => s.clearSelectedVehicle);

  const persist = useCallback((next: VehicleFilterState) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (isValidPersistedState(parsed)) {
          setState({
            selectedSegment: parsed.selectedSegment,
            selectedBrand: parsed.selectedBrand ?? null,
            selectedVehicle: parsed.selectedVehicle ?? null,
            selectedSection: parsed.selectedSection ?? null,
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Re-validate persisted brand/vehicle once taxonomy loads so stale or
  // cross-segment choices never linger.
  useEffect(() => {
    if (!isHydrated || !taxonomyBrands || state.selectedSegment === 'ALL') return;
    if (!state.selectedBrand && !state.selectedVehicle) return;

    const scoped = filterTaxonomyBySegment(taxonomyBrands, state.selectedSegment);
    const nextBrand = state.selectedBrand
      ? scoped.find((b) => b.id === state.selectedBrand?.id || b.name === state.selectedBrand?.name) ?? null
      : null;
    const nextVehicle =
      state.selectedVehicle && nextBrand
        ? nextBrand.models.find((m) => m.id === state.selectedVehicle?.id || m.slug === state.selectedVehicle?.slug) ?? null
        : null;

    const brandCleared = !!state.selectedBrand && !nextBrand;
    const vehicleCleared = !!state.selectedVehicle && !nextVehicle;
    const nextHero = nextVehicle?.heroImage ?? nextVehicle?.image ?? null;
    const nextLogo = nextBrand?.logoUrl ?? nextBrand?.logo ?? null;
    const needsHeroHydrate = !!nextHero && state.selectedVehicle?.heroImage !== nextHero;
    const needsLogoHydrate = !!nextLogo && state.selectedBrand?.logoUrl !== nextLogo;
    const needsBrandSlug = !!nextBrand?.slug && state.selectedBrand?.slug !== nextBrand.slug;
    if (brandCleared || vehicleCleared || needsHeroHydrate || needsLogoHydrate || needsBrandSlug) {
      const next: VehicleFilterState = {
        selectedSegment: state.selectedSegment,
        selectedBrand: brandCleared
          ? null
          : nextBrand
            ? {
                ...state.selectedBrand!,
                slug: nextBrand.slug,
                logoUrl: nextLogo,
              }
            : state.selectedBrand,
        selectedVehicle: vehicleCleared
          ? null
          : nextVehicle
            ? {
                ...state.selectedVehicle!,
                slug: nextVehicle.slug,
                heroImage: nextHero,
              }
            : state.selectedVehicle,
        selectedSection: state.selectedSection,
      };
      setState(next);
      persist(next);
      if (vehicleCleared) clearLegacyVehicle();
    }
  }, [
    clearLegacyVehicle,
    isHydrated,
    persist,
    state.selectedBrand,
    state.selectedSection,
    state.selectedSegment,
    state.selectedVehicle,
    taxonomyBrands,
  ]);

  const setSegment = useCallback(
    (segment: VehicleSegment) => {
      const prev = stateRef.current;
      if (prev.selectedSegment === segment) return;

      let nextBrand: SelectedBrandFilter | null = prev.selectedBrand;
      let nextVehicle: SelectedVehicleModelFilter | null = prev.selectedVehicle;

      if (segment === 'ALL') {
        nextBrand = null;
        nextVehicle = null;
      } else if (taxonomyBrands) {
        const scoped = filterTaxonomyBySegment(taxonomyBrands, segment);
        const brandMatch = nextBrand
          ? scoped.find((b) => b.id === nextBrand?.id || b.name === nextBrand?.name)
          : undefined;
        if (!brandMatch) {
          nextBrand = null;
          nextVehicle = null;
        } else if (nextVehicle) {
          const vehicleMatch = brandMatch.models.find(
            (m) => m.id === nextVehicle?.id || m.slug === nextVehicle?.slug
          );
          if (!vehicleMatch) nextVehicle = null;
        }
      } else {
        // Without taxonomy loaded yet, always clear brand/vehicle on segment switch
        // so incompatible selections never leak across segments.
        nextBrand = null;
        nextVehicle = null;
      }

      const next: VehicleFilterState = {
        selectedSegment: segment,
        selectedBrand: nextBrand,
        selectedVehicle: nextVehicle,
        selectedSection: segment === 'ALL' && !nextBrand && !nextVehicle ? null : prev.selectedSection,
      };
      setState(next);
      persist(next);
      if (!nextVehicle) clearLegacyVehicle();
    },
    [clearLegacyVehicle, persist, taxonomyBrands]
  );

  const setBrand = useCallback(
    (brand: SelectedBrandFilter | null) => {
      const prev = stateRef.current;
      const sameBrand = prev.selectedBrand?.id === brand?.id && prev.selectedBrand?.name === brand?.name;
      const nextVehicle = sameBrand ? prev.selectedVehicle : null;
      const next: VehicleFilterState = {
        selectedSegment: prev.selectedSegment,
        selectedBrand: brand,
        selectedVehicle: nextVehicle,
        selectedSection: prev.selectedSection,
      };
      setState(next);
      persist(next);
      if (!nextVehicle) clearLegacyVehicle();
    },
    [clearLegacyVehicle, persist]
  );

  const setVehicle = useCallback(
    (
      vehicle: SelectedVehicleModelFilter | null,
      opts?: { brand?: SelectedBrandFilter | null; segment?: VehicleSegment }
    ) => {
      const prev = stateRef.current;
      let nextSegment: VehicleSegment = opts?.segment ?? prev.selectedSegment;
      let nextBrand: SelectedBrandFilter | null = opts?.brand !== undefined ? opts.brand : prev.selectedBrand;
      let resolvedVehicle = vehicle;

      if (vehicle && taxonomyBrands) {
        for (const b of taxonomyBrands) {
          const foundModel = b.models.find((m) => m.id === vehicle.id || (vehicle.slug && m.slug === vehicle.slug));
          if (foundModel) {
            if (!opts?.brand) {
              nextBrand = {
                id: b.id,
                name: b.name,
                slug: b.slug,
                logoUrl: b.logoUrl ?? b.logo ?? null,
              };
            }
            if (!opts?.segment) nextSegment = classifyModelSegment(foundModel) as SpecificVehicleSegment;
            resolvedVehicle = {
              ...vehicle,
              heroImage: vehicle.heroImage ?? foundModel.heroImage ?? foundModel.image ?? null,
            };
            if (vehicle.slug || foundModel.slug) {
              setLegacyVehicle({
                brandId: b.id,
                brandName: b.name,
                modelId: foundModel.id,
                modelName: foundModel.name,
                modelSlug: foundModel.slug,
                variant: vehicle.variantLabel ?? foundModel.variants[0]?.name ?? '',
                variantSlug: vehicle.variantSlug ?? foundModel.variants[0]?.slug ?? '',
              });
            }
            break;
          }
        }
      } else if (!vehicle) {
        clearLegacyVehicle();
      }

      const next: VehicleFilterState = {
        selectedSegment: nextSegment,
        selectedBrand: nextBrand,
        selectedVehicle: resolvedVehicle,
        selectedSection: prev.selectedSection,
      };
      setState(next);
      persist(next);
    },
    [clearLegacyVehicle, persist, setLegacyVehicle, taxonomyBrands]
  );

  const setSection = useCallback(
    (section: SelectedSectionFilter | null) => {
      const prev = stateRef.current;
      const next: VehicleFilterState = {
        ...prev,
        selectedSection: section,
      };
      setState(next);
      persist(next);
    },
    [persist]
  );

  const clearFilters = useCallback(() => {
    setState(DEFAULT_STATE);
    persist(DEFAULT_STATE);
    clearLegacyVehicle();
  }, [clearLegacyVehicle, persist]);

  const value = useMemo<VehicleFilterContextValue>(
    () => ({
      ...state,
      isHydrated,
      hasActiveFilter:
        state.selectedSegment !== 'ALL' ||
        !!state.selectedBrand ||
        !!state.selectedVehicle ||
        !!state.selectedSection,
      setSegment,
      setBrand,
      setVehicle,
      setSection,
      clearFilters,
    }),
    [state, isHydrated, setSegment, setBrand, setVehicle, setSection, clearFilters]
  );

  return <VehicleFilterContext.Provider value={value}>{children}</VehicleFilterContext.Provider>;
}

export function useVehicleFilter() {
  const ctx = useContext(VehicleFilterContext);
  if (!ctx) throw new Error('useVehicleFilter must be used within VehicleFilterProvider');
  return ctx;
}
