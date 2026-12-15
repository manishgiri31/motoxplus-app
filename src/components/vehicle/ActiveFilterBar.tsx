import Feather from '@expo/vector-icons/Feather';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Image } from '@/components/ui/Image';
import { useVehicleFilter } from '@/providers/VehicleFilterProvider';
import { alpha, colors, font, radii, screenPaddingX, space } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { getImageSource } from '@/utils/image';
import { getSegmentImage } from '@/utils/segmentAssets';
import { getSegmentDefinition } from '@/utils/vehicleSegments';

export interface ActiveFilterBarProps {
  /** 'onAccent' blends neatly under Home's red header; 'surface' sits on light screens. */
  tone?: 'surface' | 'onAccent';
  /** Optional custom handler for "Change" / "Select" (defaults to opening segment drill-down). */
  onChangePress?: () => void;
}

export function ActiveFilterBar({ tone = 'surface', onChangePress }: ActiveFilterBarProps) {
  const {
    selectedSegment,
    selectedBrand,
    selectedVehicle,
    selectedSection,
    hasActiveFilter,
    clearFilters,
  } = useVehicleFilter();

  const segmentDef = getSegmentDefinition(selectedSegment);
  const vehicleTitle = selectedBrand && selectedVehicle
    ? `${selectedBrand.name} ${selectedVehicle.name}`
    : selectedVehicle?.name ?? selectedBrand?.name ?? null;

  const summaryParts = [segmentDef?.label, vehicleTitle, selectedSection?.name].filter(Boolean);
  const summaryText = summaryParts.length > 0 ? summaryParts.join(' • ') : 'All segments · Choose your vehicle';

  const segmentThumbFallback = getSegmentImage(selectedSegment);
  // Prefer selected vehicle model hero photo, else brand logo, else bundled segment photo.
  const thumbSource =
    getImageSource(selectedVehicle?.heroImage) ??
    getImageSource(selectedBrand?.logoUrl) ??
    segmentThumbFallback;

  const onSelectOrChange = () => {
    HapticService.light();
    if (onChangePress) {
      onChangePress();
      return;
    }
    const targetSegment = selectedSegment === 'ALL' ? 'TWO_WHEELER' : selectedSegment;
    router.push(`/segment/${targetSegment}` as Href);
  };

  const onClear = () => {
    HapticService.light();
    clearFilters();
  };

  const darkHeader = tone === 'onAccent';

  return (
    <View style={[styles.wrap, darkHeader && styles.wrapOnAccent]}>
      <View style={styles.bar}>
        <View style={styles.left}>
          <View style={[styles.thumbBox, darkHeader && styles.thumbBoxOnAccent]}>
            <Image
              source={thumbSource}
              fallbackSource={segmentThumbFallback}
              style={styles.thumbImg}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
            {segmentDef && (
              <View style={styles.miniTag}>
                <Text style={styles.miniTagText} numberOfLines={1} maxFontSizeMultiplier={1}>
                  {segmentDef.shortTag}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.textWrap}>
            <Text style={[styles.eyebrow, darkHeader && styles.eyebrowOnAccent]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              Active vehicle / segment
            </Text>
            <Text
              style={[styles.value, darkHeader && styles.valueOnAccent, !hasActiveFilter && styles.valueIdle]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {summaryText}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onSelectOrChange}
            accessibilityRole="button"
            accessibilityLabel={hasActiveFilter ? `Change active filter, currently ${summaryText}` : 'Select vehicle or segment'}
            hitSlop={{ top: 6, bottom: 6 }}
            style={({ pressed }) => [
              styles.changeBtn,
              darkHeader && styles.changeBtnOnAccent,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.changeLabel, darkHeader && styles.changeLabelOnAccent]} maxFontSizeMultiplier={1.2}>
              {hasActiveFilter ? 'Change' : 'Select'}
            </Text>
          </Pressable>

          {hasActiveFilter && (
            <Pressable
              onPress={onClear}
              accessibilityRole="button"
              accessibilityLabel="Clear active vehicle and segment filter"
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              style={({ pressed }) => [
                styles.clearBtn,
                darkHeader && styles.clearBtnOnAccent,
                pressed && styles.pressed,
              ]}
            >
              <Feather name="x" size={16} color={darkHeader ? colors.white : colors.ink2} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: screenPaddingX,
    paddingVertical: space.xs,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  wrapOnAccent: {
    backgroundColor: colors.ink,
    borderBottomColor: alpha(colors.white, 0.14),
    paddingVertical: 8,
  },
  bar: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbBox: {
    width: 44,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 3,
    overflow: 'hidden',
  },
  thumbBoxOnAccent: {
    borderColor: alpha(colors.white, 0.2),
  },
  thumbImg: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  miniTag: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    minWidth: 18,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTagText: {
    ...font(700),
    fontSize: 8,
    lineHeight: 10,
    color: colors.white,
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  eyebrow: {
    ...font(500),
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.ink3,
  },
  eyebrowOnAccent: {
    color: alpha(colors.white, 0.68),
  },
  value: {
    ...font(600),
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  valueOnAccent: {
    color: colors.white,
  },
  valueIdle: {
    ...font(400),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  changeBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeBtnOnAccent: {
    backgroundColor: alpha(colors.white, 0.16),
  },
  changeLabel: {
    ...font(600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
  },
  changeLabelOnAccent: {
    color: colors.white,
  },
  clearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.bgAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnOnAccent: {
    backgroundColor: alpha(colors.white, 0.14),
  },
  pressed: { opacity: 0.65 },
});
