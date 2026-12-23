import React, {useEffect, useState} from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme';

export interface SchoolersAvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  backgroundColor?: string;
  testID?: string;
}

export function getInitials(name?: string | null): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Circular avatar with initials fallback when no image is available. */
export function SchoolersAvatar({
  uri,
  name,
  size = 40,
  backgroundColor,
  testID,
}: SchoolersAvatarProps): React.JSX.Element {
  const {colors, radii, typography} = useTheme();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  const showImage = Boolean(uri) && !failed;
  const dimension = {width: size, height: size, borderRadius: radii.full};

  if (showImage) {
    return (
      <Image
        testID={testID}
        source={{uri: uri ?? undefined}}
        onError={() => setFailed(true)}
        accessibilityLabel={name ? `${name} avatar` : 'Avatar'}
        style={[dimension, {backgroundColor: colors.neutral200}]}
      />
    );
  }

  return (
    <View
      testID={testID}
      accessibilityLabel={name ? `${name} avatar` : 'Avatar'}
      style={[
        styles.fallback,
        dimension,
        {backgroundColor: backgroundColor ?? colors.primaryLight},
      ]}>
      <Text
        style={{
          color: colors.primary,
          fontSize: Math.max(11, Math.round(size * 0.36)),
          fontWeight: typography.weights.bold,
        }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
