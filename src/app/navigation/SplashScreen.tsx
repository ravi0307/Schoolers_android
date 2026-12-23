import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {GraduationCap} from 'lucide-react-native';
import {SchoolersLoader, useTheme} from '@/design-system';

/** Shown while the session is restored from Keystore-backed storage. */
export function SplashScreen(): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <View
      testID="splash-screen"
      style={[
        styles.root,
        {backgroundColor: colors.background, padding: spacing.space6},
      ]}>
      <View
        style={[
          styles.mark,
          {
            backgroundColor: colors.ghostSurfaceOnDark,
            borderRadius: radii.xl,
          },
        ]}>
        <GraduationCap size={40} color={colors.accent} />
      </View>
      <Text
        style={{
          color: colors.textOnDark,
          fontSize: 28,
          fontWeight: typography.weights.extrabold,
          marginTop: spacing.space4,
        }}>
        Schoolers
      </Text>
      <SchoolersLoader
        testID="splash-loader"
        label="Preparing your portal…"
        color={colors.accent}
        labelColor={colors.textMutedOnDark}
        style={{marginTop: spacing.space6}}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
