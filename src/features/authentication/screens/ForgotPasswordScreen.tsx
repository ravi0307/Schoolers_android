import React, {useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  User,
} from 'lucide-react-native';
import type {AuthStackParamList} from '@/app/navigation/types';
import {authApi} from '@/core/api/authApi';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersButton,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '../components/FormBanner';
import {
  forgotIdentifierSchema,
  resetPasswordSchema,
  sanitizeOtp,
  type ForgotIdentifierFormValues,
  type ResetPasswordFormValues,
} from '../validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;
type ResetStep = 'identifier' | 'otp' | 'success';

const RESET_SUBTITLE =
  'Use the username or email address linked to your active Schoolers account.';

export function ForgotPasswordScreen({navigation}: Props): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();
  const [step, setStep] = useState<ResetStep>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendingOtp, setResendingOtp] = useState(false);
  // Mirrors the web recoveryOperation ref: stale async results are ignored.
  const operationRef = useRef(0);

  const identifierForm = useForm<ForgotIdentifierFormValues>({
    resolver: zodResolver(forgotIdentifierSchema),
    defaultValues: {identifier: ''},
    mode: 'onSubmit',
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {otp: '', newPassword: '', confirmPassword: ''},
    mode: 'onSubmit',
  });

  const clearError = () => {
    if (error) {
      setError(null);
    }
  };

  const backToSignIn = () => {
    operationRef.current += 1;
    setResendingOtp(false);
    setError(null);
    setResetMessage('');
    setIdentifier('');
    resetForm.reset();
    identifierForm.reset();
    setStep('identifier');
    navigation.goBack();
  };

  // ---- Step 1: request an OTP for the username/email ----
  const onSendOtp = async (values: ForgotIdentifierFormValues) => {
    const normalizedIdentifier = values.identifier.trim();
    setError(null);
    setResetMessage('');
    operationRef.current += 1;
    const operation = operationRef.current;
    try {
      const result = await authApi.forgotPassword(normalizedIdentifier);
      if (operation !== operationRef.current) {
        return;
      }
      setIdentifier(result.identifier || normalizedIdentifier);
      setResetMessage(
        'An OTP has been sent to the email on file. Enter it below to set a new password.',
      );
      resetForm.reset();
      setStep('otp');
    } catch {
      if (operation !== operationRef.current) {
        return;
      }
      setIdentifier(normalizedIdentifier);
      // Never reveal whether the identifier exists.
      setResetMessage(
        'If an account exists for this username or email, a 6-digit OTP has been sent to the email on file.',
      );
      resetForm.reset();
      setStep('otp');
    }
  };

  // ---- Step 3: submit OTP + new password ----
  const onResetPassword = async (values: ResetPasswordFormValues) => {
    setError(null);
    const operation = operationRef.current;
    try {
      const result = await authApi.resetForgotPassword(
        identifier.trim(),
        values.otp,
        values.newPassword,
      );
      if (operation !== operationRef.current) {
        return;
      }
      setResetMessage(
        result.message || 'Your password has been reset successfully.',
      );
      setStep('success');
    } catch (err) {
      if (operation !== operationRef.current) {
        return;
      }
      setError(apiErrorMessage(err));
    }
  };

  // ---- Resend OTP (step 1 again, uniform messaging) ----
  const resendOtp = async () => {
    const operation = operationRef.current;
    setError(null);
    setResendingOtp(true);
    try {
      await authApi.forgotPassword(identifier.trim());
      if (operation !== operationRef.current) {
        return;
      }
      setResetMessage('A new OTP has been sent to the email on file.');
    } catch {
      if (operation !== operationRef.current) {
        return;
      }
      setResetMessage(
        'A new OTP has been sent to the email on file, if an account exists.',
      );
    } finally {
      if (operation === operationRef.current) {
        setResendingOtp(false);
      }
    }
  };

  const identifierSubmitting = identifierForm.formState.isSubmitting;
  const resetSubmitting = resetForm.formState.isSubmitting;

  return (
    <SafeAreaView
      style={[styles.safe, {backgroundColor: colors.background}]}
      edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {padding: spacing.space5},
          ]}
          keyboardShouldPersistTaps="handled"
          bounces={false}>
          <View
            style={[
              styles.card,
              shadows.lg,
              {
                backgroundColor: colors.card,
                borderRadius: radii.xl,
                padding: spacing.space6,
              },
            ]}>
            {step !== 'success' ? (
              <Pressable
                testID="forgot-back-button"
                onPress={backToSignIn}
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                hitSlop={8}
                style={styles.backLink}>
                <ArrowLeft size={16} color={colors.primary} />
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.label,
                    fontWeight: typography.weights.semibold,
                    marginLeft: 6,
                  }}>
                  Back to sign in
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.brandRow}>
              <View
                style={[
                  styles.brandIcon,
                  {
                    backgroundColor: colors.primaryLight,
                    borderRadius: radii.full,
                  },
                ]}>
                <GraduationCap size={24} color={colors.primary} />
              </View>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.xl,
                  fontWeight: typography.weights.extrabold,
                  marginLeft: spacing.space2,
                }}>
                Schoolers
              </Text>
            </View>

            {/* ============ Step 1: identifier ============ */}
            {step === 'identifier' ? (
              <>
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.title,
                    {color: colors.text, marginTop: spacing.space5},
                  ]}>
                  Reset Password
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.sizes.sm * typography.lineHeights.body,
                    marginTop: spacing.space1,
                    marginBottom: spacing.space5,
                  }}>
                  {RESET_SUBTITLE}
                </Text>

                {error ? (
                  <View style={{marginBottom: spacing.space4}}>
                    <FormBanner message={error} />
                  </View>
                ) : null}

                <Controller
                  control={identifierForm.control}
                  name="identifier"
                  render={({
                    field: {value, onChange, onBlur},
                    fieldState: {error: fieldError},
                  }) => (
                    <SchoolersInput
                      testID="forgot-identifier-input"
                      label="Username or email address"
                      required
                      value={value}
                      onChangeText={text => {
                        clearError();
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      error={fieldError?.message}
                      placeholder="e.g. teacher1 or you@example.com"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="username"
                      textContentType="username"
                      keyboardType="email-address"
                      returnKeyType="send"
                      editable={!identifierSubmitting}
                      onSubmitEditing={() => {
                        void identifierForm.handleSubmit(onSendOtp)();
                      }}
                      leftIcon={<Mail size={18} color={colors.textMuted} />}
                      containerStyle={{marginBottom: spacing.space4}}
                    />
                  )}
                />

                <SchoolersButton
                  testID="forgot-send-otp-button"
                  label={identifierSubmitting ? 'Sending OTP…' : 'Continue'}
                  onPress={() => {
                    void identifierForm.handleSubmit(onSendOtp)();
                  }}
                  loading={identifierSubmitting}
                  disabled={identifierSubmitting}
                  fullWidth
                  size="large"
                />
                <Pressable
                  onPress={backToSignIn}
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in"
                  hitSlop={8}
                  style={styles.secondaryLink}>
                  <Text
                    style={{
                      color: colors.primary,
                      fontSize: typography.sizes.label,
                      fontWeight: typography.weights.semibold,
                    }}>
                    Back to sign in
                  </Text>
                </Pressable>
              </>
            ) : null}

            {/* ============ Step 2: OTP + new password ============ */}
            {step === 'otp' ? (
              <>
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.title,
                    {color: colors.text, marginTop: spacing.space5},
                  ]}>
                  Reset Password
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.sizes.sm * typography.lineHeights.body,
                    marginTop: spacing.space1,
                    marginBottom: spacing.space4,
                  }}>
                  {RESET_SUBTITLE}
                </Text>

                <View
                  style={[
                    styles.noticeBox,
                    {
                      backgroundColor: colors.infoLight,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                    },
                  ]}>
                  <Mail size={18} color={colors.infoDark} />
                  <Text
                    style={{
                      flex: 1,
                      color: colors.infoDark,
                      fontSize: typography.sizes.label,
                      lineHeight: typography.sizes.label * typography.lineHeights.control,
                      marginLeft: spacing.space2,
                    }}>
                    {resetMessage ||
                      'An OTP has been sent to the email on file.'}
                  </Text>
                </View>

                {identifier ? (
                  <View style={styles.identifierRow}>
                    <User size={15} color={colors.textMuted} />
                    <Text
                      numberOfLines={1}
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.label,
                        marginLeft: 6,
                        flexShrink: 1,
                      }}>
                      {identifier}
                    </Text>
                  </View>
                ) : null}

                {error ? (
                  <View style={{marginBottom: spacing.space4}}>
                    <FormBanner message={error} testID="forgot-error-banner" />
                  </View>
                ) : null}

                <Controller
                  control={resetForm.control}
                  name="otp"
                  render={({
                    field: {value, onChange, onBlur},
                    fieldState: {error: fieldError},
                  }) => (
                    <SchoolersInput
                      testID="forgot-otp-input"
                      label="OTP"
                      required
                      value={value}
                      onChangeText={text => {
                        clearError();
                        onChange(sanitizeOtp(text));
                      }}
                      onBlur={onBlur}
                      error={fieldError?.message}
                      placeholder="6-digit code"
                      keyboardType="number-pad"
                      maxLength={6}
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      returnKeyType="next"
                      editable={!resetSubmitting}
                      leftIcon={<KeyRound size={18} color={colors.textMuted} />}
                      containerStyle={{marginBottom: spacing.space1}}
                    />
                  )}
                />
                <View style={styles.resendRow}>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Didn't get the OTP?
                  </Text>
                  <Pressable
                    testID="forgot-resend-button"
                    onPress={() => {
                      void resendOtp();
                    }}
                    disabled={resendingOtp || resetSubmitting}
                    accessibilityRole="button"
                    accessibilityLabel="Resend OTP"
                    accessibilityState={{disabled: resendingOtp || resetSubmitting}}
                    hitSlop={8}
                    style={{marginLeft: 6}}>
                    <Text
                      style={{
                        color: colors.primary,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.bold,
                        opacity: resendingOtp ? 0.6 : 1,
                      }}>
                      {resendingOtp ? 'Sending…' : 'Resend OTP'}
                    </Text>
                  </Pressable>
                </View>

                <Controller
                  control={resetForm.control}
                  name="newPassword"
                  render={({
                    field: {value, onChange, onBlur},
                    fieldState: {error: fieldError},
                  }) => (
                    <SchoolersInput
                      testID="forgot-new-password-input"
                      label="New password"
                      required
                      value={value}
                      onChangeText={text => {
                        clearError();
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      error={fieldError?.message}
                      placeholder="Enter new password"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      editable={!resetSubmitting}
                      leftIcon={<Lock size={18} color={colors.textMuted} />}
                      containerStyle={{marginBottom: spacing.space4}}
                    />
                  )}
                />

                <Controller
                  control={resetForm.control}
                  name="confirmPassword"
                  render={({
                    field: {value, onChange, onBlur},
                    fieldState: {error: fieldError},
                  }) => (
                    <SchoolersInput
                      testID="forgot-confirm-password-input"
                      label="Confirm new password"
                      required
                      value={value}
                      onChangeText={text => {
                        clearError();
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      error={fieldError?.message}
                      placeholder="Confirm new password"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="done"
                      editable={!resetSubmitting}
                      onSubmitEditing={() => {
                        void resetForm.handleSubmit(onResetPassword)();
                      }}
                      leftIcon={<Lock size={18} color={colors.textMuted} />}
                      containerStyle={{marginBottom: spacing.space3}}
                    />
                  )}
                />

                <View style={{marginBottom: spacing.space4}}>
                  {[
                    'Minimum 8 characters',
                    'Include a letter and a number',
                    'New password must be different from current password',
                  ].map(policy => (
                    <View key={policy} style={styles.policyRow}>
                      <CheckCircle2 size={14} color={colors.success} />
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                          marginLeft: 6,
                          flex: 1,
                        }}>
                        {policy}
                      </Text>
                    </View>
                  ))}
                </View>

                <SchoolersButton
                  testID="forgot-reset-button"
                  label={resetSubmitting ? 'Updating…' : 'Update Password'}
                  onPress={() => {
                    void resetForm.handleSubmit(onResetPassword)();
                  }}
                  loading={resetSubmitting}
                  disabled={resetSubmitting}
                  fullWidth
                  size="large"
                />
                <Pressable
                  onPress={backToSignIn}
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in"
                  hitSlop={8}
                  style={styles.secondaryLink}>
                  <Text
                    style={{
                      color: colors.primary,
                      fontSize: typography.sizes.label,
                      fontWeight: typography.weights.semibold,
                    }}>
                    Back to sign in
                  </Text>
                </Pressable>
              </>
            ) : null}

            {/* ============ Step 4: success ============ */}
            {step === 'success' ? (
              <View style={styles.successWrap}>
                <View
                  style={[
                    styles.successIcon,
                    {
                      backgroundColor: colors.successLight,
                      borderRadius: radii.full,
                    },
                  ]}>
                  <CheckCircle2 size={44} color={colors.success} />
                </View>
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.title,
                    {
                      color: colors.text,
                      textAlign: 'center',
                      marginTop: spacing.space4,
                    },
                  ]}>
                  Password Updated
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    lineHeight: typography.sizes.sm * typography.lineHeights.body,
                    textAlign: 'center',
                    marginTop: spacing.space1,
                    marginBottom: spacing.space5,
                  }}>
                  Your password has been reset successfully. You can now sign in
                  with your new password.
                </Text>
                <SchoolersButton
                  testID="forgot-success-button"
                  label="Back to Sign In"
                  onPress={backToSignIn}
                  fullWidth
                  size="large"
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 12,
    paddingVertical: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  secondaryLink: {
    alignSelf: 'center',
    paddingVertical: 10,
    marginTop: 8,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  identifierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingLeft: 2,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  successWrap: {
    alignItems: 'center',
    paddingTop: 12,
  },
  successIcon: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
