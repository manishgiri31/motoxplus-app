export interface VehiclePartSectionDef {
  name: string;
  slug: string;
  icon:
    | 'cpu'
    | 'disc'
    | 'activity'
    | 'sliders'
    | 'zap'
    | 'sun'
    | 'shield'
    | 'circle'
    | 'git-commit'
    | 'droplet'
    | 'wind'
    | 'thermometer'
    | 'filter'
    | 'compass';
}

// All 14 VehiclePartSection entries on motoxplus.com (`VehiclePartSection.slug`).
// Passed as `?section=<slug>` into GET /api/products alongside segment/brand/vehicle.
export const VEHICLE_PART_SECTIONS: readonly VehiclePartSectionDef[] = [
  { name: 'Engine', slug: 'engine', icon: 'cpu' },
  { name: 'Braking', slug: 'braking', icon: 'disc' },
  { name: 'Suspension', slug: 'suspension', icon: 'activity' },
  { name: 'Transmission', slug: 'transmission', icon: 'sliders' },
  { name: 'Electrical', slug: 'electrical', icon: 'zap' },
  { name: 'Lighting', slug: 'lighting', icon: 'sun' },
  { name: 'Body & Fairing', slug: 'body-fairing', icon: 'shield' },
  { name: 'Wheels & Tyres', slug: 'wheels-tyres', icon: 'circle' },
  { name: 'Controls & Cables', slug: 'controls-cables', icon: 'git-commit' },
  { name: 'Fuel System', slug: 'fuel-system', icon: 'droplet' },
  { name: 'Exhaust', slug: 'exhaust', icon: 'wind' },
  { name: 'Cooling', slug: 'cooling', icon: 'thermometer' },
  { name: 'Filters', slug: 'filters', icon: 'filter' },
  { name: 'Steering', slug: 'steering', icon: 'compass' },
] as const;
