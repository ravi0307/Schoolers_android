import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersDropdown,
  SchoolersPagination,
  useTheme,
} from '@/design-system';

export interface MarksPagerProps {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  start: number;
  end: number;
  onChange: (page: number) => void;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  alwaysShow?: boolean;
  label?: string;
  testID?: string;
  pageSizeTestID?: string;
}

/** Range summary + page-size dropdown + prev/next controls (web Pagination). */
export function MarksPager({
  page,
  pageCount,
  pageSize,
  total,
  start,
  end,
  onChange,
  pageSizeOptions,
  onPageSizeChange,
  alwaysShow = false,
  label = '',
  testID,
  pageSizeTestID,
}: MarksPagerProps): React.JSX.Element | null {
  const {colors, spacing, typography} = useTheme();
  const hasPageSize =
    Boolean(pageSizeOptions?.length) && Boolean(onPageSizeChange);

  if (!total && !alwaysShow) {
    return null;
  }
  if (!alwaysShow && !hasPageSize && (total <= pageSize || pageCount <= 1)) {
    return null;
  }

  const firstItem = total ? start + 1 : 0;
  const rangeLabel = `Showing ${firstItem}–${end} of ${total}${
    label ? ` ${label}` : ''
  }`;

  return (
    <View
      testID={testID}
      style={[styles.root, {gap: spacing.space2, marginTop: spacing.space3}]}>
      <Text
        testID={testID ? `${testID}-range` : undefined}
        accessibilityLiveRegion="polite"
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
        }}>
        {rangeLabel}
      </Text>
      {hasPageSize ? (
        <View style={styles.sizeField}>
          <SchoolersDropdown
            testID={pageSizeTestID}
            label="Rows per page"
            value={String(pageSize)}
            options={(pageSizeOptions || []).map(size => ({
              value: String(size),
              label: String(size),
            }))}
            onChange={value => onPageSizeChange?.(Number(value))}
          />
        </View>
      ) : null}
      <SchoolersPagination
        testID={testID ? `${testID}-controls` : undefined}
        page={page}
        totalPages={pageCount}
        onChange={onChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
  sizeField: {
    maxWidth: 180,
  },
});
