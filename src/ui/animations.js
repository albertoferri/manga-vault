/**
 * /ui/animations.js
 * All GSAP motion logic, centralized so timing/easing stay consistent.
 * Functions operate on plain DOM elements — pass refs (`ref.current`).
 *
 * Rules:
 *  - short, eased, non-blocking animations
 *  - reduced-motion users get instant transitions
 *  - no infinite loops outside the splash screen
 */

import gsap from 'gsap';

export const reduceMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const EASE_OUT = 'power3.out';
const EASE_IN = 'power2.in';

/* ----------------------- Page transitions ----------------------- */

/** Fade + slide the page container in (run on route change). */
export function pageEnter(elm) {
  if (reduceMotion || !elm) return;
  gsap.fromTo(
    elm,
    { opacity: 0, y: 22 },
    { opacity: 1, y: 0, duration: 0.4, ease: EASE_OUT, clearProps: 'all' }
  );
}

/* ----------------------- Cards ----------------------- */

/** Staggered entrance for a grid/row of cards. */
export function staggerCards(container, selector = '.manga-card') {
  if (reduceMotion || !container) return;
  const cards = container.querySelectorAll(selector);
  if (!cards.length) return;
  gsap.fromTo(
    cards,
    { opacity: 0, y: 26, scale: 0.97 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.45,
      ease: EASE_OUT,
      stagger: { each: 0.05, grid: 'auto', from: 'start' },
      clearProps: 'transform,opacity',
    }
  );
}

/** Hover micro-interaction (scale + soft glow). Use on mouse enter/leave. */
export function cardHover(card, hovering) {
  if (reduceMotion || !card) return;
  gsap.to(card, {
    scale: hovering ? 1.035 : 1,
    y: hovering ? -4 : 0,
    duration: hovering ? 0.3 : 0.35,
    ease: EASE_OUT,
  });
  card.classList.toggle('is-glowing', hovering);
}

/* ----------------------- Scroll reveal ----------------------- */

let revealObserver = null;
function getRevealObserver() {
  if (revealObserver) return revealObserver;
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealObserver.unobserve(entry.target);
        if (reduceMotion) {
          entry.target.style.opacity = 1;
          continue;
        }
        gsap.fromTo(
          entry.target,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.5, ease: EASE_OUT, clearProps: 'all' }
        );
      }
    },
    { rootMargin: '0px 0px -40px 0px', threshold: 0.05 }
  );
  return revealObserver;
}

/** Light scroll-reveal for elements marked with [data-reveal] inside root. */
export function initScrollReveal(root) {
  if (!root) return;
  const observer = getRevealObserver();
  root.querySelectorAll('[data-reveal]').forEach((node) => {
    node.style.opacity = 0;
    observer.observe(node);
  });
}

/* ----------------------- Reader ----------------------- */

/** Zoom + fade entrance when opening the reader. */
export function readerOpen(readerEl) {
  if (reduceMotion || !readerEl) return;
  gsap.fromTo(
    readerEl,
    { opacity: 0, scale: 0.94 },
    { opacity: 1, scale: 1, duration: 0.45, ease: EASE_OUT, clearProps: 'all' }
  );
}

/** Quick slide-fade when turning pages in "page" mode. */
export function readerPageSwap(imgEl, direction = 1) {
  if (reduceMotion || !imgEl) return;
  gsap.fromTo(
    imgEl,
    { opacity: 0, x: 24 * direction },
    { opacity: 1, x: 0, duration: 0.28, ease: EASE_OUT, clearProps: 'all' }
  );
}

/* ----------------------- Sidebar ----------------------- */

/** Smooth label fade when collapsing/expanding (CSS animates the width). */
export function sidebarLabels(sidebar, collapsed) {
  if (reduceMotion || !sidebar) return;
  const labels = sidebar.querySelectorAll('.nav-link span, .sidebar__name');
  if (collapsed) {
    gsap.to(labels, { opacity: 0, x: -8, duration: 0.18, ease: EASE_IN });
  } else {
    gsap.fromTo(
      labels,
      { opacity: 0, x: -8 },
      { opacity: 1, x: 0, duration: 0.3, delay: 0.08, ease: EASE_OUT, clearProps: 'all' }
    );
  }
}

/* ----------------------- Misc ----------------------- */

/** Fade-out used by the splash screen. Calls onComplete when gone. */
export function splashOut(elm, onComplete) {
  if (reduceMotion || !elm) return onComplete();
  gsap.to(elm, {
    opacity: 0,
    scale: 1.04,
    duration: 0.45,
    ease: EASE_IN,
    onComplete,
  });
}

/** Toast entrance. */
export function toastIn(node) {
  if (reduceMotion || !node) return;
  gsap.fromTo(node, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: EASE_OUT });
}
