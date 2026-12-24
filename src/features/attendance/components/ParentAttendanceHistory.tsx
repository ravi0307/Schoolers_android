import React, {useMemo, useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersEmptyState,
  SchoolersFilterSheet,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import type {ParentAttendanceRecord} from '../types';
import {formatDate, todayIso} from '@/shared/format';
import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_TONES,
  buildParentHistoryRows,
  type BadgeTone,
  type ParentHistoryRow,
} from '../utils';

interface ParentAttendanceHistoryProps {
  records: ParentAttendanceRecord[];
  leaveMap: Map<string, unknown>;
  holidayMap: Map<string, unknown>;
  yearStart: string | null;
  yearEnd: string | null;
  selectedDateKey?: string | null;
  onSelectDate: (dateKey: string) => void;
}

const PAGE_SIZE = 10;

export function ParentAttendanceHistory({
  records,
  leaveMap,
  holidayMap,
  yearStart,
  yearEnd,
  selectedDateKey,
  onSelectDate,
}: ParentAttendanceHistoryProps): React.JSX.Element {
  const {colors, typography} = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const todayKey = todayIso();

  const historyRows = useMemo<ParentHistoryRow[]>(
    () =>
      buildParentHistoryRows({
        records,
        leaveMap,
        holidayMap,
        yearStart,
        yearEnd,
        todayKey,
      }),
    [records, leaveMap, holidayMap, yearStart, yearEnd, todayKey],
  );

  const historyMonthOptions = useMemo(
    () =>
      [...new Set(historyRows.map(row => row.date.slice(0, 7)))]
        .sort()
        .reverse(),
    [historyRows],
  );

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return historyRows.filter(row => {
      if (monthFilter !== 'all' && !row.date.startsWith(monthFilter)) {
        return false;
      }
      if (statusFilter !== 'all' && row.status !== statusFilter) {
        return false;
      }
      if (query) {
        const haystack = `${row.date} ${row.day} ${row.status} ${
          row.remarks ?? ''
        }`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [historyRows, search, statusFilter, monthFilter]);

  const totalPages = Math.ceil(filteredRows.length / PAGE_SIZE) || 1;
  const currentPage = page > totalPages ? totalPages : page;
  const pageItems = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const handleSearch = (text: string) => {
    setSearch(text);
    setPage(1);
  };

  const handleFilterApply = (values: Record<string, string[]>) => {
    setMonthFilter(values.month?.[0] || 'all');
    setStatusFilter(values.status?.[0] || 'all');
    setPage(1);
    setShowFilters(false);
  };

  const handleFilterReset = () => {
    setMonthFilter('all');
    setStatusFilter('all');
    setSearch('');
    setPage(1);
  };

  const filterSections = [
    {
      key: 'month',
      title: 'Month',
      options: [
        {value: 'all', label: 'All Months'},
        ...historyMonthOptions.map(key => ({
          value: key,
          label: formatDate(`${key}-01`, 'MMMM yyyy'),
        })),
      ],
    },
    {
      key: 'status',
      title: 'Status',
      options: [
        {value: 'all', label: 'All Status'},
        {value: 'Present', label: 'Present'},
        {value: 'Absent', label: 'Absent'},
        {value: 'Leave', label: 'Leave'},
        {value: 'Half Day', label: 'Half Day'},
      ],
    },
  ];

  const currentFilters = {
    month: [monthFilter === 'all' ? 'all' : monthFilter],
    status: [statusFilter === 'all' ? 'all' : statusFilter],
  };

  return (
    <SchoolersCard title="Attendance History" style={styles.card}>
      <View style={styles.toolsRow}>
        <View style={styles.searchWrap}>
          <SchoolersSearchBar
            value={search}
            onChangeText={handleSearch}
            onSubmit={() => setPage(1)}
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
            placeholder="Search by date, status, or remarks..."
          />
        </View>
        <SchoolersButton
          label="Filters"
          variant="outline"
          size="compact"
          onPress={() => setShowFilters(true)}
        />
      </View>

      <SchoolersFilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        sections={filterSections}
        value={currentFilters}
        onApply={handleFilterApply}
        onReset={handleFilterReset}
      />

      <View
        style={[
          styles.table,
          {borderColor: colors.borderSoft, borderRadius: 8},
        ]}>
        <View
          style={[
            styles.tableHeader,
            {backgroundColor: colors.surfaceRaised, borderBottomColor: colors.borderSoft},
          ]}>
          <Text style={[styles.tableCell, styles.colDate, styles.headerCell, {color: colors.textMuted}]}>
            Date
          </Text>
          <Text style={[styles.tableCell, styles.colDay, styles.headerCell, {color: colors.textMuted}]}>
            Day
          </Text>
          <Text style={[styles.tableCell, styles.colStatus, styles.headerCell, {color: colors.textMuted}]}>
            Status
          </Text>
          <Text style={[styles.tableCell, styles.colRemarks, styles.headerCell, {color: colors.textMuted}]}>
            Remarks
          </Text>
        </View>
        {pageItems.length === 0 ? (
          <View style={styles.tableEmpty}>
            <SchoolersEmptyState
              title="No attendance records"
              description="No records match these filters."
            />
          </View>
        ) : (
          pageItems.map(row => {
            const isSelected = selectedDateKey === row.date;
            return (
              <TouchableOpacity
                key={row.id}
                style={[
                  styles.tableRow,
                  {borderBottomColor: colors.borderSoft},
                  isSelected && {backgroundColor: colors.primaryLight},
                ]}
                onPress={() => onSelectDate(row.date)}
                accessibilityRole="button"
                accessibilityLabel={`${formatDate(
                  row.date,
                  'MMM d, yyyy',
                )} ${row.status}`}>
                <Text style={[styles.tableCell, styles.colDate, {color: colors.text, fontSize: typography.sizes.meta}]}>
                  {formatDate(row.date, 'MMM d, yyyy')}
                </Text>
                <Text style={[styles.tableCell, styles.colDay, {color: colors.textMuted, fontSize: typography.sizes.meta}]}>
                  {row.day}
                </Text>
                <View style={[styles.tableCell, styles.colStatus]}>
                  <SchoolersBadge
                    label={
                      ATTENDANCE_STATUS_LABELS[row.status] ?? row.status
                    }
                    tone={
                      (ATTENDANCE_STATUS_TONES[row.status] as BadgeTone) ??
                      'neutral'
                    }
                    size="sm"
                  />
                </View>
                <Text
                  style={[styles.tableCell, styles.colRemarks, {color: colors.text, fontSize: typography.sizes.meta}]}
                  numberOfLines={2}>
                  {row.remarks || '—'}
                </Text>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <SchoolersPagination
        page={currentPage}
        totalPages={totalPages}
        onChange={setPage}
        style={styles.pagination}
      />
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  card: {},
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchWrap: {flex: 1},
  table: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  tableCell: {
    paddingHorizontal: 8,
  },
  headerCell: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  colDate: {flex: 1.5, minWidth: 86},
  colDay: {flex: 0.7, minWidth: 36},
  colStatus: {flex: 1.2, minWidth: 68},
  colRemarks: {flex: 2, minWidth: 80},
  tableEmpty: {
    padding: 20,
  },
  pagination: {
    marginTop: 12,
  },
});

export default ParentAttendanceHistory;
