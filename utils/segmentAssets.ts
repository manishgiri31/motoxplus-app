import type { ImageSource } from '@/components/ui/Image';
import type { SpecificVehicleSegment, VehicleSegment } from '@/api/types';

const SEGMENT_IMAGES: Record<SpecificVehicleSegment, ImageSource> = {
  TWO_WHEELER: require('@/assets/images/segments/two-wheeler.jpg'),
  FOUR_WHEELER: require('@/assets/images/segments/four-wheeler.jpg'),
  COMMERCIAL: require('@/assets/images/segments/commercial.jpg'),
  E_VEHICLE: require('@/assets/images/segments/e-vehicle.jpg'),
};

const FALLBACK_BRAND_MARK: ImageSource = require('@/assets/images/brand-mark.png');

export function getSegmentImage(segment: VehicleSegment | string | null | undefined): ImageSource {
  if (
    segment === 'TWO_WHEELER' ||
    segment === 'FOUR_WHEELER' ||
    segment === 'COMMERCIAL' ||
    segment === 'E_VEHICLE'
  ) {
    return SEGMENT_IMAGES[segment];
  }
  return FALLBACK_BRAND_MARK;
}
