import { Float, Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BoxGeometry, Group, MathUtils, Mesh } from 'three';
import useScenePointer from '../hooks/useScenePointer';

interface Journal3DProps {
  reducedMotion: boolean;
}

const PAGE_COUNT = 9;
const RADIUS = 2.15;

const PALETTES = [
  { paper: '#E9D8BD', bar: '#A82020', ink: '#3a2a22' },
  { paper: '#A82020', bar: '#E9D8BD', ink: '#F4EBDD' },
  { paper: '#F4EBDD', bar: '#D9362B', ink: '#171411' }
];

export default function Journal3D({ reducedMotion }: Journal3DProps) {
  const ring = useRef<Group>(null);
  const pages = useRef<Array<Group | null>>([]);
  const hitboxes = useRef<Array<Mesh | null>>([]);
  const pointer = useScenePointer();
  const spin = useRef(0);
  const scrollSpin = useRef(0);
  const hovered = useRef(-1);

  const geometries = useMemo(() => ({
    page: new BoxGeometry(0.92, 1.24, 0.035),
    bar: new BoxGeometry(0.74, 0.2, 0.012),
    line: new BoxGeometry(0.74, 0.028, 0.01),
    short: new BoxGeometry(0.46, 0.028, 0.01)
  }), []);

  useFrame(({ camera, raycaster }, delta) => {
    const speed = 1 - Math.exp(-delta * 4);
    const group = ring.current;
    if (!group) return;

    if (!reducedMotion) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
      scrollSpin.current += (progress * Math.PI * 1.6 - scrollSpin.current) * speed;
      spin.current += delta * 0.11;
      group.rotation.y = spin.current + scrollSpin.current;
      group.rotation.x += (pointer.current.y * 0.1 - group.rotation.x) * speed;

      camera.position.x += (pointer.current.x * 0.35 - camera.position.x) * speed;
      camera.position.y += (0.55 + pointer.current.y * 0.25 - camera.position.y) * speed;
      camera.lookAt(0, 0, 0);

      raycaster.setFromCamera(pointer.current, camera);
      const targets = hitboxes.current.filter((mesh): mesh is Mesh => Boolean(mesh));
      const hit = raycaster.intersectObjects(targets, false)[0];
      hovered.current = hit ? Number(hit.object.userData.index) : -1;
    }

    pages.current.forEach((page, index) => {
      if (!page) return;
      const angle = (index / PAGE_COUNT) * Math.PI * 2;
      const active = hovered.current === index;
      const radius = RADIUS + (active ? 0.3 : 0);
      page.position.x += (Math.sin(angle) * radius - page.position.x) * speed;
      page.position.z += (Math.cos(angle) * radius - page.position.z) * speed;
      page.position.y += (Math.sin(angle * 2) * 0.22 + (active ? 0.12 : 0) - page.position.y) * speed;
      page.rotation.y = angle;
      const scale = MathUtils.lerp(page.scale.x, active ? 1.14 : 1, speed);
      page.scale.setScalar(scale);
    });
  });

  return (
    <>
      <ambientLight intensity={1.35} />
      <directionalLight position={[2, 5, 5]} intensity={2.8} color="#F4EBDD" />
      <pointLight position={[-3, 0, 2]} intensity={16} color="#D9362B" distance={9} />
      <pointLight position={[3, -2, -2]} intensity={8} color="#A82020" distance={8} />

      <Float
        speed={reducedMotion ? 0 : 1}
        rotationIntensity={reducedMotion ? 0 : 0.22}
        floatIntensity={reducedMotion ? 0 : 0.3}
      >
        <mesh rotation={[0.5, 0.3, -0.3]}>
          <torusKnotGeometry args={[0.46, 0.12, 96, 10, 2, 3]} />
          <meshStandardMaterial color="#D9362B" roughness={0.26} metalness={0.28} />
        </mesh>
      </Float>

      <mesh rotation={[Math.PI / 2.2, 0.1, 0]}>
        <torusGeometry args={[RADIUS + 0.55, 0.012, 6, 120]} />
        <meshStandardMaterial color="#E9D8BD" metalness={0.7} roughness={0.3} />
      </mesh>

      <group ref={ring}>
        {Array.from({ length: PAGE_COUNT }, (_, index) => {
          const palette = PALETTES[index % PALETTES.length];
          const angle = (index / PAGE_COUNT) * Math.PI * 2;
          return (
            <group
              key={index}
              ref={(node) => { pages.current[index] = node; }}
              position={[Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS]}
              rotation={[0, angle, 0]}
            >
              <mesh
                ref={(node) => { hitboxes.current[index] = node; }}
                userData={{ index }}
                geometry={geometries.page}
              >
                <meshStandardMaterial color={palette.paper} roughness={0.7} />
              </mesh>
              <mesh geometry={geometries.bar} position={[0, 0.36, 0.02]}>
                <meshStandardMaterial color={palette.bar} roughness={0.4} metalness={0.15} />
              </mesh>
              <mesh geometry={geometries.line} position={[0, 0.08, 0.02]}>
                <meshStandardMaterial color={palette.ink} />
              </mesh>
              <mesh geometry={geometries.line} position={[0, -0.04, 0.02]}>
                <meshStandardMaterial color={palette.ink} />
              </mesh>
              <mesh geometry={geometries.line} position={[0, -0.16, 0.02]}>
                <meshStandardMaterial color={palette.ink} />
              </mesh>
              <mesh geometry={geometries.short} position={[-0.14, -0.28, 0.02]}>
                <meshStandardMaterial color={palette.ink} />
              </mesh>
            </group>
          );
        })}
      </group>

      <Sparkles
        count={window.innerWidth < 620 ? 18 : 40}
        size={2}
        scale={[6, 3.2, 4]}
        speed={reducedMotion ? 0 : 0.2}
        color="#F4EBDD"
      />
    </>
  );
}
