import React from 'react';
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
import {X} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../theme';

export interface SchoolersBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  scrollable?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Modal sheet anchored to the bottom edge, with backdrop dismissal. */
export function SchoolersBottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scrollable = true,
  contentStyle,
  testID,
}: SchoolersBottomSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          style={[styles.backdrop, {backgroundColor: colors.backdrop}]}
          onPress={onClose}
          accessibilityLabel="Close sheet"
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderTopLeftRadius: radii.xl,
              borderTopRightRadius: radii.xl,
              paddingBottom: Math.max(insets.bottom, spacing.space4),
            },
          ]}>
          <View style={styles.handleWrap}>
            <View
              style={[styles.handle, {backgroundColor: colors.borderSoft}]}
            />
          </View>
          {title || subtitle ? (
            <View style={[styles.header, {paddingHorizontal: spacing.space5}]}>
              <View style={styles.headerText}>
                {title ? (
                  <Text
                    accessibilityRole="header"
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sectionTitle,
                      fontWeight: typography.weights.bold,
                    }}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      marginTop: 2,
                    }}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={8}
                style={[
                  styles.closeButton,
                  {backgroundColor: colors.neutral100, borderRadius: radii.full},
                ]}>
                <X size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          ) : null}
          {scrollable ? (
            <ScrollView
              style={styles.body}
              contentContainerStyle={[
                {paddingHorizontal: spacing.space5, paddingBottom: spacing.space4},
                contentStyle,
              ]}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.body,
                {paddingHorizontal: spacing.space5, paddingBottom: spacing.space4},
                contentStyle,
              ]}>
              {children}
            </View>
          )}
          {footer ? (
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.borderSoft,
                  paddingHorizontal: spacing.space5,
                  paddingTop: spacing.space3,
                },
              ]}>
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    maxHeight: '88%',
    width: '100%',
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
    paddingRight: 12,
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  footer: {
    borderTopWidth: 1,
  },
});
