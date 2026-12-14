import { zodResolver } from '@hookform/resolvers/zod';
import Feather from '@expo/vector-icons/Feather';
import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDealerAccount } from '@/api/hooks/useDealerAccount';
import { useCart } from '@/api/hooks/useCart';
import { useDealerSummary } from '@/api/hooks/useDealerSummary';
import { useCreateOrder } from '@/api/hooks/useOrders';
import { getErrorMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { shippingService } from '@/api/services/shippingService';
import type { PaymentType, ShippingServiceabilityResponse } from '@/api/types';
import { checkoutSchema, type CheckoutFormValues } from '@/auth/validation';
import { useAuth } from '@/auth/useAuth';
import { CheckoutBottomBar } from '@/src/components/checkout/CheckoutBottomBar';
import { CheckoutField } from '@/src/components/checkout/CheckoutField';
import { FormSkeleton } from '@/src/components/checkout/FormSkeleton';
import { InlineBanner } from '@/src/components/checkout/InlineBanner';
import { PaymentOptionRow } from '@/src/components/checkout/PaymentOptionRow';
import { PincodeServiceability } from '@/src/components/checkout/PincodeServiceability';
import { ResultLayout } from '@/src/components/checkout/ResultLayout';
import { ScreenTopBar, TOP_BAR_HEIGHT } from '@/src/components/checkout/ScreenTopBar';
import { SummaryRow } from '@/src/components/checkout/SummaryRow';
import { Button } from '@/src/components/ui/Button';
import { GroupedList } from '@/src/components/ui/GroupedList';
import { LargeTitleHeader, useLargeTitleScroll } from '@/src/components/ui/LargeTitleHeader';
import { colors, font, screenPaddingX, sectionGap, space } from '@/src/theme';
import { webOrigin } from '@/config/env';
import { calculateCartTotals } from '@/utils/cartTotals';
import { roundToPaise, formatCurrency, normalizeMobileNumber } from '@/utils/format';
import { HapticService } from '@/utils/haptics';

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export default function CheckoutScreen() {
  const { user, dealer, customer, activeMode } = useAuth();
  const isB2B = activeMode === 'B2B';
  const { data: dealerAccount } = useDealerAccount();
  const { data: cart, isLoading: isCartLoading } = useCart();
  const { summary: dealerSummary } = useDealerSummary();
  const createOrder = useCreateOrder();
  const insets = useSafeAreaInsets();
  const { scrollY, onScroll } = useLargeTitleScroll();

  const [paymentType, setPaymentType] = useState<PaymentType>('FULL_100');
  const [formError, setFormError] = useState<string | null>(null);
  const [barHeight, setBarHeight] = useState(0);

  // Switching workspace changes valid payment options (B2B forbids COD; B2C forbids ADVANCE_20).
  useEffect(() => {
    setPaymentType((current) => {
      if (isB2B && current === 'COD') return 'FULL_100';
      if (!isB2B && current === 'ADVANCE_20') return 'FULL_100';
      return current;
    });
  }, [isB2B]);

  const items = cart?.items ?? [];
  const freeItemCount = isB2B ? items.filter((i) => i.isSchemeItem).reduce((sum, i) => sum + i.quantity, 0) : 0;

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    formState: { isSubmitting, isDirty },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      deliveryName: '',
      deliveryPhone: '',
      deliveryAddress: '',
      deliveryCity: '',
      deliveryState: '',
      deliveryPincode: '',
      notes: '',
    },
  });

  const watchedPincode = watch('deliveryPincode');
  const trimmedPincode = watchedPincode?.trim() ?? '';
  const hasValidPincode = PINCODE_REGEX.test(trimmedPincode);
  const quotePaymentKey = isB2B
    ? paymentType === 'ADVANCE_20'
      ? 'ADVANCE_20'
      : 'FULL_100'
    : paymentType === 'COD'
      ? 'COD'
      : 'Prepaid';

  const quoteQuery = useQuery({
    queryKey: queryKeys.shipping.quote(activeMode, trimmedPincode, quotePaymentKey),
    queryFn: () =>
      isB2B
        ? shippingService.dealerShippingQuote({
            deliveryPincode: trimmedPincode,
            paymentType: quotePaymentKey === 'ADVANCE_20' ? 'ADVANCE_20' : 'FULL_100',
          })
        : shippingService.b2cCheckoutQuote({
            deliveryPincode: trimmedPincode,
            paymentMode: quotePaymentKey === 'COD' ? 'COD' : 'Prepaid',
          }),
    enabled: hasValidPincode && items.length > 0,
    staleTime: 60_000,
    retry: false,
  });

  const totals = useMemo(() => {
    const base = calculateCartTotals(cart?.items ?? [], activeMode);
    const shipping = quoteQuery.data?.shippingCost ?? base.shipping;
    const grandTotal = roundToPaise(base.subtotal + base.gstAmount + shipping);
    const amountDue = isB2B && paymentType === 'ADVANCE_20' ? roundToPaise(grandTotal * 0.2) : grandTotal;
    return { ...base, shipping, grandTotal, amountDue };
  }, [activeMode, cart, isB2B, paymentType, quoteQuery.data?.shippingCost]);

  const advanceAmount = roundToPaise(totals.grandTotal * 0.2);
  const paymentOptions: { label: string; value: PaymentType; hint: string }[] = isB2B
    ? [
        {
          label: 'Full Payment via Razorpay',
          value: 'FULL_100',
          hint: 'Pay 100% now · priority dispatch',
        },
        {
          label: '20% Advance via Razorpay',
          value: 'ADVANCE_20',
          hint: `Pay ${formatCurrency(advanceAmount)} now · remaining 80% (${formatCurrency(totals.grandTotal - advanceAmount)}) in cash on delivery · standard dispatch`,
        },
      ]
    : [
        {
          label: 'Pay Online via Razorpay',
          value: 'FULL_100',
          hint: 'UPI, cards & netbanking · priority dispatch',
        },
        {
          label: 'Cash on Delivery',
          value: 'COD',
          hint: 'Pay in cash when your order arrives',
        },
      ];

  // Advisory only — B2B dealers only.
  const projectedOutstanding = dealerSummary.outstandingBalance + totals.amountDue;
  const creditWarning =
    isB2B && dealer && dealer.creditLimit > 0 && projectedOutstanding > dealer.creditLimit
      ? `This order takes your outstanding balance to ${formatCurrency(projectedOutstanding)}, over your ${formatCurrency(dealer.creditLimit)} credit limit.`
      : null;

  useEffect(() => {
    if (isDirty) return;
    if (isB2B) {
      const source = dealerAccount ?? dealer;
      if (!source) return;
      reset({
        deliveryName: dealerAccount?.ownerName ?? dealer?.ownerName ?? '',
        deliveryPhone: normalizeMobileNumber(dealerAccount?.phone ?? dealer?.phone),
        deliveryAddress: dealerAccount?.address ?? dealer?.address ?? '',
        deliveryCity: dealerAccount?.city ?? dealer?.city ?? '',
        deliveryState: dealerAccount?.state ?? dealer?.state ?? '',
        deliveryPincode: dealerAccount?.pincode ?? dealer?.pincode ?? '',
        notes: '',
      });
    } else {
      if (!user && !customer) return;
      reset({
        deliveryName: user?.name ?? '',
        deliveryPhone: normalizeMobileNumber(user?.mobileNumber),
        deliveryAddress: customer?.deliveryAddress ?? '',
        deliveryCity: customer?.deliveryCity ?? '',
        deliveryState: customer?.deliveryState ?? '',
        deliveryPincode: customer?.deliveryPincode ?? '',
        notes: '',
      });
    }
    // Re-run only when active mode or profile identity changes, never on refetches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode, dealerAccount?.ownerName, dealer?.id, customer?.id, user?.id]);

  const handleServiceabilityResult = (result: ShippingServiceabilityResponse | null) => {
    // Auto-fill City from the pincode lookup when the dealer hasn't typed one
    // (the Delhivery response has no full state name, only a code — so State
    // stays manual). Mirrors the web checkout's PincodeChecker behavior. The
    // "outside courier coverage" notice itself is the caption PincodeServiceability
    // renders under the pincode field.
    if (result?.city && !getValues('deliveryCity')?.trim()) {
      setValue('deliveryCity', result.city, { shouldValidate: true });
    }
  };

  const onSubmit = async (values: CheckoutFormValues) => {
    setFormError(null);
    try {
      const { order, isCOD } = await createOrder.mutateAsync({ ...values, paymentType });
      HapticService.success();

      // COD B2C orders confirm immediately server-side; prepaid orders go to Razorpay.
      if (isCOD || order.paymentType === 'COD') {
        router.replace(`/order/${order.id}`);
      } else {
        router.replace(`/order/${order.id}/pay`);
      }
    } catch (err) {
      // No HapticService.error() here: this failure already passed through
      // apiClient's response interceptor, which fires the error haptic once
      // for every surfaced API/payment failure app-wide. Adding one here too
      // would double-fire for the same tap.
      setFormError(getErrorMessage(err, 'Could not place order'));
    }
  };

  const onInvalid = () => HapticService.error();

  const topInset = insets.top + TOP_BAR_HEIGHT;

  if (!isCartLoading && items.length === 0) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <ResultLayout
          icon={<Feather name="shopping-bag" size={48} color={colors.ink3} />}
          title="Your cart is empty"
          actions={<Button label="Browse products" variant="primary" fullWidth onPress={() => router.replace('/(tabs)')} />}
        />
        <ScreenTopBar title="Checkout" scrollY={scrollY} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* keyboard-controller: works on edge-to-edge Android too. The bottom
          bar rides above the keyboard and the focused field scrolls clear of it. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <KeyboardAwareScrollView
          bottomOffset={barHeight + space.md}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: topInset, paddingBottom: barHeight + sectionGap },
          ]}
        >
          <LargeTitleHeader title="Checkout" />

          {isCartLoading ? (
            <View style={styles.body}>
              <FormSkeleton />
            </View>
          ) : (
            <View style={styles.body}>
              <GroupedList header="Delivery address">
                <CheckoutField control={control} name="deliveryName" label="Contact name" textContentType="name" />
                <CheckoutField
                  control={control}
                  name="deliveryPhone"
                  label="Phone"
                  keyboardType="phone-pad"
                  maxLength={10}
                  textContentType="telephoneNumber"
                />
                <CheckoutField control={control} name="deliveryAddress" label="Address" multiline numberOfLines={2} />
                <View style={styles.splitRow}>
                  <CheckoutField control={control} name="deliveryCity" label="City" containerStyle={styles.half} />
                  <View style={styles.verticalSeparator} />
                  <CheckoutField control={control} name="deliveryState" label="State" containerStyle={styles.half} />
                </View>
                <CheckoutField
                  control={control}
                  name="deliveryPincode"
                  label="Pincode"
                  keyboardType="number-pad"
                  maxLength={6}
                >
                  <PincodeServiceability pincode={watchedPincode} onResult={handleServiceabilityResult} />
                </CheckoutField>
                <CheckoutField control={control} name="notes" label="Order notes (optional)" />
              </GroupedList>

              <GroupedList header="Payment method">
                {paymentOptions.map((opt) => (
                  <PaymentOptionRow
                    key={opt.value}
                    label={opt.label}
                    hint={opt.hint}
                    selected={paymentType === opt.value}
                    onSelect={() => setPaymentType(opt.value)}
                  />
                ))}
              </GroupedList>

              <GroupedList header="Order summary">
                <SummaryRow label={isB2B ? 'Subtotal' : 'Subtotal (excl. GST)'} value={formatCurrency(totals.subtotal)} />
                <SummaryRow label={isB2B ? 'GST' : 'Included GST'} value={formatCurrency(totals.gstAmount)} />
                {isB2B && !!dealer?.gstNumber && <SummaryRow label="Billing GSTIN" value={dealer.gstNumber} />}
                {freeItemCount > 0 && (
                  <SummaryRow
                    label="GST Benefit"
                    value={`${freeItemCount} free item${freeItemCount > 1 ? 's' : ''}`}
                    tone="success"
                  />
                )}
                <SummaryRow
                  label="Delivery charges"
                  value={totals.shipping === 0 ? 'Free' : formatCurrency(totals.shipping)}
                />
                <SummaryRow label="Total" value={formatCurrency(totals.grandTotal)} strong />
                {isB2B && paymentType === 'ADVANCE_20' && (
                  <SummaryRow label="Due now (20%)" value={formatCurrency(totals.amountDue)} strong />
                )}
              </GroupedList>

              <Pressable
                onPress={() => WebBrowser.openBrowserAsync(`${webOrigin}/cancellation-policy`)}
                accessibilityRole="link"
                accessibilityLabel="Cancellation policy. 2% charge before dispatch, 20% after, not cancellable once delivered."
                style={styles.footnoteLink}
              >
                <Text style={styles.footnote} maxFontSizeMultiplier={1.2}>
                  Cancellation: 2% charge before dispatch · 20% after · not cancellable once delivered.{' '}
                  <Text style={styles.footnoteAction}>View policy</Text>
                </Text>
              </Pressable>
            </View>
          )}
        </KeyboardAwareScrollView>

        {!isCartLoading && (
          <CheckoutBottomBar onHeightChange={setBarHeight}>
            {creditWarning && <InlineBanner title="Credit limit" message={creditWarning} />}
            {formError && <InlineBanner title="Could not place order" message={formError} />}
            <Button
              label={paymentType === 'COD' ? 'Place COD order' : 'Place order & pay'}
              variant="primary"
              fullWidth
              onPress={handleSubmit(onSubmit, onInvalid)}
              loading={isSubmitting || createOrder.isPending}
            />
          </CheckoutBottomBar>
        )}
      </KeyboardAvoidingView>
      <ScreenTopBar title="Checkout" scrollY={scrollY} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { gap: sectionGap },
  body: { paddingHorizontal: screenPaddingX, gap: sectionGap },
  splitRow: { flexDirection: 'row', alignItems: 'stretch' },
  half: { flex: 1 },
  verticalSeparator: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: space.sm,
  },
  footnoteLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg, marginTop: -space.lg },
  footnote: { ...font(400), fontSize: 13, lineHeight: 18, color: colors.ink2 },
  footnoteAction: { ...font(600), color: colors.link },
});
