import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useVehicleTaxonomy } from '@/api/hooks/useVehicles';
import type { SpecificVehicleSegment } from '@/api/types';
import { ChevronRight } from '@/components/icons/ChevronRight';
import { Image } from '@/components/ui/Image';
import { useFocusRing } from '@/hooks/use-focus-ring';
import { useVehicleFilter } from '@/providers/VehicleFilterProvider';
import { alpha, colors, font, radii, screenPaddingX, space } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { getSegmentImage } from '@/utils/segmentAssets';
import { computeSegmentStats, SPECIFIC_SEGMENTS, type SegmentDefinition } from '@/utils/vehicleSegments';

export interface SegmentGridProps {
  onSelectSegment?: (segment: SpecificVehicleSegment) => void;
}

export function SegmentGrid({ onSelectSegment }: SegmentGridProps) {
  const { selectedSegment, setSegment } = useVehicleFilter();
  const taxonomyQuery = useVehicleTaxonomy();
  const brands = useMemo(() => taxonomyQuery.data?.brands ?? [], [taxonomyQuery.data]);

  const counts = useMemo(() => computeSegmentStats(brands), [brands]);

  const handlePress = (segment: SpecificVehicleSegment) => {
    HapticService.light();
    setSegment(segment);
    if (onSelectSegment) {
      onSelectSegment(segment);
      return;
    }
    router.push(`/segment/${segment}` as Href);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text accessibilityRole="header" style={styles.heading} maxFontSizeMultiplier={1.2}>
            Shop by vehicle segment
          </Text>
          <Text style={styles.subheading} maxFontSizeMultiplier={1.2}>
            Pick a segment to browse companies, models & exact spare parts
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {SPECIFIC_SEGMENTS.map((seg) => {
          const active = selectedSegment === seg.id;
          const stats = counts[seg.id];
          const subtitle =
            stats.models > 0
              ? `${stats.brands} brands · ${stats.models} models${
                  stats.parts > 0 ? ` · ${stats.parts.toLocaleString('en-IN')} parts` : ''
                }`
              : seg.description;

          return (
            <SegmentTile
              key={seg.id}
              seg={seg}
              subtitle={subtitle}
              active={active}
              onPress={() => handlePress(seg.id)}
            />
          );
        })}
      </View>
    </View>
  );
}

function SegmentTile({
  seg,
  subtitle,
  active,
  onPress,
}: {
  seg: SegmentDefinition;
  subtitle: string;
  active: boolean;
  onPress: () => void;
}) {
  const focusRing = useFocusRing();
  const badgeLabel = seg.id === 'COMMERCIAL' ? 'CV' : seg.shortTag;
  const segmentPhoto = getSegmentImage(seg.id);
  return (
    <Pressable
      onPress={onPress}
      onFocus={focusRing.onFocus}
      onBlur={focusRing.onBlur}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${seg.label}, ${subtitle}`}
      style={({ pressed }) => [
        styles.tile,
        active && styles.tileActive,
        pressed && styles.pressed,
        focusRing.ringStyle,
      ]}
    >
      {/* Prominent vehicle photo stage right on the outside of the card */}
      <View style={[styles.photoStage, active && styles.photoStageActive]}>
        <Image
          source={segmentPhoto}
          fallbackSource={segmentPhoto}
          style={styles.photo}
          contentFit="contain"
          transition={0}
        />
        <View style={[styles.shortPill, active && styles.shortPillActive]}>
          <Text style={[styles.shortPillText, active && styles.shortPillTextActive]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {badgeLabel}
          </Text>
        </View>
      </View>

      <View style={styles.tileContent}>
        <View style={styles.tileBody}>
          <Text style={[styles.tileTitle, active && styles.tileTitleActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {seg.label}
          </Text>
          <Text style={[styles.tileSub, active && styles.tileSubActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.tileFoot}>
          <Text style={[styles.exploreText, active && styles.exploreTextActive]} maxFontSizeMultiplier={1.2}>
            {active ? 'Selected' : 'Explore parts'}
          </Text>
          <ChevronRight size={14} color={active ? colors.white : colors.accent} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: screenPaddingX,
    gap: space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    ...font(700),
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.35,
    color: colors.ink,
  },
  subheading: {
    ...font(400),
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink2,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
  },
  tile: {
    width: '48.2%',
    borderRadius: radii.card,
    overflow: 'hidden',
    backgroundColor: colors.bgAlt,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  tileActive: {
    backgroundColor: colors.ink,
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.85,
  },
  photoStage: {
    width: '100%',
    height: 92,
    backgroundColor: colors.white,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  photoStageActive: {
    borderBottomColor: alpha(colors.accent, 0.4),
  },
  photo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  shortPill: {
    position: 'absolute',
    top: 7,
    right: 7,
    minWidth: 30,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortPillActive: {
    backgroundColor: colors.accent,
  },
  shortPillText: {
    ...font(700),
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.4,
    color: colors.white,
  },
  shortPillTextActive: {
    color: colors.white,
  },
  tileContent: {
    padding: space.md,
    gap: 6,
  },
  tileBody: {
    gap: 2,
  },
  tileTitle: {
    ...font(700),
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  tileTitleActive: {
    color: colors.white,
  },
  tileSub: {
    ...font(400),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink2,
  },
  tileSubActive: {
    color: alpha(colors.white, 0.78),
  },
  tileFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  exploreText: {
    ...font(600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.accent,
  },
  exploreTextActive: {
    color: colors.white,
  },
});
