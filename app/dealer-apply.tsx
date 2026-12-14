import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/api/errors';
import { authService } from '@/api/services/authService';
import type { DealerAttachPayload } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { GST_REGEX, PAN_REGEX } from '@/auth/validation';
import { INDIAN_STATES } from '@/constants/indianLocations';
import { AuthAlert, AuthField, AuthFieldset, SelectField } from '@/src/components/auth/AuthUI';
import { Button } from '@/src/components/ui/Button';
import { PickerSheet } from '@/src/components/ui/PickerSheet';
import { colors, font, screenPaddingX, space, textStyles } from '@/src/theme';
import { showAlert } from '@/utils/alert';
import { HapticService } from '@/utils/haptics';
import { normalizeMobileNumber } from '@/utils/format';
import { normalizeIndianMobile } from '@/utils/phone';

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export default function DealerApplyScreen() {
  const { user, customer, dealer, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [statePicker, setStatePicker] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [form, setForm] = useState({
    companyName: '',
    ownerName: user?.name ?? '',
    phone: normalizeMobileNumber(user?.mobileNumber),
    gstNumber: '',
    panNumber: '',
    aadhaarNumber: '',
    address: customer?.deliveryAddress ?? '',
    state: customer?.deliveryState ?? '',
    city: customer?.deliveryCity ?? '',
    pincode: customer?.deliveryPincode ?? '',
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      ownerName: prev.ownerName || user?.name || '',
      phone: prev.phone || normalizeMobileNumber(user?.mobileNumber),
      address: prev.address || customer?.deliveryAddress || '',
      state: prev.state || customer?.deliveryState || '',
      city: prev.city || customer?.deliveryCity || '',
      pincode: prev.pincode || customer?.deliveryPincode || '',
    }));
  }, [user?.name, user?.mobileNumber, customer]);

  if (dealer) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={styles.doneCard}>
          <Text style={styles.title} maxFontSizeMultiplier={1.2}>
            Dealer profile on file
          </Text>
          <Text style={styles.subtitle} maxFontSizeMultiplier={1.2}>
            {`${dealer.companyName || 'Your business'} (${dealer.status}). You can manage or switch workspaces from your Profile.`}
          </Text>
          <Button label="Go to profile" variant="primary" fullWidth onPress={() => router.replace('/profile')} />
        </View>
      </SafeAreaView>
    );
  }

  const update = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError('');
  };

  const handleSubmit = async () => {
    if (busy) return;
    const nextErrors: Partial<Record<string, string>> = {};
    if (!form.companyName.trim()) nextErrors.companyName = 'Enter your company or shop name';
    if (!form.ownerName.trim()) nextErrors.ownerName = "Enter the proprietor or director's name";
    if (!normalizeIndianMobile(form.phone)) nextErrors.phone = 'Enter a valid 10-digit mobile number';
    if (form.gstNumber && !GST_REGEX.test(form.gstNumber)) nextErrors.gstNumber = 'Enter a valid 15-character GSTIN';
    if (form.panNumber && !PAN_REGEX.test(form.panNumber)) nextErrors.panNumber = 'Enter a valid PAN, e.g. ABCDE1234F';
    if (form.aadhaarNumber && form.aadhaarNumber.length !== 12) nextErrors.aadhaarNumber = 'Aadhaar is 12 digits';
    if (!form.address.trim()) nextErrors.address = 'Enter your shop or office address';
    if (!form.state) nextErrors.state = 'Select a state';
    if (!form.city.trim()) nextErrors.city = 'Enter your city';
    if (!PINCODE_REGEX.test(form.pincode)) nextErrors.pincode = 'Enter a 6-digit pincode';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      HapticService.error();
      return;
    }

    setBusy(true);
    setFormError('');
    try {
      const payload: DealerAttachPayload = {
        attach: true,
        companyName: form.companyName.trim(),
        ownerName: form.ownerName.trim(),
        phone: normalizeIndianMobile(form.phone) ?? form.phone,
        address: form.address.trim(),
        state: form.state,
        city: form.city.trim(),
        pincode: form.pincode,
        ...(form.gstNumber ? { gstNumber: form.gstNumber } : {}),
        ...(form.panNumber ? { panNumber: form.panNumber } : {}),
        ...(form.aadhaarNumber ? { aadhaarNumber: form.aadhaarNumber } : {}),
      };
      await authService.attachDealer(payload);
      await refreshUser();
      HapticService.success();
      showAlert('Dealer application submitted', 'Your B2B dealer profile is linked to this account.');
      router.replace('/profile');
    } catch (err) {
      HapticService.error();
      setFormError(getErrorMessage(err, 'Could not submit your dealer application.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View style={styles.header}>
          <Text style={styles.title} maxFontSizeMultiplier={1.2}>
            Apply for a B2B dealer account
          </Text>
          <Text style={styles.subtitle} maxFontSizeMultiplier={1.2}>
            Keep shopping retail today. Once approved, switch between Personal (B2C) and Dealer (B2B) anytime.
          </Text>
        </View>

        <View style={styles.fields}>
          <AuthField
            label="Company or shop name"
            autoCapitalize="words"
            maxLength={150}
            value={form.companyName}
            error={errors.companyName}
            onChangeText={(t) => update('companyName', t)}
          />
          <AuthField
            label="Proprietor / director"
            autoCapitalize="words"
            maxLength={100}
            value={form.ownerName}
            error={errors.ownerName}
            onChangeText={(t) => update('ownerName', t)}
          />
          <AuthField
            label="Business mobile number"
            prefix="+91"
            keyboardType="phone-pad"
            maxLength={10}
            value={form.phone}
            error={errors.phone}
            onChangeText={(t) => update('phone', t.replace(/\D/g, ''))}
          />

          <AuthFieldset legend="Tax identity" note="(optional)">
            <AuthField
              label="GSTIN"
              mono
              autoCapitalize="characters"
              autoCorrect={false}
              spellCheck={false}
              maxLength={15}
              placeholder="22AAAAA0000A1Z5"
              value={form.gstNumber}
              error={errors.gstNumber}
              onChangeText={(t) => update('gstNumber', t.toUpperCase().replace(/\s/g, ''))}
            />
            <AuthField
              label="PAN"
              mono
              autoCapitalize="characters"
              autoCorrect={false}
              spellCheck={false}
              maxLength={10}
              placeholder="ABCDE1234F"
              value={form.panNumber}
              error={errors.panNumber}
              onChangeText={(t) => update('panNumber', t.toUpperCase().replace(/\s/g, ''))}
            />
            <AuthField
              label="Aadhaar"
              mono
              keyboardType="number-pad"
              maxLength={12}
              placeholder="12 digits"
              value={form.aadhaarNumber}
              error={errors.aadhaarNumber}
              onChangeText={(t) => update('aadhaarNumber', t.replace(/\D/g, ''))}
            />
          </AuthFieldset>

          <AuthField
            label="Shop / office address"
            maxLength={300}
            value={form.address}
            error={errors.address}
            onChangeText={(t) => update('address', t)}
          />
          <SelectField label="State" placeholder="Select state" value={form.state} error={errors.state} onPress={() => setStatePicker(true)} />
          <AuthField
            label="City"
            maxLength={80}
            value={form.city}
            error={errors.city}
            onChangeText={(t) => update('city', t)}
          />
          <AuthField
            label="Pincode"
            mono
            keyboardType="number-pad"
            maxLength={6}
            value={form.pincode}
            error={errors.pincode}
            onChangeText={(t) => update('pincode', t.replace(/\D/g, ''))}
          />

          {!!formError && <AuthAlert>{formError}</AuthAlert>}

          <Button label="Submit dealer application" variant="primary" fullWidth loading={busy} onPress={handleSubmit} />
        </View>
      </KeyboardAwareScrollView>

      <PickerSheet
        visible={statePicker}
        onClose={() => setStatePicker(false)}
        title="State"
        searchPlaceholder="Search states"
        options={INDIAN_STATES}
        value={form.state}
        onSelect={(next) => {
          update('state', next);
          setStatePicker(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: screenPaddingX, paddingTop: space.xl, paddingBottom: space.x4, gap: space.lg },
  doneCard: { paddingHorizontal: screenPaddingX, paddingTop: space.x3, gap: space.md },
  header: { gap: space.xs },
  title: { ...textStyles.title },
  subtitle: { ...font(400), fontSize: 14, lineHeight: 20, color: colors.ink2 },
  fields: { gap: space.md },
});
