import { Float, MeshDistortMaterial, Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Mesh } from 'three';
import useScenePointer from '../hooks/useScenePointer';

interface Maison3DProps {
  reducedMotion: boolean;
}

export default function Maison3D({ reducedMotion }: Maison3DProps) {
  const sculpture = useRef<Mesh>(null);
  const composition = useRef<Mesh>(null);
  const pointer = useScenePointer();
  const scaleTarget = useRef(1);

  useFrame(({ camera, raycaster }, delta) => {
    if (reducedMotion) return;

    const speed = 1 - Math.exp(-delta * 4);
    const x = pointer.current.x;
    const y = pointer.current.y;
    camera.position.x += (x * 0.28 - camera.position.x) * speed;
    camera.position.y += (y * 0.2 - camera.position.y) * speed;
    camera.lookAt(0, 0, 0);

    if (composition.current) {
      composition.current.rotation.y += delta * 0.12;
      composition.current.rotation.x += (y * 0.12 - composition.current.rotation.x) * speed;
    }

    if (sculpture.current) {
      raycaster.setFromCamera(pointer.current, camera);
      scaleTarget.current = raycaster.intersectObject(sculpture.current, false).length ? 1.12 : 1;
      const nextScale = sculpture.current.scale.x + (scaleTarget.current - sculpture.current.scale.x) * speed;
      sculpture.current.scale.setScalar(nextScale);
      sculpture.current.rotation.y += delta * 0.19;
    }
  });

  return (
    <>
      <ambientLight intensity={1.3} />
      <directionalLight position={[3, 4, 5]} intensity={3} color="#F4EBDD" />
      <pointLight position={[-3, -1, 2]} intensity={15} color="#D9362B" distance={8} />
      <group ref={composition}>
        <Float
          speed={reducedMotion ? 0 : 1.1}
          rotationIntensity={reducedMotion ? 0 : 0.16}
          floatIntensity={reducedMotion ? 0 : 0.23}
        >
          <mesh ref={sculpture} position={[0, 0, 0]}>
            <sphereGeometry args={[1.05, 48, 48]} />
            <MeshDistortMaterial
              color="#A82020"
              roughness={0.22}
              metalness={0.08}
              distort={0.16}
              speed={reducedMotion ? 0 : 0.65}
            />
          </mesh>
        </Float>
        <mesh rotation={[0.95, 0.2, -0.5]}>
          <torusGeometry args={[1.48, 0.025, 8, 100]} />
          <meshStandardMaterial color="#E9D8BD" metalness={0.7} roughness={0.3} />
        </mesh>
        <Float
          speed={reducedMotion ? 0 : 0.8}
          rotationIntensity={reducedMotion ? 0 : 0.3}
          floatIntensity={reducedMotion ? 0 : 0.45}
        >
          <mesh position={[-1.42, 0.9, -0.4]} rotation={[0.4, 0.4, 0.5]}>
            <octahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#D9362B" roughness={0.32} metalness={0.2} />
          </mesh>
          <mesh position={[1.44, -0.92, -0.5]} rotation={[0.6, 0.2, 0.8]}>
            <boxGeometry args={[0.3, 0.3, 0.3]} />
            <meshStandardMaterial color="#E9D8BD" roughness={0.35} metalness={0.18} />
          </mesh>
        </Float>
      </group>
      <Sparkles
        count={window.innerWidth < 620 ? 18 : 34}
        size={2}
        scale={[3.8, 3.8, 2.5]}
        speed={reducedMotion ? 0 : 0.18}
        color="#F4EBDD"
      />
    </>
  );
}
