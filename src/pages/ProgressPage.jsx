import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllEntries, deleteEntry, saveEntry } from '../store/localStore.js';
import { getMangaByIds } from '../api/mangadex.js';
import { clamp, formatDate } from '../utils/helpers.js';
import { initScrollReveal } from '../ui/animations.js';
import { useToast } from '../components/Toast.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { SectionHeader, EmptyState } from '../components/States.jsx';

export default function ProgressPage() {
  const rootRef = useRef(null);
  const toast = useToast();
  const [entries, setEntries] = useState(null);
  // id -> { cover, coverFull } fetched live from the API, like the home grids
  const [covers, setCovers] = useState({});

  useEffect(() => {
    let alive = true;
    getAllEntries().then((list) => {
      if (!alive) return;
      const tracked = list
        .filter((e) => e.lastChapterId)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setEntries(tracked);

      // Hydrate covers from the API so they always match the homepage.
      getMangaByIds(tracked.map((e) => e.mangaId))
        .then((mangas) => {
          if (!alive) return;
          const map = {};
          for (const m of mangas) map[m.id] = { cover: m.coverSmall, coverFull: m.coverFull };
          setCovers(map);
        })
        .catch(() => { /* fall back to stored covers */ });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (entries?.length) initScrollReveal(rootRef.current);
  }, [entries]);

  const removeEntry = async (entry) => {
    await deleteEntry(entry.mangaId);
    setEntries((list) => list.filter((e) => e.mangaId !== entry.mangaId));
    toast(`Removed “${entry.title}”`);
  };

  const markCompleted = async (entry) => {
    const saved = await saveEntry({ mangaId: entry.mangaId, status: 'completed', progress: 100 });
    setEntries((list) => list.map((e) => (e.mangaId === entry.mangaId ? { ...e, ...saved } : e)));
    toast(`“${entry.title}” completed`);
  };

  return (
    <section className="page-section" ref={rootRef}>
      <SectionHeader title="Progress" subtitle="Where you are in every series" />

      {entries === null ? null : !entries.length ? (
        <EmptyState
          icon="⏳"
          title="No progress yet"
          text="Open a chapter in the reader and your progress will show up here."
        />
      ) : (
        <div className="progress-list">
          {entries.map((entry) => {
            const pct = clamp(Math.round(entry.progress || 0), 0, 100);
            const live = covers[entry.mangaId];
            const coverFull = live?.coverFull;
            return (
              <article className="progress-card" data-reveal="" key={entry.mangaId}>
                <img
                  className="progress-card__cover"
                  src={live?.cover || entry.cover || ''}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (coverFull && img.src !== coverFull) img.src = coverFull;
                    else img.classList.add('is-broken');
                  }}
                />
                <div className="progress-card__body">
                  <div className="progress-card__head">
                    <Link className="progress-card__title" to={`/manga/${entry.mangaId}`}>
                      {entry.title}
                    </Link>
                    <StatusBadge status={entry.status} />
                  </div>
                  <p className="progress-card__meta">
                    {entry.lastChapter || '—'} · page {entry.lastPage || 1} · updated {formatDate(entry.updatedAt)}
                  </p>
                  <div
                    className="progress-bar"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span className="progress-bar__fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="progress-card__pct">{pct}%</span>
                </div>

                <div className="progress-card__actions">
                  <Link className="btn btn--primary btn--sm" to={`/reader/${entry.lastChapterId}`}>
                    Resume
                  </Link>
                  {entry.status !== 'completed' && (
                    <button
                      className="btn btn--ghost btn--sm"
                      type="button"
                      onClick={() => markCompleted(entry)}
                    >
                      ✓ Completed
                    </button>
                  )}
                  <button
                    className="icon-btn progress-card__remove"
                    type="button"
                    aria-label={`Remove ${entry.title} from progress`}
                    title="Remove"
                    onClick={() => removeEntry(entry)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7zm3 2v8h2v-8zm4 0v8h2v-8z" />
                    </svg>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
