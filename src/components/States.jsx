/** Empty + error blocks and the standard section header. */

export function SectionHeader({ title, subtitle }) {
  return (
    <header className="section-header" data-reveal="">
      <h2 className="section-header__title">{title}</h2>
      {subtitle && <p className="section-header__subtitle">{subtitle}</p>}
    </header>
  );
}

export function EmptyState({ icon, title, text, children }) {
  return (
    <div className="empty-state animate__animated animate__fadeIn">
      <span className="empty-state__icon">{icon}</span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }) {
  return (
    <EmptyState icon="⚠️" title="Something went wrong" text={message}>
      {onRetry && (
        <button className="btn btn--primary" type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </EmptyState>
  );
}
