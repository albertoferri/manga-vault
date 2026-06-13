import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cardHover } from '../ui/animations.js';
import { clamp } from '../utils/helpers.js';
import { saveEntry, deleteEntry, STATUSES } from '../store/localStore.js';
import { useToast } from './Toast.jsx';
import StatusBadge from './StatusBadge.jsx';

const STATUS_LABELS = { reading: 'Reading', completed: 'Completed', planned: 'Planned' };

/**
 * Grid card for a manga.
 *  - `entry`        optional library entry (drives badge + progress strip)
 *  - `onRemove`     shows a remove button (Library page)
 *  - `quickTrack`   shows a bookmark control to set status inline
 *  - `initialStatus` current status when no full `entry` is available
 *  - `onTracked`    callback(mangaId, status|null) after a quick change
 */
export default function MangaCard({
  manga,
  entry = null,
  onRemove = null,
  quickTrack = false,
  initialStatus = null,
  onTracked = null,
}) {
  const ref = useRef(null);
  const toast = useToast();
  const [status, setStatus] = useState(entry?.status ?? initialStatus);
  const [menuOpen, setMenuOpen] = useState(false);

  // Keep in sync if the parent re-feeds a different entry/status.
  useEffect(() => {
    setStatus(entry?.status ?? initialStatus);
  }, [entry?.status, initialStatus]);

  const progress = entry ? clamp(Math.round(entry.progress || 0), 0, 100) : null;

  const setTrack = async (next, e) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuOpen(false);
    if (next === status) return;

    if (next === null) {
      await deleteEntry(manga.id);
      setStatus(null);
      toast(`Removed “${manga.title}”`);
    } else {
      await saveEntry({
        mangaId: manga.id,
        title: manga.title,
        cover: manga.coverSmall || manga.cover || '',
        status: next,
      });
      setStatus(next);
      toast(`Marked as ${next}`);
    }
    onTracked?.(manga.id, next);
  };

  const toggleMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuOpen((o) => !o);
  };

  return (
    <Link
      ref={ref}
      className="manga-card"
      to={`/manga/${manga.id}`}
      aria-label={manga.title}
      onMouseEnter={() => cardHover(ref.current, true)}
      onMouseLeave={() => cardHover(ref.current, false)}
    >
      <div className="manga-card__cover">
        <img
          src={manga.coverSmall || manga.cover}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            // thumbnail can 404 — fall back to the original file, then give up
            const img = e.currentTarget;
            if (manga.coverFull && img.src !== manga.coverFull) img.src = manga.coverFull;
            else img.closest('.manga-card__cover').classList.add('is-broken');
          }}
        />

        {status && <StatusBadge status={status} />}

        {progress > 0 && (
          <div className="manga-card__progress">
            <span style={{ width: `${progress}%` }} />
          </div>
        )}

        {quickTrack && (
          <QuickTrack
            status={status}
            open={menuOpen}
            onToggle={toggleMenu}
            onClose={() => setMenuOpen(false)}
            onSelect={setTrack}
          />
        )}

        {onRemove && (
          <button
            className="manga-card__remove icon-btn"
            type="button"
            aria-label={`Remove ${manga.title} from library`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRemove();
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z" />
            </svg>
          </button>
        )}
      </div>

      <h3 className="manga-card__title" title={manga.title}>{manga.title}</h3>
      <span className="manga-card__meta">
        {entry?.lastChapter ? `Last read · ${entry.lastChapter}` : (manga.author || manga.year || '')}
      </span>
    </Link>
  );
}

/** Bookmark button + popover menu to set status inline, without navigating. */
function QuickTrack({ status, open, onToggle, onClose, onSelect }) {
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) onClose();
    };
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, [open, onClose]);

  return (
    <div className={`quick-track ${status ? 'is-tracked' : ''}`} ref={wrapRef}>
      <button
        className="quick-track__btn"
        type="button"
        aria-label={status ? `Tracked as ${status}` : 'Add to library'}
        aria-expanded={open}
        onClick={onToggle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {status ? (
            <path d="M6 2h12a1 1 0 0 1 1 1v18l-7-4-7 4V3a1 1 0 0 1 1-1z" />
          ) : (
            <path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />
          )}
        </svg>
      </button>

      {open && (
        <div className="quick-track__menu" role="menu">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={s === status}
              className={`quick-track__item ${s === status ? 'is-active' : ''}`}
              onClick={(e) => onSelect(s, e)}
            >
              <span className={`dot dot--${s}`} />
              {STATUS_LABELS[s]}
            </button>
          ))}
          {status && (
            <button
              type="button"
              role="menuitem"
              className="quick-track__item quick-track__item--remove"
              onClick={(e) => onSelect(null, e)}
            >
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
}
