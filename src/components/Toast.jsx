import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toastIn } from '../ui/animations.js';

const ToastContext = createContext(() => {});

/** useToast() -> toast(message, type?, duration?) */
export const useToast = () => useContext(ToastContext);

let nextId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, type = 'info', duration = 3200) => {
    const id = ++nextId;
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-root" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} {...t} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ message, type }) {
  const ref = useRef(null);
  useEffect(() => toastIn(ref.current), []);
  return (
    <div ref={ref} className={`toast toast--${type}`} role="status">
      {message}
    </div>
  );
}
