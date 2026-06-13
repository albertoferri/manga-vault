/**
 * /utils/hooks.js
 * Shared React hooks.
 */

import { useEffect, useState } from 'react';

/** Returns `value` only after it has been stable for `ms`. */
export function useDebouncedValue(value, ms = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Toggle a class on <body> while the component is mounted. */
export function useBodyClass(className) {
  useEffect(() => {
    document.body.classList.add(className);
    return () => document.body.classList.remove(className);
  }, [className]);
}
