import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPopular, getRecent } from '../api/mangadex.js';
import { getAllEntries } from '../store/localStore.js';
import { initScrollReveal } from '../ui/animations.js';
import CardGrid from '../components/CardGrid.jsx';
import { SectionHeader, ErrorBlock } from '../components/States.jsx';

export default function Home() {
  const rootRef = useRef(null);
  const [popular, setPopular] = useState(null);
  const [recent, setRecent] = useState(null);
  const [continueList, setContinueList] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  const onTracked = (id, status) =>
    setStatusMap((m) => {
      const next = { ...m };
      if (status) next[id] = status; else delete next[id];
      return next;
    });

  useEffect(() => {
    let alive = true;
    setError(null);

    getAllEntries().then((entries) => {
      if (!alive) return;
      const map = {};
      for (const e of entries) map[e.mangaId] = e.status;
      setStatusMap(map);
      setContinueList(
        entries
          .filter((e) => e.status === 'reading' && e.lastChapterId)
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
          .slice(0, 8)
          .map((e) => ({
            id: e.mangaId, title: e.title, cover: e.cover, coverSmall: e.cover, __entry: e,
          }))
      );
    });

    Promise.all([getPopular(12), getRecent(12)])
      .then(([pop, rec]) => {
        if (!alive) return;
        setPopular(pop.items);
        setRecent(rec.items);
      })
      .catch((err) => alive && setError(err.message));

    return () => { alive = false; };
  }, [retry]);

  useEffect(() => {
    initScrollReveal(rootRef.current);
  }, [popular, recent]);

  return (
    <div ref={rootRef}>
      <section className="hero animate__animated animate__fadeIn">
        <div className="hero__glow" />
        <h1 className="hero__title">
          Your manga,<br /><em>beautifully tracked.</em>
        </h1>
        <p className="hero__subtitle">
          Search thousands of titles, read with a fluid reader and keep your
          progress — all locally, all yours.
        </p>
        <div className="hero__actions">
          <Link className="btn btn--primary btn--lg" to="/search">Start exploring</Link>
          <Link className="btn btn--ghost btn--lg" to="/">My library</Link>
        </div>
      </section>

      {continueList.length > 0 && (
        <section className="page-section">
          <SectionHeader title="Continue reading" subtitle="Pick up where you left off" />
          <CardGrid items={continueList} row />
        </section>
      )}

      {error ? (
        <ErrorBlock message={error} onRetry={() => setRetry((n) => n + 1)} />
      ) : (
        <>
          <section className="page-section">
            <SectionHeader title="Popular right now" subtitle="Most followed on MangaDex" />
            <CardGrid
              items={popular || []}
              loading={!popular}
              quickTrack
              statusMap={statusMap}
              onTracked={onTracked}
            />
          </section>

          <section className="page-section">
            <SectionHeader title="Recently updated" subtitle="Fresh chapters, just dropped" />
            <CardGrid
              items={recent || []}
              loading={!recent}
              quickTrack
              statusMap={statusMap}
              onTracked={onTracked}
            />
          </section>
        </>
      )}
    </div>
  );
}
