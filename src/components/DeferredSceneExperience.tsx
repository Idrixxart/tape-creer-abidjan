import { Component, lazy, Suspense, useEffect, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import type { SceneName } from '../types/scene';

const SceneExperience = lazy(() => import('./3d/SceneExperience'));

interface DeferredSceneExperienceProps {
  onSceneChange: (scene: SceneName) => void;
}

class SceneLoadErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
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

export default function DeferredSceneExperience({ onSceneChange }: DeferredSceneExperienceProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => setReady(true));
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, []);

  if (!ready) return null;

  return (
    <SceneLoadErrorBoundary>
      <Suspense fallback={null}>
        <SceneExperience onSceneChange={onSceneChange} />
      </Suspense>
    </SceneLoadErrorBoundary>
  );
}
