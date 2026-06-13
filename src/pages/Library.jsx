import { useEffect, useState } from 'react';
import { getAllEntries, deleteEntry } from '../store/localStore.js';
import { getMangaByIds } from '../api/mangadex.js';
import { useToast } from '../components/Toast.jsx';
import CardGrid from '../components/CardGrid.jsx';
import { SectionHeader, EmptyState } from '../components/States.jsx';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'reading', label: 'Reading' },
  { key: 'completed', label: 'Completed' },
  { key: 'planned', label: 'Planned' },
];

export default function Library() {
  const toast = useToast();
  const [entries, setEntries] = useState(null);
  const [filter, setFilter] = useState('all');
  const [covers, setCovers] = useState({}); // id -> { cover, coverFull } from API

  useEffect(() => {
    let alive = true;
    getAllEntries().then((list) => {
      if (!alive) return;
      const sorted = list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setEntries(sorted);

      getMangaByIds(sorted.map((e) => e.mangaId))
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

  const visible = (entries || []).filter((e) => filter === 'all' || e.status === filter);

  const items = visible.map((e) => ({
    id: e.mangaId,
    title: e.title,
    cover: covers[e.mangaId]?.cover || e.cover,
    coverSmall: covers[e.mangaId]?.cover || e.cover,
    coverFull: covers[e.mangaId]?.coverFull,
    __entry: e,
  }));

  // Quick-track changes (status switch or removal) come back through here.
  const onTracked = (id, status) => {
    setEntries((list) => {
      if (!status) return list.filter((e) => e.mangaId !== id);
      return list.map((e) => (e.mangaId === id ? { ...e, status } : e));
    });
  };

  const onRemove = async (manga) => {
    await deleteEntry(manga.id);
    setEntries((list) => list.filter((e) => e.mangaId !== manga.id));
    toast(`Removed “${manga.title}”`);
  };

  return (
    <section className="page-section">
      <SectionHeader title="Library" subtitle="Everything you saved, stored on this device" />

      <div className="tabs animate__animated animate__fadeIn">
        {FILTERS.map((f) => {
          const count = f.key === 'all'
            ? entries?.length || 0
            : entries?.filter((e) => e.status === f.key).length || 0;
          return (
            <button
              key={f.key}
              className={`tab ${filter === f.key ? 'is-active' : ''}`}
              type="button"
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className="tab__count">{count}</span>
            </button>
          );
        })}
      </div>

      <CardGrid
        items={items}
        loading={entries === null}
        skeletonCount={6}
        onRemove={onRemove}
        quickTrack
        onTracked={onTracked}
      >
        <EmptyState
          icon="📚"
          title="Nothing here yet"
          text="Add manga to your library from any detail page."
        />
      </CardGrid>
    </section>
  );
}
