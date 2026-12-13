import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

type AnimatedContentProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  distance?: number;
  direction?: 'vertical' | 'horizontal';
  duration?: number;
  ease?: string;
  initialOpacity?: number;
  stagger?: number;
  threshold?: number;
  delay?: number;
  trigger?: 'mount' | 'scroll';
  once?: boolean;
};

export function AnimatedContent({
  children,
  className = '',
  style,
  distance = 32,
  direction = 'vertical',
  duration = 0.65,
  ease = 'power3.out',
  initialOpacity = 0,
  stagger = 0,
  threshold = 0.1,
  delay = 0,
  trigger = 'scroll',
  once = true,
}: AnimatedContentProps) {
  const ref = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    const context = gsap.context(() => {
      const targets = stagger > 0 && element.children.length ? Array.from(element.children) : [element];
      gsap.set(element, { visibility: 'visible' });

      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        gsap.set(targets, { clearProps: 'opacity,transform' });
        return;
      }

      const from = direction === 'horizontal'
        ? { x: distance, opacity: initialOpacity }
        : { y: distance, opacity: initialOpacity };
      const to = direction === 'horizontal' ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 };
      const timeline = gsap.timeline({ paused: true });

      timeline.fromTo(targets, from, {
        ...to,
        duration,
        ease,
        delay,
        ...(stagger > 0 ? { stagger: { each: stagger } } : {}),
      });

      if (trigger === 'mount') {
        timeline.play();
        return;
      }

      const safeThreshold = Math.min(Math.max(threshold, 0), 1);
      ScrollTrigger.create({
        trigger: element,
        start: `top ${(1 - safeThreshold) * 100}%`,
        once,
        onEnter: () => timeline.play(),
        onLeaveBack: once ? undefined : () => timeline.reverse(),
      });
    }, element);

    return () => context.revert();
  }, [delay, direction, distance, duration, ease, initialOpacity, once, stagger, threshold, trigger]);

  return (
    <div ref={ref} className={className} style={{ visibility: 'hidden', ...style }}>
      {children}
    </div>
  );
}
