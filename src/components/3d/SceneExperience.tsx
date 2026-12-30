import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import Art3D from '../../scenes/Art3D';
import Journal3D from '../../scenes/Journal3D';
import Projet3D from '../../scenes/Projet3D';
import useReducedMotion from '../../hooks/useReducedMotion';
import type { SceneName, SceneSlot } from '../../types/scene';

const slots: SceneSlot[] = [
  { id: 'maison-scene-slot', name: 'maison' },
  { id: 'art-scene-slot', name: 'art' },
  { id: 'project-scene-slot', name: 'projet' },
  { id: 'talent-scene-slot', name: 'art' },
  { id: 'news-scene-slot', name: 'journal' }
];

interface SceneExperienceProps {
  onSceneChange: (scene: SceneName) => void;
}

interface SceneErrorBoundaryProps {
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error('La scène 3D TAPÉ CRÉER est indisponible :', error);
  }

  render() {
    if (this.state.hasError) {
      return <div className="scene-webgl-fallback">La création continue, même sans WebGL.</div>;
    }

    return this.props.children;
  }
}

export default function SceneExperience({ onSceneChange }: SceneExperienceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [activeScene, setActiveScene] = useState<SceneName>('maison');
  const [isVisible, setIsVisible] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);
  const reducedMotion = useReducedMotion();
  const [hasSceneTargets] = useState(() =>
    slots.some(({ id }) => {
      const element = document.getElementById(id);
      return Boolean(element && !element.hasAttribute('data-media-background'));
    })
  );

  const updateScene = useCallback((scene: SceneName) => {
    setActiveScene(scene);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const targets = slots
      .map((slot) => ({ slot, element: document.getElementById(slot.id) }))
      .filter((target): target is { slot: SceneSlot; element: HTMLElement } =>
        Boolean(target.element && !target.element.hasAttribute('data-media-background'))
      );
    if (!targets.length) {
      console.error('Aucun emplacement de scène 3D n’a été trouvé.');
      return;
    }

    let frame = 0;
    let pageVisible = document.visibilityState === 'visible';
    const measure = () => {
      frame = 0;
      let candidate: { slot: SceneSlot; element: HTMLElement; ratio: number } | null = null;

      for (const target of targets) {
        const bounds = target.element.getBoundingClientRect();
        const visibleWidth = Math.max(0, Math.min(bounds.right, window.innerWidth) - Math.max(bounds.left, 0));
        const visibleHeight = Math.max(0, Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0));
        const area = Math.max(1, bounds.width * bounds.height);
        const ratio = (visibleWidth * visibleHeight) / area;
        if (ratio > (candidate?.ratio ?? 0)) candidate = { ...target, ratio };
      }

      if (!candidate || candidate.ratio < 0.06) {
        host.style.visibility = 'hidden';
        setIsVisible(false);
        return;
      }

      const bounds = candidate.element.getBoundingClientRect();
      host.style.left = `${bounds.left}px`;
      host.style.top = `${bounds.top}px`;
      host.style.width = `${bounds.width}px`;
      host.style.height = `${bounds.height}px`;
      host.style.visibility = 'visible';
      host.dataset.scene = candidate.slot.name;
      setIsVisible(pageVisible);
      updateScene(candidate.slot.name);
    };
    const scheduleMeasure = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    const updateVisibility = () => {
      pageVisible = document.visibilityState === 'visible';
      setIsVisible(pageVisible && host.style.visibility !== 'hidden');
    };

    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    document.addEventListener('visibilitychange', updateVisibility);
    scheduleMeasure();

    return () => {
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      document.removeEventListener('visibilitychange', updateVisibility);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [updateScene]);

  useEffect(() => onSceneChange(activeScene), [activeScene, onSceneChange]);

  useEffect(() => {
    document.querySelector('.scene-wrap')?.classList.toggle('scene-ready', webglAvailable);
  }, [webglAvailable]);

  const onCreated = useCallback(({ gl }: { gl: { capabilities: { isWebGL2: boolean } } }) => {
    setWebglAvailable(gl.capabilities.isWebGL2);
    if (!gl.capabilities.isWebGL2) {
      console.error('WebGL 2 n’est pas disponible dans ce navigateur.');
    }
  }, []);

  if (!hasSceneTargets) return null;

  return (
    <div
      ref={hostRef}
      id="scene-root"
      className="scene-root"
      aria-hidden="true"
      data-scene={activeScene}
    >
      <SceneErrorBoundary>
        <Canvas
          camera={{ position: [0, 0, 5.3], fov: 40 }}
          dpr={[1, Math.min(window.devicePixelRatio || 1, 1.5)]}
          frameloop={!isVisible ? 'never' : reducedMotion ? 'demand' : 'always'}
          gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
          fallback={<div className="scene-webgl-fallback">La création continue, même sans WebGL.</div>}
          onCreated={onCreated}
        >
          <Suspense fallback={null}>
            {activeScene === 'art' && <Art3D reducedMotion={reducedMotion} />}
            {activeScene === 'projet' && <Projet3D reducedMotion={reducedMotion} />}
            {activeScene === 'journal' && <Journal3D reducedMotion={reducedMotion} />}
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
