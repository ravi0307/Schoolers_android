import React, {useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {Check, ChevronDown} from 'lucide-react-native';
import {useTheme} from '../theme';

export interface DropdownOption {
  label: string;
  value: string;
}

export interface SchoolersDropdownProps {
  label?: string;
  options: DropdownOption[];
  value?: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Single-select dropdown presented as an accessible modal option list. */
export function SchoolersDropdown({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  error,
  hint,
  required = false,
  disabled = false,
  containerStyle,
  testID,
}: SchoolersDropdownProps): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value);
  const hasError = Boolean(error);
  const isDisabled = disabled || options.length === 0;

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? (
        <Text
          style={{
            color: colors.text,
            fontSize: typography.sizes.label,
            fontWeight: typography.weights.semibold,
            marginBottom: spacing.space1,
          }}>
          {label}
          {required ? <Text style={{color: colors.danger}}> *</Text> : null}
        </Text>
      ) : null}
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label ?? placeholder}
        accessibilityValue={{text: selected ? selected.label : placeholder}}
        accessibilityState={{disabled: isDisabled, expanded: open}}
        style={[
          styles.trigger,
          {
            borderColor: hasError ? colors.danger : colors.inputBorder,
            borderRadius: radii.md,
            backgroundColor: colors.inputBg,
            opacity: isDisabled ? 0.6 : 1,
          },
        ]}>
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: selected ? colors.text : colors.textSubtle,
            fontSize: typography.sizes.body,
          }}>
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: colors.danger,
            fontSize: typography.sizes.meta,
            marginTop: spacing.space1,
          }}>
          {error}
        </Text>
      ) : hint ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            marginTop: spacing.space1,
          }}>
          {hint}
        </Text>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable
          style={[styles.backdrop, {backgroundColor: colors.overlay}]}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close options">
          <Pressable
            style={[
              styles.menu,
              shadows.lg,
              {backgroundColor: colors.card, borderRadius: radii.lg},
            ]}
            onPress={() => {}}>
            {label ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                  textTransform: 'uppercase',
                  letterSpacing: typography.letterSpacing.label,
                  paddingHorizontal: spacing.space4,
                  paddingTop: spacing.space4,
                  paddingBottom: spacing.space2,
                }}>
                {label}
              </Text>
            ) : null}
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {options.map(option => {
                const isSelected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{selected: isSelected}}
                    style={({pressed}) => [
                      styles.option,
                      {
                        backgroundColor: pressed
                          ? colors.neutral100
                          : isSelected
                          ? colors.primaryLight
                          : 'transparent',
                      },
                    ]}>
                    <Text
                      style={{
                        flex: 1,
                        color: isSelected ? colors.primary : colors.text,
                        fontSize: typography.sizes.body,
                        fontWeight: isSelected
                          ? typography.weights.semibold
                          : typography.weights.regular,
                      }}>
                      {option.label}
                    </Text>
                    {isSelected ? (
                      <Check size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    width: '100%',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  menu: {
    maxHeight: '70%',
    paddingBottom: 8,
  },
  list: {
    paddingHorizontal: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 10,
  },
});
