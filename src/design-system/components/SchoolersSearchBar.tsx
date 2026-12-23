import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import {Search, X} from 'lucide-react-native';
import {useTheme} from '../theme';

export interface SchoolersSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onClear?: () => void;
  autoFocus?: boolean;
  editable?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersSearchBar({
  value,
  onChangeText,
  placeholder = 'Search',
  onSubmit,
  onClear,
  autoFocus = false,
  editable = true,
  containerStyle,
  testID,
}: SchoolersSearchBarProps): React.JSX.Element {
  const {colors, radii, typography} = useTheme();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.inputBg,
          borderColor: colors.inputBorder,
          borderRadius: radii.md,
        },
        containerStyle,
      ]}>
      <Search size={18} color={colors.textMuted} />
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        onSubmitEditing={onSubmit}
        returnKeyType="search"
        autoFocus={autoFocus}
        editable={editable}
        accessibilityLabel={placeholder}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        style={[
          styles.input,
          {color: colors.text, fontSize: typography.sizes.body},
        ]}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          style={styles.clearButton}>
          <X size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  clearButton: {
    padding: 2,
  },
});
