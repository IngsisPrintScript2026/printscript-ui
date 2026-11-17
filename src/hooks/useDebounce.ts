import { useEffect, useRef } from 'react';

export default function useDebounce(effect: () => void, dependencies: unknown[], delay: number) {
  const effectRef = useRef(effect);

  useEffect(() => {
    effectRef.current = effect;
  }, [effect]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      effectRef.current();
    }, delay);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, delay]);
}
