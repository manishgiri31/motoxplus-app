import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { WorkspaceRole } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { SegmentedControl, type SegmentedOption } from '@/src/components/ui/SegmentedControl';
import { colors, font, radii, space } from '@/src/theme';
import { showAlert } from '@/utils/alert';

const OPTIONS: readonly SegmentedOption<WorkspaceRole>[] = [
  { value: 'CUSTOMER', label: 'Personal (B2C)' },
  { value: 'DEALER', label: 'Dealer (B2B)' },
];

export interface WorkspaceSwitcherProps {
  /** Compact strip for tighter surfaces (e.g. Home); default card styling elsewhere. */
  compact?: boolean;
}

export function WorkspaceSwitcher({ compact = false }: WorkspaceSwitcherProps) {
  const { user, dealer, canSwitchWorkspace, isSwitchingWorkspace, switchWorkspace } = useAuth();
  const [pendingTarget, setPendingTarget] = useState<WorkspaceRole | null>(null);

  if (!canSwitchWorkspace || !user) return null;

  const activeRole: WorkspaceRole = user.role === 'DEALER' ? 'DEALER' : 'CUSTOMER';
  const dealerApproved = !!dealer && dealer.status === 'ACTIVE';

  const handleChange = async (next: WorkspaceRole) => {
    if (next === activeRole || isSwitchingWorkspace) return;
    if (next === 'DEALER' && !dealerApproved) {
      showAlert('Dealer approval pending', 'Your dealer workspace will unlock once your application is approved.');
      return;
    }
    setPendingTarget(next);
    try {
      await switchWorkspace(next);
    } catch (err) {
      showAlert('Could not switch workspace', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setPendingTarget(null);
    }
  };

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.headerRow}>
        <Text style={styles.title} maxFontSizeMultiplier={1.2}>
          Shopping workspace
        </Text>
        {isSwitchingWorkspace && (
          <View style={styles.busyRow}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.busyText} maxFontSizeMultiplier={1.2}>
              {pendingTarget === 'DEALER' ? 'Switching to Dealer…' : 'Switching to Personal…'}
            </Text>
          </View>
        )}
      </View>
      <SegmentedControl options={OPTIONS} value={activeRole} onChange={handleChange} />
      <Text style={styles.hint} maxFontSizeMultiplier={1.2}>
        {activeRole === 'DEALER'
          ? 'Dealer B2B pricing, wholesale MOQ & GST invoices are active.'
          : 'Retail B2C MRP pricing, no MOQ & COD checkout are active.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.lg,
    gap: space.sm,
  },
  wrapCompact: {
    borderRadius: radii.md,
    padding: space.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  title: {
    ...font(600),
    fontSize: 14,
    lineHeight: 18,
    color: colors.ink,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  busyText: {
    ...font(400),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink2,
  },
  hint: {
    ...font(400),
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink2,
  },
});
