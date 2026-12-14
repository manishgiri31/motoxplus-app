import Feather from '@expo/vector-icons/Feather';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SelectedSectionFilter } from '@/providers/VehicleFilterProvider';
import { alpha, colors, font, radii, screenPaddingX } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { VEHICLE_PART_SECTIONS } from '@/utils/vehicleSections';

export interface PartSectionStripProps {
  selectedSection: SelectedSectionFilter | null;
  onSelectSection: (section: SelectedSectionFilter | null) => void;
}

export function PartSectionStrip({ selectedSection, onSelectSection }: PartSectionStripProps) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
          Part sections (14)
        </Text>
        {selectedSection && (
          <Pressable
            onPress={() => {
              HapticService.light();
              onSelectSection(null);
            }}
            hitSlop={{ top: 6, bottom: 6 }}
          >
            <Text style={styles.clearLink} maxFontSizeMultiplier={1.2}>
              All sections
            </Text>
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable
          onPress={() => {
            HapticService.light();
            onSelectSection(null);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: !selectedSection }}
          style={({ pressed }) => [styles.pill, !selectedSection && styles.pillActive, pressed && styles.pressed]}
        >
          <Feather name="grid" size={14} color={!selectedSection ? colors.white : colors.ink2} />
          <Text style={[styles.pillText, !selectedSection && styles.pillTextActive]} maxFontSizeMultiplier={1.2}>
            All Sections
          </Text>
        </Pressable>

        {VEHICLE_PART_SECTIONS.map((sec) => {
          const active = selectedSection?.slug === sec.slug;
          return (
            <Pressable
              key={sec.slug}
              onPress={() => {
                HapticService.light();
                onSelectSection(active ? null : { slug: sec.slug, name: sec.name });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressed]}
            >
              <Feather
                name={sec.icon}
                size={14}
                color={active ? colors.white : colors.accent}
              />
              <Text style={[styles.pillText, active && styles.pillTextActive]} maxFontSizeMultiplier={1.2}>
                {sec.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 6 },
  headerRow: {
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
  row: { paddingHorizontal: screenPaddingX, gap: 8 },
  pill: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pillActive: {
    backgroundColor: alpha(colors.accent, 0.96),
    borderColor: colors.accent,
  },
  pillText: { ...font(500), fontSize: 12, lineHeight: 16, color: colors.ink },
  pillTextActive: { color: colors.white, ...font(600) },
  pressed: { opacity: 0.72 },
});
