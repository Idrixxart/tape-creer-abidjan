import { useState } from 'react';
import DeferredSceneExperience from './components/DeferredSceneExperience';
import Transitions3D from './scenes/Transitions3D';
import type { SceneName } from './types/scene';

export default function App() {
  const [activeScene, setActiveScene] = useState<SceneName>('maison');

  return (
    <>
      <DeferredSceneExperience onSceneChange={setActiveScene} />
      <Transitions3D activeScene={activeScene} />
    </>
  );
}
