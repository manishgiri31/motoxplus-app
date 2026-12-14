import { StyleSheet, Text, View } from 'react-native';

import type { CustomerType } from '@/api/types';
import { colors, font } from '@/src/theme';
import { discountPercent, formatCurrency } from '@/utils/format';

import { BlurredPrice } from '../ui/BlurredPrice';

export interface ProductPriceProps {
  price: number;
  mrp: number | null;
  isDealerApproved: boolean;
  mode?: CustomerType;
  /** tile: product cards (two fixed lines). detail: the product page's price block. */
  size?: 'tile' | 'detail';
  /** Tile only: line heights are multiplied by this so cards stay a fixed height under Dynamic Type. */
  scale?: number;
}

// Marketplace-style price:
// - B2B (Dealer) mode: wholesale dealer price first, MRP struck through + "% off".
// - B2C (Customer) mode: retail MRP (GST-inclusive), or an honest unavailable notice if MRP is unset.
export function ProductPrice({
  price,
  mrp,
  isDealerApproved,
  mode = 'B2B',
  size = 'tile',
  scale = 1,
}: ProductPriceProps) {
  if (mode === 'B2C') {
    const retailAvailable = mrp !== null && mrp > 0;
    const retailLabel = retailAvailable ? `${formatCurrency(mrp)} inclusive of taxes` : 'Retail price unavailable';

    if (size === 'detail') {
      if (!retailAvailable) {
        return (
          <View style={styles.detailRow} accessible accessibilityLabel={retailLabel}>
            <Text style={styles.unavailableDetail} maxFontSizeMultiplier={1.2}>
              Not available for retail
            </Text>
          </View>
        );
      }
      return (
        <View style={styles.detailRow} accessible accessibilityLabel={retailLabel}>
          <Text style={styles.detailPrice} maxFontSizeMultiplier={1.2}>
            {formatCurrency(mrp)}
          </Text>
        </View>
      );
    }

    return (
      <View accessible accessibilityLabel={retailLabel}>
        <View style={{ minHeight: 22 * scale, justifyContent: 'center' }}>
          {retailAvailable ? (
            <Text style={styles.price} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {formatCurrency(mrp)}
            </Text>
          ) : (
            <Text style={styles.unavailableTile} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              Retail unavailable
            </Text>
          )}
        </View>
        <View style={[styles.saveRow, { height: 18 * scale }]}>
          {retailAvailable && (
            <Text style={styles.mrpNote} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              Incl. all taxes
            </Text>
          )}
        </View>
      </View>
    );
  }

  const off = discountPercent(price, mrp);
  const label = off !== null ? `${formatCurrency(price)}, MRP ${formatCurrency(mrp as number)}, ${off}% off` : formatCurrency(price);

  if (size === 'detail') {
    if (!isDealerApproved) return <BlurredPrice price={price} isDealerApproved={false} />;
    return (
      <View style={styles.detailRow} accessible accessibilityLabel={label}>
        {off !== null && (
          <Text style={styles.detailOff} maxFontSizeMultiplier={1.2}>
            {`↓${off}%`}
          </Text>
        )}
        {off !== null && (
          <Text style={styles.detailMrp} maxFontSizeMultiplier={1.2}>
            {formatCurrency(mrp as number)}
          </Text>
        )}
        <Text style={styles.detailPrice} maxFontSizeMultiplier={1.2}>
          {formatCurrency(price)}
        </Text>
      </View>
    );
  }

  return (
    <View accessible accessibilityLabel={isDealerApproved ? label : 'Login to view dealer price'}>
      <View style={{ minHeight: 22 * scale, justifyContent: 'center' }}>
        {isDealerApproved ? (
          <Text style={styles.price} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {formatCurrency(price)}
          </Text>
        ) : (
          <BlurredPrice price={price} isDealerApproved={false} compact />
        )}
      </View>
      <View style={[styles.saveRow, { height: 18 * scale }]}>
        {isDealerApproved && off !== null && (
          <>
            <Text style={styles.mrp} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {formatCurrency(mrp as number)}
            </Text>
            <Text style={styles.off} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {`${off}% off`}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  price: { ...font(700), fontSize: 17, lineHeight: 22, letterSpacing: -0.34, color: colors.ink, fontVariant: ['tabular-nums'] },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' },
  mrp: { flexShrink: 1, ...font(400), fontSize: 13, lineHeight: 18, color: colors.ink3, textDecorationLine: 'line-through' },
  mrpNote: { flexShrink: 1, ...font(400), fontSize: 12, lineHeight: 16, color: colors.ink3 },
  off: { ...font(700), fontSize: 13, lineHeight: 18, color: colors.success },
  unavailableTile: { ...font(600), fontSize: 13, lineHeight: 18, color: colors.ink3 },
  unavailableDetail: { ...font(600), fontSize: 18, lineHeight: 24, color: colors.ink3 },

  detailRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  detailOff: { ...font(700), fontSize: 21, lineHeight: 28, color: colors.success },
  detailMrp: { ...font(400), fontSize: 17, lineHeight: 22, color: colors.ink3, textDecorationLine: 'line-through' },
  detailPrice: { ...font(700), fontSize: 28, lineHeight: 34, letterSpacing: -0.56, color: colors.ink, fontVariant: ['tabular-nums'] },
});
