import React, {useMemo, useState} from 'react';
import {
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {Calendar, ChevronLeft, ChevronRight} from 'lucide-react-native';
import {useTheme} from '../theme';

export interface SchoolersDatePickerProps {
  label?: string;
  /** Date value as `YYYY-MM-DD`, or null when unset. */
  value?: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  /** Earliest selectable date as `YYYY-MM-DD`. */
  minDate?: string;
  /** Latest selectable date as `YYYY-MM-DD`. */
  maxDate?: string;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Formats a local Date as `YYYY-MM-DD`. */
export function formatDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses `YYYY-MM-DD` into a local Date, or null when invalid. */
export function parseDateValue(value?: string | null): Date | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatDisplayDate(value?: string | null): string | null {
  const date = parseDateValue(value);
  if (!date) {
    return null;
  }
  return `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

/**
 * Calendar date picker rendered in a modal dialog. Pure JavaScript so it works
 * without an additional native module and respects `minDate` / `maxDate`.
 */
export function SchoolersDatePicker({
  label,
  value,
  onChange,
  placeholder = 'Select a date',
  error,
  hint,
  required = false,
  disabled = false,
  minDate,
  maxDate,
  containerStyle,
  testID,
}: SchoolersDatePickerProps): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();
  const [open, setOpen] = useState(false);
  const selectedDate = parseDateValue(value);
  const initial = selectedDate ?? new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const hasError = Boolean(error);

  const openPicker = () => {
    const base = selectedDate ?? new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const days = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isOutOfRange = (date: Date): boolean => {
    const formatted = formatDateValue(date);
    if (minDate && formatted < minDate) {
      return true;
    }
    if (maxDate && formatted > maxDate) {
      return true;
    }
    return false;
  };

  const goToMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectDay = (day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    if (isOutOfRange(date)) {
      return;
    }
    onChange(formatDateValue(date));
    setOpen(false);
  };

  const selectToday = () => {
    const today = new Date();
    if (!isOutOfRange(today)) {
      onChange(formatDateValue(today));
      setOpen(false);
    }
  };

  const selectedValue = selectedDate ? formatDateValue(selectedDate) : null;
  const todayValue = formatDateValue(new Date());
  const displayValue = formatDisplayDate(value);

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
        onPress={openPicker}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label ?? placeholder}
        accessibilityValue={{text: displayValue ?? placeholder}}
        accessibilityState={{disabled, expanded: open}}
        style={[
          styles.trigger,
          {
            borderColor: hasError ? colors.danger : colors.inputBorder,
            borderRadius: radii.md,
            backgroundColor: colors.inputBg,
            opacity: disabled ? 0.6 : 1,
          },
        ]}>
        <Text
          style={{
            flex: 1,
            color: displayValue ? colors.text : colors.textSubtle,
            fontSize: typography.sizes.body,
          }}>
          {displayValue ?? placeholder}
        </Text>
        <Calendar size={18} color={colors.textMuted} />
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
          onPress={() => setOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.dialog,
              shadows.lg,
              {backgroundColor: colors.card, borderRadius: radii.lg},
            ]}>
            <View style={styles.monthRow}>
              <Pressable
                onPress={() => goToMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                hitSlop={8}
                style={styles.navButton}>
                <ChevronLeft size={20} color={colors.primary} />
              </Pressable>
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.cardTitle,
                  fontWeight: typography.weights.bold,
                }}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <Pressable
                onPress={() => goToMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={8}
                style={styles.navButton}>
                <ChevronRight size={20} color={colors.primary} />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((weekday, index) => (
                <Text
                  key={`${weekday}-${index}`}
                  style={[
                    styles.weekday,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    },
                  ]}>
                  {weekday}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {days.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }
                const date = new Date(viewYear, viewMonth, day);
                const dateValue = formatDateValue(date);
                const isSelected = dateValue === selectedValue;
                const isToday = dateValue === todayValue;
                const isDisabled = isOutOfRange(date);
                return (
                  <View key={dateValue} style={styles.dayCell}>
                    <Pressable
                      onPress={() => selectDay(day)}
                      disabled={isDisabled}
                      accessibilityRole="button"
                      accessibilityLabel={`${day} ${MONTHS[viewMonth]} ${viewYear}`}
                      accessibilityState={{selected: isSelected, disabled: isDisabled}}
                      style={[
                        styles.dayButton,
                        {
                          borderRadius: radii.full,
                          backgroundColor: isSelected
                            ? colors.primary
                            : isToday
                            ? colors.primaryLight
                            : 'transparent',
                          opacity: isDisabled ? 0.3 : 1,
                        },
                      ]}>
                      <Text
                        style={{
                          color: isSelected ? colors.white : colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: isSelected || isToday
                            ? typography.weights.bold
                            : typography.weights.regular,
                        }}>
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View
              style={[styles.footer, {borderTopColor: colors.borderSoft}]}>
              <Pressable
                onPress={() => {
                  onChange(null);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="Clear date"
                style={styles.footerButton}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Clear
                </Text>
              </Pressable>
              <Pressable
                onPress={selectToday}
                accessibilityRole="button"
                accessibilityLabel="Select today"
                style={styles.footerButton}>
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Today
                </Text>
              </Pressable>
            </View>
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
    padding: 20,
  },
  dialog: {
    padding: 16,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  dayButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 8,
  },
  footerButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
