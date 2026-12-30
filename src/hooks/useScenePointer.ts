import { useEffect, useRef } from 'react';
import { Vector2 } from 'three';

export default function useScenePointer() {
  const pointer = useRef(new Vector2());

  useEffect(() => {
    const updatePointer = (event: PointerEvent) => {
      const bounds = document.querySelector('#scene-root')?.getBoundingClientRect();
      if (!bounds || !bounds.width || !bounds.height) return;

      pointer.current.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      );
    };
    const resetPointer = () => pointer.current.set(0, 0);

    window.addEventListener('pointermove', updatePointer, { passive: true });
    window.addEventListener('blur', resetPointer);
    return () => {
      window.removeEventListener('pointermove', updatePointer);
      window.removeEventListener('blur', resetPointer);
    };
  }, []);

  return pointer;
}
