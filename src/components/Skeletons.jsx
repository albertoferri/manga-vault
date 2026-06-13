export function SkeletonCard() {
  return (
    <div className="manga-card manga-card--skeleton" aria-hidden="true">
      <div className="manga-card__cover skeleton" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--line skeleton--short" />
    </div>
  );
}

export function SkeletonRows({ count = 8 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="skeleton skeleton--row" aria-hidden="true" />
  ));
}
