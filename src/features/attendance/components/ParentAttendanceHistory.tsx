import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {
  SchoolersCard,
  SchoolersSearchBar,
  SchoolersBadge,
  SchoolersPagination,
  SchoolersEmptyState,
  SchoolersFilterSheet,
  SchoolersButton,
} from '@/design-system/components';
import type {ParentAttendanceRecord} from '../types';
import {
  formatDate,
  localDateKey,
  parseIsoDate,
  todayIso,
  formatClock,
} from '@/shared/format';
import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_TONES,
} from '../utils';

interface ParentAttendanceHistoryProps {
  records: ParentAttendanceRecord[];
  leaveMap: Map<string, unknown>;
  holidayMap: Map<string, unknown>;
  yearStart: string | null;
  yearEnd: string | null;
  onSelectRecord: (record: ParentAttendanceRecord | null) => void;
  selectedRecord: ParentAttendanceRecord | null;
}

const PAGE_SIZES = [10, 20, 25, 50];

export function ParentAttendanceHistory({
  records,
  leaveMap,
  holidayMap,
  yearStart,
  yearEnd,
  onSelectRecord,
}: ParentAttendanceHistoryProps) {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [monthFilter, setMonthFilter] = React.useState('all');
  const [pageSize] = React.useState(PAGE_SIZES[0]);
  const [page, setPage] = React.useState(1);
  const [showFilters, setShowFilters] = React.useState(false);

  const historyRows = React.useMemo(() => {
    const rows = [];
    const attendanceByDate = new Map<string, ParentAttendanceRecord>();
    for (const row of records) {
      const key = localDateKey(parseIsoDate(row.date));
      if (!key || attendanceByDate.has(key)) continue;
      attendanceByDate.set(key, row);
    }

    const dates = new Set([
      ...attendanceByDate.keys(),
      ...leaveMap.keys(),
    ]);

    for (const key of dates) {
      if (yearStart && key < localDateKey(parseIsoDate(yearStart))) continue;
      if (yearEnd && key > localDateKey(parseIsoDate(yearEnd))) continue;

      const attendance = attendanceByDate.get(key);
      const leave = leaveMap.get(key);
      const isWorkingDay = !holidayMap.has(key) && !isWeekend(parseIsoDate(key));

      let status: string | null = null;
      if (leave && isWorkingDay) status = 'Leave';
      else if (attendance) status = attendance.status;
      else if (isWorkingDay) status = 'Not Marked';

      if (!status || (status === 'Absent' && (!isWorkingDay || key > todayIso()))) continue;

      rows.push({
        id: status === 'Leave' && leave
          ? `leave-${leave}-${key}`
          : `attendance-${attendance?.attendance_id || 'row'}-${key}`,
        date: key,
        day: formatDate(localDateKey(parseIsoDate(key)), 'EEE'),
        status: status!,
        checkIn: attendance?.check_in || null,
        checkOut: attendance?.check_out || null,
        remarks: attendance?.remarks || (leave as any)?.reason || null,
        recordedBy: attendance?.recorded_by_name || null,
      });
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [records, leaveMap, holidayMap, yearStart, yearEnd]);

  const historyMonthOptions = React.useMemo(() =>
    [...new Set(historyRows.map((row) => row.date.slice(0, 7)))]
      .sort()
      .reverse(), [historyRows]
  );

  const filteredRows = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return historyRows.filter((row) => {
      if (monthFilter !== 'all' && !row.date.startsWith(monthFilter)) return false;
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (query) {
        const haystack = `${row.date} ${row.day} ${row.status} ${row.remarks || ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [historyRows, search, statusFilter, monthFilter]);

  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1;
  const currentPage = page > totalPages ? totalPages : page;

  const pageItems = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSearch = (text: string) => {
    setSearch(text);
    setPage(1);
  };

  const handleSearchSubmit = () => {
    setPage(1);
  };

  const handleSearchClear = () => {
    setSearch('');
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
        ...historyMonthOptions.map((key) => ({value: key, label: formatDate(localDateKey(parseIsoDate(key + '-01')), 'MMMM yyyy')})),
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

  const currentFilters = {month: [monthFilter === 'all' ? 'all' : monthFilter], status: [statusFilter === 'all' ? 'all' : statusFilter]};

  return (
    <SchoolersCard title="Attendance History" style={styles.card}>
      <View style={styles.header}>
        <SchoolersButton
          label="Filters"
          variant="outline"
          size="compact"
          onPress={() => setShowFilters(true)}
        />
      </View>

      <View style={styles.toolsRow}>
        <SchoolersSearchBar
          value={search}
          onChangeText={handleSearch}
          onSubmit={handleSearchSubmit}
          onClear={handleSearchClear}
          placeholder="Search by date, status, or remarks..."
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

      <View style={styles.tableContainer}>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableCell, styles.colDate]}>Date</Text>
            <Text style={[styles.tableCell, styles.colDay]}>Day</Text>
            <Text style={[styles.tableCell, styles.colStatus]}>Status</Text>
            <Text style={[styles.tableCell, styles.colCheckIn]}>Check-in</Text>
            <Text style={[styles.tableCell, styles.colCheckOut]}>Check-out</Text>
            <Text style={[styles.tableCell, styles.colRemarks]}>Remarks</Text>
          </View>
          {pageItems.length === 0 ? (
            <View style={styles.tableEmpty}>
              <SchoolersEmptyState
                title="No attendance records"
                description="No records match these filters."
              />
            </View>
          ) : (
            pageItems.map((row) => (
              <TouchableOpacity
                key={row.id}
                style={styles.tableRow}
                onPress={() => onSelectRecord(records.find(r =>
                  localDateKey(parseIsoDate(r.date)) === row.date && r.status === row.status
                ) || null)}
              >
                <Text style={[styles.tableCell, styles.colDate]}>{formatDate(localDateKey(parseIsoDate(row.date)), 'MMM d, yyyy')}</Text>
                <Text style={[styles.tableCell, styles.colDay]}>{row.day}</Text>
                <Text style={[styles.tableCell, styles.colStatus]}>
                  <SchoolersBadge
                    label={ATTENDANCE_STATUS_LABELS[row.status as keyof typeof ATTENDANCE_STATUS_LABELS] || row.status}
                    tone={ATTENDANCE_STATUS_TONES[row.status as keyof typeof ATTENDANCE_STATUS_TONES] as any}
                  />
                </Text>
                <Text style={[styles.tableCell, styles.colCheckIn]}>{formatClock(row.checkIn)}</Text>
                <Text style={[styles.tableCell, styles.colCheckOut]}>{formatClock(row.checkOut)}</Text>
                <Text style={[styles.tableCell, styles.colRemarks]}>{row.remarks || '—'}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>

      {totalPages > 1 && (
        <SchoolersPagination
          page={currentPage}
          totalPages={totalPages}
          onChange={setPage}
        />
      )}
    </SchoolersCard>
  );
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

const styles = StyleSheet.create({
  card: {},
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  toolsRow: {
    marginBottom: 12,
  },
  tableContainer: {
    overflow: 'hidden',
  },
  table: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 10,
  },
  tableCell: {
    paddingHorizontal: 12,
    fontSize: 13,
  },
  colDate: {flex: 2.5, minWidth: 100},
  colDay: {flex: 1, minWidth: 50},
  colStatus: {flex: 1.5, minWidth: 80},
  colCheckIn: {flex: 1.5, minWidth: 70},
  colCheckOut: {flex: 1.5, minWidth: 70},
  colRemarks: {flex: 3, minWidth: 100},
  tableEmpty: {
    padding: 32,
  },
});

export default ParentAttendanceHistory;