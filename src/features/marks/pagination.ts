import {useEffect, useMemo, useState} from 'react';
import {MARKS_PAGE_SIZE} from './utils';

const EMPTY_LIST: never[] = [];

export interface MarksPagerState<T> {
  page: number;
  setPage: (page: number) => void;
  pageCount: number;
  pageItems: T[];
  pageSize: number;
  total: number;
  start: number;
  end: number;
}

/**
 * Pager state for APIs that return a page of rows plus the server-side total.
 * `resetKey` should change whenever filters change, but not on refresh, so a
 * refresh keeps the parent on the page they were reading.
 */
export function useMarksServerPagination<T>({
  page,
  setPage,
  items,
  total = 0,
  resetKey,
  pageSize = MARKS_PAGE_SIZE,
}: {
  page: number;
  setPage: (page: number) => void;
  items?: T[] | null;
  total?: number | null;
  resetKey?: string | number;
  pageSize?: number;
}): MarksPagerState<T> {
  const count = Math.max(0, Number(total) || 0);
  const pageCount = Math.max(1, Math.ceil(count / pageSize));

  useEffect(() => {
    setPage(1);
  }, [resetKey, setPage]);

  // While a query is loading or has failed, `total` is unknown. Clamping to a
  // one-page fallback would silently jump back to page 1 and hide the error.
  useEffect(() => {
    if (count > 0 && page > pageCount) {
      setPage(pageCount);
    }
  }, [count, page, pageCount, setPage]);

  const start = (page - 1) * pageSize;
  const pageItems = (items ?? EMPTY_LIST) as T[];
  return {
    page,
    setPage,
    pageCount,
    pageItems,
    pageSize,
    total: count,
    start,
    end: Math.min(start + pageItems.length, count),
  };
}

export function useMarksLocalPagination<T>(
  items: T[] | null | undefined,
  pageSize: number = MARKS_PAGE_SIZE,
  resetKey?: string | number,
): MarksPagerState<T> {
  const list = (items ?? EMPTY_LIST) as T[];
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  // Callers whose data briefly clears during a refetch should pass a stable
  // reset key; otherwise a 5 -> 0 -> 5 flicker silently jumps back to page 1.
  const pageResetKey = resetKey === undefined ? list.length : resetKey;

  useEffect(() => {
    setPage(1);
  }, [pageResetKey, pageSize]);

  useEffect(() => {
    // Do not clamp while the list is briefly empty (e.g. a refetch with
    // clearOnChange); the reset key above owns genuine resets.
    if (list.length > 0 && page > pageCount) {
      setPage(pageCount);
    }
  }, [list.length, page, pageCount]);

  const start = (page - 1) * pageSize;
  const pageItems = useMemo(
    () => list.slice(start, start + pageSize),
    [list, start, pageSize],
  );

  return {
    page,
    setPage,
    pageCount,
    pageItems,
    pageSize,
    total: list.length,
    start,
    end: Math.min(start + pageSize, list.length),
  };
}

export const useMarksPagination = useMarksLocalPagination;
