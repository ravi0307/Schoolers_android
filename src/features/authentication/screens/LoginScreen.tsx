import React, {useState} from 'react';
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
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  User,
} from 'lucide-react-native';
import {useAuth} from '@/app/providers/AuthProvider';
import type {AuthStackParamList} from '@/app/navigation/types';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersButton,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '../components/FormBanner';
import {loginSchema, type LoginFormValues} from '../validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({navigation}: Props): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();
  const {signIn} = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const {
    control,
    handleSubmit,
    formState: {isSubmitting},
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {username: '', password: ''},
    mode: 'onSubmit',
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setPasswordVisible(false);
    try {
      await signIn(values.username.trim(), values.password);
      // RootNavigator swaps to the role portal once the session is stored.
    } catch (error) {
      setAuthError(apiErrorMessage(error));
    }
  };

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

            <Text
              accessibilityRole="header"
              style={{
                color: colors.text,
                fontSize: 24,
                fontWeight: typography.weights.bold,
                marginTop: spacing.space5,
              }}>
              Schoolers Sign In
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight: typography.sizes.meta * typography.lineHeights.body,
                marginTop: spacing.space1,
                marginBottom: spacing.space5,
              }}>
              Parent · Teacher · School Admin · Staff · Pilot · Master Admin
            </Text>

            {authError ? (
              <View style={{marginBottom: spacing.space4}}>
                <FormBanner message={authError} testID="login-error-banner" />
              </View>
            ) : null}

            <Controller
              control={control}
              name="username"
              render={({
                field: {value, onChange, onBlur},
                fieldState: {error},
              }) => (
                <SchoolersInput
                  testID="login-username-input"
                  label="Username"
                  required
                  value={value}
                  onChangeText={text => {
                    if (authError) {
                      setAuthError(null);
                    }
                    onChange(text);
                  }}
                  onBlur={onBlur}
                  error={error?.message}
                  placeholder="e.g. admin1"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  textContentType="username"
                  returnKeyType="next"
                  editable={!isSubmitting}
                  leftIcon={<User size={18} color={colors.textMuted} />}
                  containerStyle={{marginBottom: spacing.space4}}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({
                field: {value, onChange, onBlur},
                fieldState: {error},
              }) => (
                <SchoolersInput
                  testID="login-password-input"
                  label="Password"
                  required
                  value={value}
                  onChangeText={text => {
                    if (authError) {
                      setAuthError(null);
                    }
                    onChange(text);
                  }}
                  onBlur={onBlur}
                  error={error?.message}
                  placeholder="••••••••"
                  secureTextEntry={!passwordVisible}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleSubmit(onSubmit)();
                  }}
                  editable={!isSubmitting}
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                  rightAccessory={
                    <Pressable
                      testID="login-password-toggle"
                      onPress={() => setPasswordVisible(visible => !visible)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        passwordVisible ? 'Hide password' : 'Show password'
                      }
                      hitSlop={10}
                      disabled={isSubmitting}>
                      {passwordVisible ? (
                        <EyeOff size={18} color={colors.textMuted} />
                      ) : (
                        <Eye size={18} color={colors.textMuted} />
                      )}
                    </Pressable>
                  }
                  containerStyle={{marginBottom: spacing.space2}}
                />
              )}
            />

            <Pressable
              testID="login-forgot-link"
              onPress={() => {
                setAuthError(null);
                navigation.navigate('ForgotPassword');
              }}
              accessibilityRole="link"
              accessibilityLabel="Forgot password?"
              hitSlop={8}
              style={styles.forgotLink}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.label,
                  fontWeight: typography.weights.semibold,
                }}>
                Forgot password?
              </Text>
            </Pressable>

            <SchoolersButton
              testID="login-submit-button"
              label={isSubmitting ? 'Signing in…' : 'Log In'}
              onPress={() => {
                void handleSubmit(onSubmit)();
              }}
              loading={isSubmitting}
              disabled={isSubmitting}
              fullWidth
              size="large"
              style={{marginTop: spacing.space4}}
            />
          </View>

          <View style={[styles.footer, {marginTop: spacing.space5}]}>
            <AlertCircle size={14} color={colors.textMutedOnDark} />
            <Text
              style={{
                color: colors.textMutedOnDark,
                fontSize: typography.sizes.meta,
                marginLeft: 6,
                textAlign: 'center',
              }}>
              Use the username and password issued by your school.
            </Text>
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
  forgotLink: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
