/**
 * Numbered pagination. Calls onPage(pageIndex) (0-based).
 */
export default function Pagination({ total, limit, offset, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.floor(offset / limit);
  if (pages <= 1) return null;

  const windowSize = 5;
  let start = Math.max(0, current - Math.floor(windowSize / 2));
  const end = Math.min(pages, start + windowSize);
  start = Math.max(0, end - windowSize);

  const numbers = [];
  for (let p = start; p < end; p++) numbers.push(p);

  const btn = (label, page, { active = false, disabled = false, aria, arrow = false } = {}) => (
    <button
      key={`${label}-${page}`}
      className={`pagination__btn ${active ? 'is-active' : ''} ${arrow ? 'pagination__btn--arrow' : ''}`}
      type="button"
      disabled={disabled}
      aria-label={aria || `Page ${page + 1}`}
      onClick={() => onPage(page)}
    >
      {label}
    </button>
  );

  return (
    <nav className="pagination" aria-label="Pagination">
      {btn('←', current - 1, { disabled: current === 0, aria: 'Previous page', arrow: true })}
      {start > 0 && btn('1', 0)}
      {start > 1 && <span className="pagination__gap">…</span>}
      {numbers.map((p) => btn(String(p + 1), p, { active: p === current }))}
      {end < pages - 1 && <span className="pagination__gap">…</span>}
      {end < pages && btn(String(pages), pages - 1)}
      {btn('→', current + 1, { disabled: current >= pages - 1, aria: 'Next page', arrow: true })}
    </nav>
  );
}
