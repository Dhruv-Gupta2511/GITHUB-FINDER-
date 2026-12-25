import { useEffect, useState } from 'react';

// True only on devices with a fine mouse pointer and no reduced-motion preference
export function useMotionPreference() {
  const [canAnimate, setCanAnimate] = useState(false);

  useEffect(() => {
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    const update = () => {
      setCanAnimate(!reducedQuery.matches && pointerQuery.matches);
    };
    update();

    reducedQuery.addEventListener('change', update);
    pointerQuery.addEventListener('change', update);
    return () => {
      reducedQuery.removeEventListener('change', update);
      pointerQuery.removeEventListener('change', update);
    };
  }, []);

  return canAnimate;
}
