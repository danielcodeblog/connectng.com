import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Staggered compositor-only entrance for cards, rows, and workspace sections.
 * Always resets inline props on completion so CSS hover/focus states stay crisp.
 */
export function runStaggerEntrance(
  container: Element | null,
  selector: string,
  options?: { y?: number; duration?: number; stagger?: number; delay?: number }
) {
  if (!container || prefersReducedMotion()) return;
  const targets = container.querySelectorAll(selector);
  if (!targets.length) return;
  gsap.fromTo(
    targets,
    { opacity: 0, y: options?.y ?? 14 },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? 0.42,
      stagger: options?.stagger ?? 0.04,
      delay: options?.delay ?? 0,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      overwrite: 'auto',
    }
  );
}

/**
 * Smooth panel swap animation when switching tabs or opening a thread.
 */
export function runPanelSwap(el: Element | null, options?: { y?: number; duration?: number }) {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { opacity: 0, y: options?.y ?? 10 },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? 0.28,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      overwrite: 'auto',
    }
  );
}

/**
 * Batched ScrollTrigger entrance for long vertical feeds (Community posts, tables).
 */
export function runScrollBatch(
  container: Element | null,
  selector: string,
  scroller?: Element | Window | null
) {
  if (!container || prefersReducedMotion()) return [];
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
  if (!items.length) return [];

  gsap.set(items, { opacity: 0, y: 18 });
  return ScrollTrigger.batch(items, {
    scroller: scroller || undefined,
    start: 'top 92%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: 0.46,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        overwrite: 'auto',
      });
    },
  });
}

/**
 * Smooth numeric roll-up for KPI counters inside dashboards.
 */
export function runCountUp(
  el: HTMLElement | null,
  target: number,
  formatter: (val: number) => string,
  duration = 0.7
) {
  if (!el) return;
  if (prefersReducedMotion() || !Number.isFinite(target)) {
    el.textContent = formatter(target);
    return;
  }
  const obj = { value: 0 };
  gsap.to(obj, {
    value: target,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      el.textContent = formatter(obj.value);
    },
    onComplete: () => {
      el.textContent = formatter(target);
    },
  });
}

/**
 * Crisp tactile glide for active segmented tab / sidebar rail indicators.
 */
export function glideIndicator(
  indicator: HTMLElement | null,
  activeItem: HTMLElement | null,
  axis: 'x' | 'y' = 'x',
  instant = false
) {
  if (!indicator || !activeItem) return;
  const props: gsap.TweenVars =
    axis === 'x'
      ? {
          x: activeItem.offsetLeft,
          width: activeItem.offsetWidth,
          opacity: 1,
        }
      : {
          y: activeItem.offsetTop,
          height: activeItem.offsetHeight,
          opacity: 1,
        };

  if (instant || prefersReducedMotion()) {
    gsap.set(indicator, props);
    return;
  }
  gsap.to(indicator, {
    ...props,
    duration: 0.34,
    ease: 'power3.out',
    overwrite: 'auto',
  });
}
