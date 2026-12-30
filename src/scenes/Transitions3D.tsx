import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import useReducedMotion from '../hooks/useReducedMotion';
import type { SceneName } from '../types/scene';

interface Transitions3DProps {
  activeScene: SceneName;
}

export default function Transitions3D({ activeScene }: Transitions3DProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const host = document.querySelector<HTMLElement>('#scene-root');
    if (!host) return;
    gsap.killTweensOf(host);

    if (reducedMotion) {
      gsap.set(host, { clearProps: 'opacity,transform,filter' });
      return;
    }

    const transition = gsap.fromTo(
      host,
      { opacity: 0.35, scale: 0.92, rotationZ: -1.5, filter: 'blur(5px)' },
      {
        opacity: 1,
        scale: 1,
        rotationZ: 0,
        filter: 'blur(0px)',
        duration: 0.72,
        ease: 'power3.out',
        overwrite: true
      }
    );

    return () => {
      transition.kill();
    };
  }, [activeScene, reducedMotion]);

  useEffect(() => {
    const dialog = document.querySelector<HTMLDialogElement>('#auth-dialog');
    const host = document.querySelector<HTMLElement>('#scene-root');
    if (!dialog || !host) return;

    if (reducedMotion) {
      gsap.set(dialog, { clearProps: 'opacity,transform,visibility' });
      return;
    }

    const observer = new MutationObserver(() => {
      gsap.killTweensOf(dialog);
      gsap.killTweensOf(host);

      if (dialog.open) {
        gsap.fromTo(
          dialog,
          { autoAlpha: 0, y: 18, scale: 0.96 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.4, ease: 'power3.out' }
        );
        gsap.to(host, { opacity: 0.55, scale: 0.97, filter: 'blur(3px)', duration: 0.35 });
      } else {
        gsap.set(dialog, { clearProps: 'opacity,transform,visibility' });
        gsap.to(host, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.35 });
      }
    });

    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    return () => {
      observer.disconnect();
      gsap.killTweensOf(dialog);
      gsap.killTweensOf(host);
    };
  }, [reducedMotion]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (reducedMotion) return;

    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>(
        '.about-grid, .univers-heading, .art-gallery-heading, .production-heading'
      ).forEach((element) => {
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 24 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.8,
            ease: 'power2.out',
            scrollTrigger: { trigger: element, start: 'top 84%', once: true }
          }
        );
      });
    });

    return () => media.revert();
  }, [reducedMotion]);

  return null;
}
