import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getManga, getChapterFeed } from '../api/mangadex.js';
import { getEntry, saveEntry, deleteEntry, STATUSES } from '../store/localStore.js';
import { truncate } from '../utils/helpers.js';
import { useToast } from '../components/Toast.jsx';
import Pagination from '../components/Pagination.jsx';
import { SkeletonRows } from '../components/Skeletons.jsx';
import { EmptyState, ErrorBlock } from '../components/States.jsx';

const CHAPTERS_PER_PAGE = 96;

export default function MangaDetail() {
  const { id } = useParams();
  const toast = useToast();

  const [manga, setManga] = useState(null);
  const [entry, setEntry] = useState(null);
  const [feed, setFeed] = useState(null); // { chapters, total }
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setManga(null);
    setError(null);
    setOffset(0);
    Promise.all([getManga(id), getEntry(id)])
      .then(([m, e]) => {
        if (!alive) return;
        setManga(m);
        setEntry(e);
      })
      .catch((err) => alive && setError(err.message));
    return () => { alive = false; };
  }, [id]);

  useEffect(() => {
    let alive = true;
    setFeed(null);
    getChapterFeed(id, { limit: CHAPTERS_PER_PAGE, offset })
      .then((res) => alive && setFeed(res))
      .catch((err) => alive && setError(err.message));
    return () => { alive = false; };
  }, [id, offset]);

  if (error) return <ErrorBlock message={error} />;

  if (!manga) {
    return (
      <div className="detail-loading">
        <div className="skeleton detail-loading__cover" />
        <div className="detail-loading__body">
          <div className="skeleton skeleton--line skeleton--title" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line skeleton--short" />
        </div>
      </div>
    );
  }

  const onStatusChange = async (value) => {
    if (value === 'none') {
      await deleteEntry(id);
      setEntry(null);
      toast('Removed from library');
    } else {
      const saved = await saveEntry({
        mangaId: id, title: manga.title, cover: manga.coverSmall, status: value,
      });
      setEntry(saved);
      toast(`Marked as ${value}`);
    }
  };

  // Manually mark progress up to a chapter — no need to open the reader.
  // Works for external chapters too (track what you read elsewhere).
  const markReadUpTo = async (ch, rowIndex) => {
    const globalIndex = offset + rowIndex;
    const total = feed?.total || globalIndex + 1;
    const pct = Math.round(((globalIndex + 1) / total) * 100);
    const saved = await saveEntry({
      mangaId: id,
      title: manga.title,
      cover: manga.coverSmall,
      status: entry?.status === 'completed' ? 'completed' : 'reading',
      lastChapterId: ch.id,
      lastChapter: ch.label,
      lastPage: 1,
      progress: pct,
    });
    setEntry(saved);
    toast(`Progress set to ${ch.label}`);
  };

  // "Continue" resumes the saved chapter, "Start" opens the first readable
  // (non-external) one — external chapters can't be opened in the reader.
  const firstReadable = offset === 0
    ? feed?.chapters?.find((c) => !c.externalUrl)?.id
    : null;
  const startChapterId = entry?.lastChapterId || firstReadable;

  return (
    <>
      <section className="detail animate__animated animate__fadeIn">
        <div
          className="detail__backdrop"
          style={manga.cover ? { backgroundImage: `url('${manga.cover}')` } : undefined}
        />
        <div className="detail__inner">
          <div className="detail__cover">
            <img src={manga.cover} alt={manga.title} referrerPolicy="no-referrer" decoding="async" />
          </div>
          <div className="detail__info">
            <h1 className="detail__title">{manga.title}</h1>
            <p className="detail__byline">
              {[manga.author, manga.year, manga.status].filter(Boolean).join(' · ')}
            </p>
            <div className="detail__tags">
              {manga.tags.map((t) => <span key={t} className="tag">{t}</span>)}
            </div>
            <p className="detail__description">{truncate(manga.description, 480)}</p>
            <div className="detail__actions">
              {startChapterId ? (
                <Link className="btn btn--primary" to={`/reader/${startChapterId}`}>
                  {entry?.lastChapterId ? `Continue · ${entry.lastChapter || 'last chapter'}` : 'Start reading'}
                </Link>
              ) : (
                <span className="btn btn--primary is-pending">Start reading</span>
              )}
              <select
                className="select"
                aria-label="Library status"
                value={entry?.status || 'none'}
                onChange={(e) => onStatusChange(e.target.value)}
              >
                <option value="none">＋ Add to library</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section">
        <h2 className="section-header__title">Chapters</h2>
        <div className="chapter-list">
          {!feed ? (
            <SkeletonRows count={8} />
          ) : !feed.chapters.length ? (
            <EmptyState
              icon="📭"
              title="No chapters available"
              text="MangaDex has no EN/IT chapters it can serve for this title. Officially licensed series (e.g. One Piece, Naruto) are often only available through external readers."
            />
          ) : (
            feed.chapters.map((ch, i) => {
              const isCurrent = entry?.lastChapterId === ch.id;
              const inner = (
                <>
                  <span className="chapter-row__num">{ch.label}</span>
                  <span className="chapter-row__title">
                    {ch.title || (ch.volume ? `Volume ${ch.volume}` : '')}
                  </span>
                  <span className="chapter-row__meta">
                    {[ch.language?.toUpperCase(), ch.group].filter(Boolean).join(' · ')}
                  </span>
                </>
              );

              return (
                <div
                  key={ch.id}
                  className={`chapter-row ${isCurrent ? 'is-current' : ''} ${ch.externalUrl ? 'chapter-row--external' : ''}`}
                >
                  {ch.externalUrl ? (
                    // External chapters aren't hosted by MangaDex — link out.
                    <a
                      className="chapter-row__main"
                      href={ch.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {inner}
                      <span className="chapter-row__resume">External ↗</span>
                    </a>
                  ) : (
                    <Link className="chapter-row__main" to={`/reader/${ch.id}`}>
                      {inner}
                      {isCurrent && <span className="chapter-row__resume">Resume</span>}
                    </Link>
                  )}

                  <button
                    className="chapter-row__track"
                    type="button"
                    aria-label={isCurrent ? 'Current progress' : `Mark progress up to ${ch.label}`}
                    title="Mark as read up to here"
                    onClick={() => markReadUpTo(ch, i)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9.6 16.2 5.4 12l-1.4 1.4 5.6 5.6 12-12-1.4-1.4z" />
                    </svg>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {feed && (
          <div className="search-footer">
            <p className="search-count">{feed.total} chapters</p>
            <Pagination
              total={feed.total}
              limit={CHAPTERS_PER_PAGE}
              offset={offset}
              onPage={(p) => setOffset(p * CHAPTERS_PER_PAGE)}
            />
          </div>
        )}
      </section>
    </>
  );
}
