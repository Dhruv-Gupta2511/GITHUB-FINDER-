import React, { useEffect, useRef } from 'react';

// Subtle cursor-following ambient light (disabled on touch devices & reduced motion)
export default function CursorGlow({ enabled }) {
  const glowRef = useRef(null);

  useEffect(() => {
    if (!enabled || !glowRef.current) return;

    const el = glowRef.current;
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
    const current = { x: target.x, y: target.y };
    let visible = false;
    let rafId = null;

    const tick = () => {
      current.x += (target.x - current.x) * 0.085;
      current.y += (target.y - current.y) * 0.085;
      el.style.transform = `translate3d(${current.x - 260}px, ${current.y - 260}px, 0)`;
      if (visible) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const handleMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        visible = true;
        el.style.opacity = '1';
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleLeave = () => {
      visible = false;
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;
  return <div ref={glowRef} className="cursor-glow" aria-hidden="true" />;
}
