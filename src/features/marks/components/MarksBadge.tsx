import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/design-system';
import type {MarksBadgeTone} from '../types';

export interface MarksBadgeProps {
  label: string;
  tone?: MarksBadgeTone;
  size?: 'sm' | 'md';
  testID?: string;
}

const PALETTE: Record<MarksBadgeTone, {background: string; text: string}> = {
  green: {background: '#d9f2e5', text: '#0f5132'},
  red: {background: '#fbe3e1', text: '#7a1f1b'},
  blue: {background: '#dceef7', text: '#0b4f6c'},
  purple: {background: '#ece5fb', text: '#5222dc'},
  amber: {background: '#fffbeb', text: '#713f12'},
  grey: {background: '#eaf1f4', text: '#3e5664'},
};

/** Status badge using the web marks dashboard tone palette. */
export function MarksBadge({
  label,
  tone = 'grey',
  size = 'md',
  testID,
}: MarksBadgeProps): React.JSX.Element {
  const {radii, typography} = useTheme();
  const colorsForTone = PALETTE[tone] ?? PALETTE.grey;
  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: colorsForTone.background,
          borderRadius: radii.full,
          paddingHorizontal: size === 'sm' ? 8 : 10,
          paddingVertical: size === 'sm' ? 2 : 4,
        },
      ]}>
      <Text
        numberOfLines={1}
        style={{
          color: colorsForTone.text,
          fontSize: size === 'sm' ? 11 : typography.sizes.meta,
          fontWeight: typography.weights.semibold,
        }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
});
