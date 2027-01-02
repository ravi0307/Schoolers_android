import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {SchoolersCard, useTheme} from '@/design-system';

export type MarksStatTone =
  | 'blue'
  | 'amber'
  | 'purple'
  | 'green'
  | 'teal'
  | 'red';

const PALETTE: Record<MarksStatTone, {background: string; foreground: string}> =
  {
    blue: {background: '#d7e8f0', foreground: '#104863'},
    amber: {background: '#fffbeb', foreground: '#805100'},
    purple: {background: '#ece5fb', foreground: '#5222dc'},
    green: {background: '#d9f2e5', foreground: '#0f5132'},
    teal: {background: '#d9f5f7', foreground: '#0b5d68'},
    red: {background: '#fbe3e1', foreground: '#9e302c'},
  };

export function marksStatForeground(tone: MarksStatTone): string {
  return (PALETTE[tone] ?? PALETTE.blue).foreground;
}

export interface MarksStatCardProps {
  label: string;
  value: string;
  tone?: MarksStatTone;
  icon: React.ReactNode;
  testID?: string;
  valueTestID?: string;
}

/** Compact summary card mirroring the web marks `.statCard`. */
export function MarksStatCard({
  label,
  value,
  tone = 'blue',
  icon,
  testID,
  valueTestID,
}: MarksStatCardProps): React.JSX.Element {
  const {colors, radii, typography} = useTheme();
  const palette = PALETTE[tone] ?? PALETTE.blue;
  return (
    <SchoolersCard testID={testID} style={styles.card} contentStyle={styles.content}>
      <View
        style={[
          styles.iconWrap,
          {backgroundColor: palette.background, borderRadius: radii.md},
        ]}>
        {icon}
      </View>
      <View style={styles.textWrap}>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            fontWeight: typography.weights.semibold,
          }}>
          {label}
        </Text>
        <Text
          testID={valueTestID}
          style={{
            color: colors.text,
            fontSize: typography.sizes.xl,
            fontWeight: typography.weights.extrabold,
          }}>
          {value}
        </Text>
      </View>
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 145,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
});
