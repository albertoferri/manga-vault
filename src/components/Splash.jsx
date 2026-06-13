import { useEffect, useRef } from 'react';
import { splashOut } from '../ui/animations.js';

/** Initial loading screen — Animate.css pulse, GSAP fade-out. */
export default function Splash({ onDone }) {
  const ref = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => splashOut(ref.current, onDone), 650);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="splash" ref={ref}>
      <div className="splash__inner animate__animated animate__pulse animate__infinite">
        <span className="splash__logo">📖</span>
        <span className="splash__name">
          Manga<em>Vault</em>
        </span>
      </div>
    </div>
  );
}
