import { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { pageEnter, sidebarLabels } from '../ui/animations.js';

const NAV_ITEMS = [
  {
    to: '/', label: 'Library', end: true,
    icon: <path d="M4 3h4v18H4zM10 3h4v18h-4zM17.2 4.1l3.9 1-4.4 16.5-3.9-1z" />,
  },
  {
    to: '/search', label: 'Search',
    icon: <path d="M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" />,
  },
  {
    to: '/explore', label: 'Discover',
    icon: <path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />,
  },
  {
    to: '/progress', label: 'Progress',
    icon: <path d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8zm1 4v5.6l4.5 2.6-1 1.7L11 13V6z" />,
  },
  {
    to: '/settings', label: 'Settings',
    icon: <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9.4 4a7.5 7.5 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L16.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" />,
  },
];

function NavItems() {
  return NAV_ITEMS.map(({ to, label, icon, end }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
      <span>{label}</span>
    </NavLink>
  ));
}

export default function Layout() {
  const location = useLocation();
  const mainRef = useRef(null);
  const sidebarRef = useRef(null);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('mv:sidebar-collapsed') === '1'
  );

  // GSAP page transition (fade + slide) on every route change.
  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    pageEnter(mainRef.current);
  }, [location.pathname]);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('mv:sidebar-collapsed', next ? '1' : '0');
    sidebarLabels(sidebarRef.current, next);
  };

  return (
    <>
      <div className="app-shell">
        <aside
          ref={sidebarRef}
          className={`sidebar animate__animated animate__fadeInLeft ${collapsed ? 'is-collapsed' : ''}`}
        >
          <NavLink to="/" className="sidebar__brand" aria-label="MangaVault home">
            <span className="sidebar__logo">📖</span>
            <span className="sidebar__name">
              Manga<em>Vault</em>
            </span>
          </NavLink>

          <nav className="sidebar__nav" aria-label="Main navigation">
            <NavItems />
          </nav>

          <button
            className="sidebar__toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.4 6.4 14 5l-7 7 7 7 1.4-1.4L9.8 12z" />
            </svg>
          </button>
        </aside>

        <main className="main" ref={mainRef} tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavItems />
      </nav>
    </>
  );
}
