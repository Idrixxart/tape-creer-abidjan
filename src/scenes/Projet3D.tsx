import { Float, Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Group } from 'three';
import useScenePointer from '../hooks/useScenePointer';

interface Projet3DProps {
  reducedMotion: boolean;
}

export default function Projet3D({ reducedMotion }: Projet3DProps) {
  const project = useRef<Group>(null);
  const pointer = useScenePointer();

  useFrame(({ camera }, delta) => {
    if (reducedMotion || !project.current) return;
    const speed = 1 - Math.exp(-delta * 3);
    project.current.rotation.y += delta * 0.09;
    project.current.rotation.x += (pointer.current.y * 0.08 - project.current.rotation.x) * speed;
    camera.position.x += (pointer.current.x * 0.2 - camera.position.x) * speed;
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[3, 5, 4]} intensity={2.7} color="#F4EBDD" />
      <pointLight position={[-2, 1, 2]} intensity={14} color="#A82020" distance={8} />
      <group ref={project}>
        <Float
          speed={reducedMotion ? 0 : 0.8}
          rotationIntensity={reducedMotion ? 0 : 0.1}
          floatIntensity={reducedMotion ? 0 : 0.2}
        >
          <mesh position={[-0.92, 0.05, -0.18]} rotation={[0, 0.18, 0.04]}>
            <boxGeometry args={[0.82, 1.23, 0.1]} />
            <meshStandardMaterial color="#E9D8BD" roughness={0.68} />
          </mesh>
          <mesh position={[-0.92, 0.05, -0.1]} rotation={[0, 0.18, 0.04]}>
            <torusGeometry args={[0.31, 0.065, 8, 48]} />
            <meshStandardMaterial color="#A82020" roughness={0.26} metalness={0.3} />
          </mesh>
        </Float>
        <Float
          speed={reducedMotion ? 0 : 1.1}
          rotationIntensity={reducedMotion ? 0 : 0.16}
          floatIntensity={reducedMotion ? 0 : 0.27}
        >
          <mesh position={[0.18, -0.02, 0.1]} rotation={[0.4, 0.3, -0.4]}>
            <torusKnotGeometry args={[0.54, 0.13, 88, 9, 2, 3]} />
            <meshStandardMaterial color="#D9362B" roughness={0.28} metalness={0.25} />
          </mesh>
          <mesh position={[1.22, 0.38, -0.28]} rotation={[0.6, 0.1, 0.6]}>
            <octahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial color="#E9D8BD" roughness={0.3} metalness={0.32} />
          </mesh>
        </Float>
        <mesh position={[0.2, -0.9, -0.35]} rotation={[0, 0, 0.16]}>
          <boxGeometry args={[3.4, 0.025, 0.025]} />
          <meshStandardMaterial color="#D9362B" />
        </mesh>
      </group>
      <Sparkles
        count={window.innerWidth < 620 ? 14 : 26}
        size={2}
        scale={[4, 2.8, 2]}
        speed={reducedMotion ? 0 : 0.16}
        color="#F4EBDD"
      />
    </>
  );
}
