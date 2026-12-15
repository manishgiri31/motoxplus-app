import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { VehicleSegment, VehicleTaxonomyBrand, VehicleTaxonomyModel } from '@/api/types';
import { Image } from '@/components/ui/Image';
import type { SelectedBrandFilter, SelectedVehicleModelFilter } from '@/providers/VehicleFilterProvider';
import { alpha, colors, font, radii, screenPaddingX, space } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { getImageSource } from '@/utils/image';
import { getSegmentImage } from '@/utils/segmentAssets';
import { classifyModelSegment, getSegmentDefinition } from '@/utils/vehicleSegments';

const BRAND_PALETTE: readonly { bg: string; fg: string }[] = [
  { bg: '#D01F25', fg: '#FFFFFF' }, // Crimson Red
  { bg: '#1D4ED8', fg: '#FFFFFF' }, // Royal Blue
  { bg: '#0F766E', fg: '#FFFFFF' }, // Deep Teal
  { bg: '#B45309', fg: '#FFFFFF' }, // Amber Gold
  { bg: '#4338CA', fg: '#FFFFFF' }, // Indigo
  { bg: '#15803D', fg: '#FFFFFF' }, // Emerald
  { bg: '#334155', fg: '#FFFFFF' }, // Slate Charcoal
  { bg: '#9D174D', fg: '#FFFFFF' }, // Burgundy
];

function brandBadgeColors(slugOrName: string): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < slugOrName.length; i += 1) {
    hash = (hash * 31 + slugOrName.charCodeAt(i)) >>> 0;
  }
  return BRAND_PALETTE[hash % BRAND_PALETTE.length];
}

function brandMonogram(name: string): string {
  const words = name.trim().split(/[\s-]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export interface VisualBrandStripProps {
  brands: VehicleTaxonomyBrand[];
  selectedBrand: SelectedBrandFilter | null;
  selectedSegment: VehicleSegment;
  loading?: boolean;
  onSelectBrand: (brand: SelectedBrandFilter | null) => void;
}

export function VisualBrandStrip({
  brands,
  selectedBrand,
  selectedSegment,
  loading = false,
  onSelectBrand,
}: VisualBrandStripProps) {
  const segLabel = getSegmentDefinition(selectedSegment)?.label;

  return (
    <View style={styles.section}>
      <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
        {segLabel ? `${segLabel} companies (${brands.length})` : `Vehicle companies (${brands.length})`}
      </Text>
      {loading ? (
        <Text style={styles.mutedText} maxFontSizeMultiplier={1.2}>
          Loading companies…
        </Text>
      ) : brands.length === 0 ? (
        <Text style={styles.mutedText} maxFontSizeMultiplier={1.2}>
          {segLabel ? `No companies listed under ${segLabel} yet.` : 'No vehicle companies available.'}
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <Pressable
            onPress={() => {
              HapticService.light();
              onSelectBrand(null);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: !selectedBrand }}
            style={({ pressed }) => [styles.brandCard, !selectedBrand && styles.cardActive, pressed && styles.pressed]}
          >
            <View style={[styles.brandLogoStage, !selectedBrand && styles.logoStageActive]}>
              <Image
                source={getSegmentImage(selectedSegment)}
                style={styles.brandLogo}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
            </View>
            <Text style={[styles.brandName, !selectedBrand && styles.textActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              All Brands
            </Text>
            <Text style={[styles.brandMeta, !selectedBrand && styles.metaActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {`${brands.length} companies`}
            </Text>
          </Pressable>

          {brands.map((brand) => {
            const active = selectedBrand?.id === brand.id || selectedBrand?.slug === brand.slug || selectedBrand?.name === brand.name;
            return (
              <BrandCardItem
                key={brand.id}
                brand={brand}
                active={active}
                onPress={() => {
                  HapticService.light();
                  onSelectBrand(
                    active
                      ? null
                      : {
                          id: brand.id,
                          name: brand.name,
                          slug: brand.slug,
                          logoUrl: brand.logoUrl ?? brand.logo ?? null,
                        }
                  );
                }}
              />
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function BrandCardItem({
  brand,
  active,
  onPress,
}: {
  brand: VehicleTaxonomyBrand;
  active: boolean;
  onPress: () => void;
}) {
  const logoUrl = brand.logoUrl ?? brand.logo ?? null;
  const logoSource = getImageSource(logoUrl);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const showImage = Boolean(logoSource && !logoFailed);
  const palette = brandBadgeColors(brand.slug || brand.name);
  const parts = brand.partCount ?? brand.models.reduce((sum, m) => sum + (m.partCount ?? 0), 0);
  const metaText =
    parts > 0
      ? `${brand.models.length} models · ${parts.toLocaleString('en-IN')}`
      : `${brand.models.length} ${brand.models.length === 1 ? 'model' : 'models'}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.brandCard, active && styles.cardActive, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.brandLogoStage,
          !showImage && styles.brandMonogramStage,
          !showImage && { backgroundColor: palette.bg, borderColor: palette.bg },
          active && styles.logoStageActiveBorder,
        ]}
      >
        {showImage ? (
          <Image
            source={logoSource}
            style={styles.brandLogo}
            contentFit="contain"
            cachePolicy="memory-disk"
            onError={() => setLogoFailed(true)}
          />
        ) : (
          <Text style={[styles.brandMonogram, { color: palette.fg }]} maxFontSizeMultiplier={1.1}>
            {brandMonogram(brand.name)}
          </Text>
        )}
      </View>
      <Text style={[styles.brandName, active && styles.textActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {brand.name}
      </Text>
      <Text style={[styles.brandMeta, active && styles.metaActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {metaText}
      </Text>
    </Pressable>
  );
}

export interface VisualModelCarouselProps {
  brands: VehicleTaxonomyBrand[];
  selectedBrand: SelectedBrandFilter | null;
  selectedVehicle: SelectedVehicleModelFilter | null;
  onSelectVehicle: (
    vehicle: SelectedVehicleModelFilter | null,
    brand: SelectedBrandFilter,
    model: VehicleTaxonomyModel
  ) => void;
  onClearVehicle: () => void;
}

export function VisualModelCarousel({
  brands,
  selectedBrand,
  selectedVehicle,
  onSelectVehicle,
  onClearVehicle,
}: VisualModelCarouselProps) {
  const entries = brands.flatMap((brand) => {
    if (
      selectedBrand &&
      brand.id !== selectedBrand.id &&
      brand.slug !== selectedBrand.slug &&
      brand.name !== selectedBrand.name
    ) {
      return [];
    }
    return brand.models.map((model) => ({ brand, model }));
  });

  if (entries.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
          {selectedBrand ? `${selectedBrand.name} vehicles (${entries.length})` : `Vehicles in this segment (${entries.length})`}
        </Text>
        {selectedVehicle && (
          <Pressable
            onPress={() => {
              HapticService.light();
              onClearVehicle();
            }}
            hitSlop={{ top: 6, bottom: 6 }}
          >
            <Text style={styles.clearLink} maxFontSizeMultiplier={1.2}>
              All models
            </Text>
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {entries.map(({ brand, model }) => {
          const active = selectedVehicle?.id === model.id || selectedVehicle?.slug === model.slug;
          const modelSeg = classifyModelSegment(model);
          const photoUrl = model.heroImage ?? model.image;
          const segmentFallback = getSegmentImage(modelSeg);
          const photoSource = getImageSource(photoUrl) ?? segmentFallback;
          const partCount = model.partCount ?? 0;
          const variantCount = model.variants.length;
          const metaLabel =
            partCount > 0
              ? `${partCount.toLocaleString('en-IN')} ${partCount === 1 ? 'part' : 'parts'}`
              : variantCount > 0
                ? `${variantCount} ${variantCount === 1 ? 'variant' : 'variants'}`
                : 'All compatible parts';

          return (
            <Pressable
              key={model.id}
              onPress={() => {
                HapticService.light();
                if (active) {
                  onClearVehicle();
                  return;
                }
                onSelectVehicle(
                  {
                    id: model.id,
                    name: model.name,
                    slug: model.slug,
                    heroImage: photoUrl ?? null,
                    variantSlug: model.variants[0]?.slug,
                    variantLabel: model.variants[0]?.name,
                  },
                  {
                    id: brand.id,
                    name: brand.name,
                    slug: brand.slug,
                    logoUrl: brand.logoUrl ?? brand.logo ?? null,
                  },
                  model
                );
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${brand.name} ${model.name}, ${metaLabel}`}
              style={({ pressed }) => [styles.modelCard, active && styles.cardActive, pressed && styles.pressed]}
            >
              <View style={[styles.modelPhotoStage, active && styles.modelPhotoStageActive]}>
                <Image
                  source={photoSource}
                  fallbackSource={segmentFallback}
                  style={styles.modelPhoto}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
                <View style={[styles.brandTag, active && styles.brandTagActive]}>
                  <Text style={styles.brandTagText} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                    {brand.name}
                  </Text>
                </View>
              </View>
              <View style={styles.modelBody}>
                <Text style={[styles.modelName, active && styles.textActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {model.name}
                </Text>
                <Text style={[styles.modelMeta, active && styles.metaActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {metaLabel}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: screenPaddingX,
  },
  groupLabel: {
    ...font(600),
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.ink3,
    paddingHorizontal: screenPaddingX,
  },
  clearLink: {
    ...font(600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.accent,
  },
  mutedText: {
    ...font(400),
    fontSize: 13,
    color: colors.ink2,
    paddingHorizontal: screenPaddingX,
  },
  row: {
    paddingHorizontal: screenPaddingX,
    gap: 10,
  },
  brandCard: {
    width: 112,
    padding: space.sm,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    gap: 5,
  },
  cardActive: {
    backgroundColor: colors.ink,
    borderColor: colors.accent,
  },
  brandLogoStage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.bgAlt,
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: 6,
    overflow: 'hidden',
  },
  brandMonogramStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoStageActive: {
    backgroundColor: colors.white,
    borderColor: colors.accent,
  },
  logoStageActiveBorder: {
    borderColor: colors.white,
  },
  brandLogo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  brandMonogram: {
    ...font(700),
    fontSize: 16,
    letterSpacing: 0.4,
  },
  brandName: {
    ...font(600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
    textAlign: 'center',
  },
  brandMeta: {
    ...font(400),
    fontSize: 11,
    lineHeight: 14,
    color: colors.ink3,
    textAlign: 'center',
  },
  modelCard: {
    width: 152,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  modelPhotoStage: {
    width: '100%',
    height: 86,
    backgroundColor: colors.white,
    padding: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  modelPhotoStageActive: {
    borderBottomColor: alpha(colors.accent, 0.35),
  },
  modelPhoto: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  brandTag: {
    position: 'absolute',
    top: 6,
    left: 6,
    maxWidth: 104,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: alpha(colors.ink, 0.85),
  },
  brandTagActive: {
    backgroundColor: colors.accent,
  },
  brandTagText: {
    ...font(700),
    fontSize: 9,
    lineHeight: 12,
    color: colors.white,
  },
  modelBody: {
    padding: 8,
    gap: 2,
  },
  modelName: {
    ...font(600),
    fontSize: 13,
    lineHeight: 17,
    color: colors.ink,
  },
  modelMeta: {
    ...font(400),
    fontSize: 11,
    lineHeight: 14,
    color: colors.ink3,
  },
  textActive: { color: colors.white },
  metaActive: { color: alpha(colors.white, 0.78) },
  pressed: { opacity: 0.78 },
});
