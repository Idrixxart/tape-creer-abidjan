import { Float, Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Group } from 'three';
import useScenePointer from '../hooks/useScenePointer';

interface Art3DProps {
  reducedMotion: boolean;
}

export default function Art3D({ reducedMotion }: Art3DProps) {
  const gallery = useRef<Group>(null);
  const pointer = useScenePointer();

  useFrame(({ camera }, delta) => {
    if (reducedMotion || !gallery.current) return;
    const speed = 1 - Math.exp(-delta * 3);
    gallery.current.rotation.y += delta * 0.08;
    gallery.current.rotation.x += (pointer.current.y * 0.12 - gallery.current.rotation.x) * speed;
    camera.position.x += (pointer.current.x * 0.2 - camera.position.x) * speed;
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[-3, 4, 5]} intensity={2.8} color="#F4EBDD" />
      <pointLight position={[2, -2, 2]} intensity={12} color="#D9362B" distance={8} />
      <group ref={gallery}>
        <Float
          speed={reducedMotion ? 0 : 0.8}
          rotationIntensity={reducedMotion ? 0 : 0.13}
          floatIntensity={reducedMotion ? 0 : 0.18}
        >
          <mesh position={[-0.88, 0, 0]} rotation={[0, -0.12, 0]}>
            <boxGeometry args={[1.05, 1.3, 0.09]} />
            <meshStandardMaterial color="#E9D8BD" roughness={0.7} />
          </mesh>
          <mesh position={[-0.88, 0.08, 0.07]}>
            <torusGeometry args={[0.34, 0.07, 8, 48]} />
            <meshStandardMaterial color="#A82020" roughness={0.28} metalness={0.25} />
          </mesh>
          <mesh position={[-0.88, -0.44, 0.08]} rotation={[0, 0, -0.3]}>
            <boxGeometry args={[0.42, 0.045, 0.05]} />
            <meshStandardMaterial color="#171411" />
          </mesh>
        </Float>
        <Float
          speed={reducedMotion ? 0 : 1.05}
          rotationIntensity={reducedMotion ? 0 : 0.2}
          floatIntensity={reducedMotion ? 0 : 0.3}
        >
          <mesh position={[0.58, 0.1, 0.05]}>
            <icosahedronGeometry args={[0.66, 2]} />
            <meshStandardMaterial color="#D9362B" roughness={0.3} metalness={0.15} flatShading />
          </mesh>
          <mesh position={[1.44, -0.42, -0.2]} rotation={[0.4, 0.2, -0.4]}>
            <torusKnotGeometry args={[0.3, 0.07, 64, 8, 2, 3]} />
            <meshStandardMaterial color="#E9D8BD" roughness={0.27} metalness={0.4} />
          </mesh>
        </Float>
        <mesh position={[0.02, -0.86, -0.4]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[3, 0.018, 0.018]} />
          <meshStandardMaterial color="#E9D8BD" />
        </mesh>
      </group>
      <Sparkles
        count={window.innerWidth < 620 ? 14 : 27}
        size={2}
        scale={[4.2, 2.8, 2]}
        speed={reducedMotion ? 0 : 0.15}
        color="#E9D8BD"
      />
    </>
  );
}
