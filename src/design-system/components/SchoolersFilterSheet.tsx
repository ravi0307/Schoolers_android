import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme';
import {SchoolersBottomSheet} from './SchoolersBottomSheet';
import {SchoolersButton} from './SchoolersButton';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterSection {
  key: string;
  title: string;
  options: FilterOption[];
  /** When true, several values can be selected for this section. */
  multiple?: boolean;
}

/** Selected values keyed by section key. */
export type FilterValues = Record<string, string[]>;

export interface SchoolersFilterSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  sections: FilterSection[];
  value: FilterValues;
  onApply: (values: FilterValues) => void;
  onReset?: () => void;
  applyLabel?: string;
  resetLabel?: string;
  testID?: string;
}

function toggleValue(
  current: string[] | undefined,
  optionValue: string,
  multiple: boolean,
): string[] {
  const selected = current ?? [];
  if (multiple) {
    return selected.includes(optionValue)
      ? selected.filter(item => item !== optionValue)
      : [...selected, optionValue];
  }
  return selected.includes(optionValue) ? [] : [optionValue];
}

/** Multi-section filter drawer built on the bottom sheet. */
export function SchoolersFilterSheet({
  visible,
  onClose,
  title = 'Filters',
  sections,
  value,
  onApply,
  onReset,
  applyLabel = 'Apply Filters',
  resetLabel = 'Reset',
  testID,
}: SchoolersFilterSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const [draft, setDraft] = useState<FilterValues>(value);

  useEffect(() => {
    if (visible) {
      setDraft(value);
    }
    // Only resync when the sheet opens; edits inside are local until Apply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleToggle = (section: FilterSection, optionValue: string) => {
    setDraft(prev => ({
      ...prev,
      [section.key]: toggleValue(prev[section.key], optionValue, Boolean(section.multiple)),
    }));
  };

  const handleReset = () => {
    const cleared: FilterValues = {};
    sections.forEach(section => {
      cleared[section.key] = [];
    });
    setDraft(cleared);
    onReset?.();
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      testID={testID}
      footer={
        <View style={styles.footerRow}>
          <SchoolersButton
            label={resetLabel}
            variant="outline"
            onPress={handleReset}
            style={styles.footerButton}
          />
          <SchoolersButton
            label={applyLabel}
            onPress={handleApply}
            style={styles.footerButton}
          />
        </View>
      }>
      {sections.map(section => {
        const selected = draft[section.key] ?? [];
        return (
          <View key={section.key} style={{marginBottom: spacing.space4}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.label,
                fontWeight: typography.weights.semibold,
                marginBottom: spacing.space2,
              }}>
              {section.title}
            </Text>
            <View style={styles.chips}>
              {section.options.map(option => {
                const isSelected = selected.includes(option.value);
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => handleToggle(section, option.value)}
                    accessibilityRole="button"
                    accessibilityState={{selected: isSelected}}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radii.full,
                        borderColor: isSelected ? colors.primary : colors.inputBorder,
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.surfaceRaised,
                        paddingHorizontal: spacing.space3,
                        paddingVertical: spacing.space2,
                      },
                    ]}>
                    <Text
                      style={{
                        color: isSelected ? colors.white : colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: isSelected
                          ? typography.weights.semibold
                          : typography.weights.regular,
                      }}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
  },
  footerRow: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  footerButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});
