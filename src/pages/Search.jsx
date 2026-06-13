import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchManga } from '../api/mangadex.js';
import { getStatusMap } from '../store/localStore.js';
import { useDebouncedValue } from '../utils/hooks.js';
import CardGrid from '../components/CardGrid.jsx';
import Pagination from '../components/Pagination.jsx';
import { SectionHeader, EmptyState, ErrorBlock } from '../components/States.jsx';

const PAGE_SIZE = 24;

export default function Search() {
  // Query + page live in the URL -> back button and refresh keep the search.
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const page = Number(searchParams.get('p') || 0);

  const debouncedQuery = useDebouncedValue(query, 400);
  const [result, setResult] = useState(null); // { items, total }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusMap, setStatusMap] = useState({});
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    getStatusMap().then(setStatusMap);
  }, []);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (q.length < 2) {
      setResult(null);
      setError(null);
      return;
    }

    let alive = true;
    setLoading(true);
    setError(null);

    searchManga({ query: q, limit: PAGE_SIZE, offset: page * PAGE_SIZE })
      .then((res) => alive && setResult(res))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));

    return () => { alive = false; };
  }, [debouncedQuery, page]);

  const update = (q, p) => setSearchParams(q ? { q, ...(p ? { p } : {}) } : {}, { replace: true });

  return (
    <section className="page-section">
      <SectionHeader title="Search" subtitle="Find your next favorite series" />

      <div className="search-bar glass animate__animated animate__fadeInDown">
        <svg className="search-bar__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" />
        </svg>
        <input
          ref={inputRef}
          className="search-input"
          type="search"
          placeholder="Search manga by title…"
          value={query}
          autoComplete="off"
          aria-label="Search manga"
          onChange={(e) => update(e.target.value, 0)}
        />
      </div>

      <div className="search-results">
        {error ? (
          <ErrorBlock message={error} onRetry={() => update(query, page)} />
        ) : loading ? (
          <CardGrid loading skeletonCount={PAGE_SIZE / 2} />
        ) : result ? (
          <CardGrid
            items={result.items}
            quickTrack
            statusMap={statusMap}
            onTracked={(id, status) =>
              setStatusMap((m) => {
                const next = { ...m };
                if (status) next[id] = status; else delete next[id];
                return next;
              })}
          >
            <EmptyState icon="🌫️" title="No results" text={`Nothing found for “${debouncedQuery}”.`} />
          </CardGrid>
        ) : (
          <EmptyState icon="🔍" title="Search MangaDex" text="Type at least two characters to start searching." />
        )}
      </div>

      {result && !loading && (
        <div className="search-footer">
          <p className="search-count">{result.total.toLocaleString()} results</p>
          <Pagination
            total={result.total}
            limit={PAGE_SIZE}
            offset={page * PAGE_SIZE}
            onPage={(p) => update(query, p)}
          />
        </div>
      )}
    </section>
  );
}
