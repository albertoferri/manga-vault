import { useLayoutEffect, useRef } from 'react';
import { staggerCards } from '../ui/animations.js';
import MangaCard from './MangaCard.jsx';
import { SkeletonCard } from './Skeletons.jsx';

/**
 * Responsive manga grid with skeleton loading and GSAP stagger entrance.
 * `entries` is an optional map mangaId -> library entry.
 */
export default function CardGrid({
  items = [],
  loading = false,
  skeletonCount = 12,
  entries = null,
  onRemove = null,
  row = false,
  quickTrack = false,
  statusMap = null, // id -> status, for quick-track badges
  onTracked = null,
  children = null, // rendered when not loading and items is empty
}) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    if (!loading && items.length) staggerCards(ref.current);
  }, [loading, items]);

  const className = row ? 'card-row' : 'card-grid';

  if (loading) {
    return (
      <div className={className} aria-busy="true">
        {Array.from({ length: skeletonCount }, (_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (!items.length) return children;

  return (
    <div className={className} ref={ref}>
      {items.map((manga) => (
        <MangaCard
          key={manga.id}
          manga={manga}
          entry={entries?.[manga.id] || manga.__entry || null}
          onRemove={onRemove ? () => onRemove(manga) : null}
          quickTrack={quickTrack}
          initialStatus={statusMap?.[manga.id] ?? null}
          onTracked={onTracked}
        />
      ))}
    </div>
  );
}
