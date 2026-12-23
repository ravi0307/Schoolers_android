import React, {useMemo} from 'react';
import {DefaultTheme, NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useAuth} from '@/app/providers/AuthProvider';
import {useTheme} from '@/design-system';
import {AuthStack} from './AuthStack';
import {PortalNavigator} from './PortalNavigator';
import {SplashScreen} from './SplashScreen';
import type {SplashStackParamList} from './types';

const SplashStack = createNativeStackNavigator<SplashStackParamList>();

function SplashNavigator(): React.JSX.Element {
  const {colors} = useTheme();
  return (
    <SplashStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {backgroundColor: colors.background},
      }}>
      <SplashStack.Screen name="Splash" component={SplashScreen} />
    </SplashStack.Navigator>
  );
}

/**
 * Chooses the navigation tree from the restored session:
 * - bootstrapping → splash while tokens hydrate from Keystore
 * - unauthenticated → Login / Forgot Password stack
 * - authenticated → role-specific portal (PortalNavigator)
 */
export function RootNavigator(): React.JSX.Element {
  const {status} = useAuth();
  const {colors} = useTheme();

  const navigationTheme = useMemo(
    () => ({
      ...DefaultTheme,
      dark: true,
      colors: {
        ...DefaultTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.background,
        text: colors.textOnDark,
        border: colors.borderOnDark,
        notification: colors.accent,
      },
    }),
    [colors],
  );

  return (
    <NavigationContainer theme={navigationTheme}>
      {status === 'bootstrapping' ? (
        <SplashNavigator />
      ) : status === 'authenticated' ? (
        <PortalNavigator />
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}
