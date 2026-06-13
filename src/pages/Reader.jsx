import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getChapter, getChapterPages, getAllChapters, getManga } from '../api/mangadex.js';
import { getEntry, saveEntry, getPrefs, setPrefs } from '../store/localStore.js';
import { clamp, throttle } from '../utils/helpers.js';
import { useBodyClass } from '../utils/hooks.js';
import { readerOpen, readerPageSwap } from '../ui/animations.js';
import { useToast } from '../components/Toast.jsx';
import { ErrorBlock } from '../components/States.jsx';

const ICONS = {
  back: 'M15.4 6.4 14 5l-7 7 7 7 1.4-1.4L9.8 12z',
  fullscreen: 'M5 5h6v2H7v4H5zm14 0v6h-2V7h-4V5zM5 19v-6h2v4h4v2zm14 0h-6v-2h4v-4h2z',
  mode: 'M4 5h7v14H4zM13 5h7v14h-7zm2 2v10h3V7z',
};

function IconButton({ label, icon, onClick }) {
  return (
    <button className="icon-btn" type="button" aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
    </button>
  );
}

export default function Reader() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  useBodyClass('reader-active');

  const [chapter, setChapter] = useState(null);
  const [pages, setPages] = useState([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState(() => getPrefs().readerMode);
  const [siblings, setSiblings] = useState({ prev: null, next: null });
  const [position, setPosition] = useState(null); // { index, total } within the manga
  const [cover, setCover] = useState(''); // real cover, fetched separately
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  const readerRef = useRef(null);
  const stageRef = useRef(null);
  const pageImgRef = useRef(null);
  const resumeIndexRef = useRef(0); // page to scroll to after loading
  const swipeDirRef = useRef(0);    // direction of the last page turn (for GSAP)
  const preloadedRef = useRef(new Set());

  /* ---------------- Load chapter + pages ---------------- */

  useEffect(() => {
    let alive = true;
    setChapter(null);
    setPages([]);
    setIndex(0);
    setError(null);
    setSiblings({ prev: null, next: null });
    setPosition(null);
    setCover('');
    preloadedRef.current = new Set();
    resumeIndexRef.current = 0;

    (async () => {
      try {
        const ch = await getChapter(chapterId);
        if (!alive) return;
        if (ch.externalUrl) {
          setError('This chapter is hosted externally and cannot be read here.');
          return;
        }
        const urls = await getChapterPages(chapterId, getPrefs().imageQuality);
        if (!alive) return;

        // Resume the saved page when re-opening the same chapter.
        const entry = ch.mangaId ? await getEntry(ch.mangaId) : null;
        if (!alive) return;
        const resume =
          entry?.lastChapterId === chapterId && entry.lastPage > 1
            ? clamp(entry.lastPage - 1, 0, urls.length - 1)
            : 0;

        resumeIndexRef.current = resume;
        setChapter(ch);
        setPages(urls);
        setIndex(resume);
      } catch (err) {
        if (alive) setError(err.message);
      }
    })();

    return () => { alive = false; };
  }, [chapterId, retry]);

  useLayoutEffect(() => {
    if (chapter) readerOpen(readerRef.current);
  }, [chapter]);

  /* ---------------- Sibling chapters + position (async) ---------------- */

  useEffect(() => {
    if (!chapter?.mangaId) return;
    let alive = true;

    // The chapter's embedded manga has no cover_art — fetch it (cached) so
    // saved progress entries get a real cover for Library/Progress.
    getManga(chapter.mangaId)
      .then((m) => alive && setCover(m.coverSmall || m.coverFull || ''))
      .catch(() => { /* progress still saves, just without a cover */ });

    getAllChapters(chapter.mangaId)
      .then((all) => {
        if (!alive) return;
        // Deduplicate by chapter number, preferring the chapter being read.
        const seen = new Map();
        for (const ch of all) {
          const key = ch.chapter ?? `id:${ch.id}`;
          if (!seen.has(key) || ch.id === chapterId) seen.set(key, ch);
        }
        const ordered = [...seen.values()];
        const idx = ordered.findIndex((c) => c.id === chapterId);
        if (idx === -1) return;
        setPosition({ index: idx, total: ordered.length });
        setSiblings({ prev: ordered[idx - 1] || null, next: ordered[idx + 1] || null });
      })
      .catch(() => { /* navigation buttons simply stay disabled */ });
    return () => { alive = false; };
  }, [chapter, chapterId]);

  /* ---------------- Persist progress (throttled) ---------------- */

  const persist = useRef(throttle((payload) => saveEntry(payload), 900)).current;

  useEffect(() => {
    if (!chapter?.mangaId || !pages.length) return;
    const chapterPct = position
      ? ((position.index + (index + 1) / pages.length) / position.total) * 100
      : 0;
    persist({
      mangaId: chapter.mangaId,
      title: chapter.manga?.title || 'Unknown',
      // omit cover until it's fetched so we never overwrite a saved one with ''
      ...(cover ? { cover } : {}),
      lastChapterId: chapter.id,
      lastChapter: chapter.label,
      lastPage: index + 1,
      progress: clamp(Math.round(chapterPct), 0, 100),
    });
  }, [index, chapter, pages, position, cover, persist]);

  /* ---------------- Preload neighbouring pages ---------------- */

  useEffect(() => {
    for (const i of [index + 1, index + 2, index - 1]) {
      if (i < 0 || i >= pages.length || preloadedRef.current.has(i)) continue;
      preloadedRef.current.add(i);
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = pages[i];
    }
  }, [index, pages]);

  /* ---------------- Navigation ---------------- */

  const openChapter = useCallback((id) => navigate(`/reader/${id}`), [navigate]);

  const turnPage = useCallback((delta) => {
    setIndex((current) => {
      const target = current + delta;
      if (target < 0) {
        if (siblings.prev) openChapter(siblings.prev.id);
        return current;
      }
      if (target >= pages.length) {
        if (siblings.next) openChapter(siblings.next.id);
        else toast('You reached the latest available chapter ✨');
        return current;
      }
      swipeDirRef.current = delta;
      return target;
    });
  }, [pages.length, siblings, openChapter, toast]);

  const toggleMode = useCallback(() => {
    setMode((m) => {
      const next = m === 'scroll' ? 'page' : 'scroll';
      setPrefs({ readerMode: next });
      toast(next === 'scroll' ? 'Scroll mode' : 'Page mode');
      return next;
    });
  }, [toast]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else readerRef.current?.requestFullscreen?.().catch(() => toast('Fullscreen not available', 'error'));
  }, [toast]);

  const goBack = useCallback(() => {
    navigate(chapter?.mangaId ? `/manga/${chapter.mangaId}` : '/');
  }, [navigate, chapter]);

  /* ---------------- Keyboard shortcuts ---------------- */

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'd') turnPage(1);
      else if (e.key === 'ArrowLeft' || e.key === 'a') turnPage(-1);
      else if (e.key === 'f') toggleFullscreen();
      else if (e.key === 'm') toggleMode();
      else if (e.key === 'Escape' && !document.fullscreenElement) goBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turnPage, toggleFullscreen, toggleMode, goBack]);

  /* ---------------- Scroll mode: track current page ---------------- */

  useEffect(() => {
    if (mode !== 'scroll' || !pages.length || !stageRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (!visible.length) return;
        const top = visible.sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        setIndex(Number(top.target.dataset.page));
      },
      { root: stageRef.current, threshold: [0.25, 0.6] }
    );

    stageRef.current.querySelectorAll('.reader__frame').forEach((f) => observer.observe(f));

    // Jump to the resumed page once.
    if (resumeIndexRef.current > 0) {
      const target = stageRef.current.querySelector(`[data-page="${resumeIndexRef.current}"]`);
      requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
      resumeIndexRef.current = 0;
    }

    return () => observer.disconnect();
  }, [mode, pages]);

  /* ---------------- Page mode: GSAP swap on page turn ---------------- */

  useLayoutEffect(() => {
    if (mode === 'page' && swipeDirRef.current !== 0) {
      readerPageSwap(pageImgRef.current, swipeDirRef.current);
      swipeDirRef.current = 0;
    }
  }, [index, mode]);

  /* ---------------- Render ---------------- */

  const title = chapter
    ? `${chapter.manga?.title || ''} — ${chapter.label}`
    : 'Loading…';

  return (
    <div className="reader" ref={readerRef}>
      <div className="reader__topbar glass">
        <IconButton label="Back to manga" icon="back" onClick={goBack} />
        <span className="reader__title">{title}</span>
        <div className="reader__topbar-actions">
          <span className="reader__indicator">
            {pages.length ? `${index + 1} / ${pages.length}` : '— / —'}
          </span>
          <IconButton label="Toggle reading mode (m)" icon="mode" onClick={toggleMode} />
          <IconButton label="Fullscreen (f)" icon="fullscreen" onClick={toggleFullscreen} />
        </div>
      </div>

      <div className={`reader__stage reader__stage--${mode}`} ref={stageRef}>
        {error ? (
          <ErrorBlock message={error} onRetry={() => setRetry((n) => n + 1)} />
        ) : !pages.length ? (
          <div className="reader__end"><p>Loading pages…</p></div>
        ) : mode === 'scroll' ? (
          <>
            {pages.map((url, i) => (
              <div className="reader__frame" data-page={i} key={url}>
                <img
                  src={url}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  alt={`Page ${i + 1}`}
                />
              </div>
            ))}
            <div className="reader__end">
              <p>End of chapter</p>
              <div className="reader__end-actions">
                {siblings.next && (
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={() => openChapter(siblings.next.id)}
                  >
                    Next: {siblings.next.label}
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <img
              ref={pageImgRef}
              className="reader__page-img"
              src={pages[index]}
              decoding="async"
              referrerPolicy="no-referrer"
              alt={`Page ${index + 1}`}
            />
            <button className="reader__zone reader__zone--prev" type="button" aria-label="Previous page" onClick={() => turnPage(-1)} />
            <button className="reader__zone reader__zone--next" type="button" aria-label="Next page" onClick={() => turnPage(1)} />
          </>
        )}
      </div>

      <div className="reader__bottombar glass">
        <button
          className="btn btn--ghost"
          type="button"
          disabled={!siblings.prev}
          onClick={() => siblings.prev && openChapter(siblings.prev.id)}
        >
          ← Prev chapter
        </button>
        <button
          className="btn btn--primary"
          type="button"
          disabled={!siblings.next}
          onClick={() => siblings.next && openChapter(siblings.next.id)}
        >
          Next chapter →
        </button>
      </div>
    </div>
  );
}
