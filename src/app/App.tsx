import React from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClientProvider} from '@tanstack/react-query';
import {ThemeProvider} from '@/design-system/theme';
import {assertSecureProductionConfig} from './configuration/env';
import {RootNavigator} from './navigation/RootNavigator';
import {AuthProvider} from './providers/AuthProvider';
import {queryClient} from './providers/queryClient';

// Fail closed: production builds refuse to start with a missing/non-HTTPS API.
assertSecureProductionConfig();

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar barStyle="light-content" />
            <RootNavigator />
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
