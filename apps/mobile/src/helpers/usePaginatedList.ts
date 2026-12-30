import { useRef, useState } from 'react';

/**
 * Pages of a list, loaded one after another. The page decides when to load (focus, filter change);
 * an answer that arrives after a newer request is dropped.
 */
export function usePaginatedList<T>(fetchPage: (page: number) => Promise<{ rows: T[]; more: boolean }>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const paging = useRef({ page: 1, more: false, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const found = await fetchPage(page);
      if (id !== paging.current.request) return;
      paging.current = { page, more: found.more, request: id };
      setRows((list) => (page === 1 ? found.rows : [...(list ?? []), ...found.rows]));
    } catch (e) {
      if (id !== paging.current.request) return;
      // Keep paging from where it was, so scrolling again retries.
      paging.current.more = page > 1;
      setError(e instanceof Error ? e.message : String(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

  const loadMore = () => {
    if (paging.current.more) load(paging.current.page + 1);
  };

  /** Empties the list and drops an answer still on its way, for a filter that just changed. */
  const reset = () => {
    paging.current.request++;
    paging.current.more = false;
    setRows(null);
  };

  return { rows, setRows, error, fetching, load, loadMore, reset };
}
