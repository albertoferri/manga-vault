/**
 * /utils/helpers.js
 * Pure data/browser utilities shared across the app.
 */

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/** Debounce: run fn after `ms` of inactivity. */
export function debounce(fn, ms = 350) {
  let timer;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

/** Throttle: run fn at most once every `ms` (with trailing call). */
export function throttle(fn, ms = 250) {
  let last = 0;
  let trailing;
  return function throttled(...args) {
    const now = Date.now();
    clearTimeout(trailing);
    if (now - last >= ms) {
      last = now;
      fn.apply(this, args);
    } else {
      trailing = setTimeout(() => {
        last = Date.now();
        fn.apply(this, args);
      }, ms - (now - last));
    }
  };
}

/** Truncate text to `max` chars on a word boundary. */
export function truncate(str = '', max = 220) {
  if (str.length <= max) return str;
  const cut = str.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

export function formatDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

/** Trigger a client-side download of an object as a .json file. */
export function downloadJSON(obj, filename = 'export.json') {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Read a File (from an <input type="file">) as text. */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
