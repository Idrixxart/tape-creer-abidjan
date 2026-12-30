export type SceneName = 'maison' | 'art' | 'projet' | 'journal';

export interface SceneSlot {
  id: string;
  name: SceneName;
}
