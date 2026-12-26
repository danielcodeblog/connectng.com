import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export type MotionViewport = 'mobile' | 'tablet' | 'laptop';

export const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Responsive motion cadence tuned separately for mobile, tablet, and laptop/desktop.
 */
export function getViewportMotionProfile(viewport?: MotionViewport) {
  const resolved: MotionViewport =
    viewport ??
    (typeof window === 'undefined'
      ? 'laptop'
      : window.innerWidth >= 1024
        ? 'laptop'
        : window.innerWidth >= 768
          ? 'tablet'
          : 'mobile');

  if (resolved === 'laptop') {
    return {
      viewport: resolved,
      revealY: 22,
      stagger: 0.06,
      duration: 0.56,
      panelY: 12,
      panelDuration: 0.32,
      batchStart: 'top 88%',
      parallaxScrub: 0.45,
      parallaxShift: 6,
    };
  }
  if (resolved === 'tablet') {
    return {
      viewport: resolved,
      revealY: 16,
      stagger: 0.045,
      duration: 0.44,
      panelY: 9,
      panelDuration: 0.28,
      batchStart: 'top 90%',
      parallaxScrub: 0.25,
      parallaxShift: 3.5,
    };
  }
  return {
    viewport: resolved,
    revealY: 10,
    stagger: 0.03,
    duration: 0.34,
    panelY: 6,
    panelDuration: 0.22,
    batchStart: 'top 94%',
    parallaxScrub: true as const,
    parallaxShift: 0,
  };
}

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
  const profile = getViewportMotionProfile();
  gsap.fromTo(
    targets,
    { opacity: 0, y: options?.y ?? profile.revealY * 0.65 },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? profile.duration * 0.78,
      stagger: options?.stagger ?? profile.stagger * 0.85,
      delay: options?.delay ?? 0,
      ease: 'power3.out',
      force3D: true,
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
  const profile = getViewportMotionProfile();
  gsap.fromTo(
    el,
    { opacity: 0, y: options?.y ?? profile.panelY },
    {
      opacity: 1,
      y: 0,
      duration: options?.duration ?? profile.panelDuration,
      ease: 'power2.out',
      force3D: true,
      clearProps: 'transform,opacity',
      overwrite: 'auto',
    }
  );
}

/**
 * Batched ScrollTrigger entrance for long vertical feeds (Community posts, tables).
 * Uses fastScrollEnd so rapid trackpad/mousewheel flicks on laptops never stall mid-fade.
 */
export function runScrollBatch(
  container: Element | null,
  selector: string,
  scroller?: Element | Window | null
) {
  if (!container || prefersReducedMotion()) return [];
  const items = Array.from(container.querySelectorAll<HTMLElement>(selector));
  if (!items.length) return [];

  const profile = getViewportMotionProfile();
  gsap.set(items, { opacity: 0, y: profile.revealY * 0.82 });
  return ScrollTrigger.batch(items, {
    scroller: scroller || undefined,
    start: profile.batchStart,
    once: true,
    fastScrollEnd: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        opacity: 1,
        y: 0,
        duration: profile.duration * 0.86,
        stagger: profile.stagger,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        overwrite: 'auto',
      });
    },
  });
}

/**
 * Breakpoint-aware ScrollTrigger reveals & gentle backdrop parallax for tablet and laptop views.
 * Leaves mobile completely static (no scroll overhead on small screens).
 */
export function runResponsiveLandingMotion(root: Element | null): () => void {
  if (!root) return () => {};
  const mm = gsap.matchMedia();

  const wireProfile = (profile: ReturnType<typeof getViewportMotionProfile>) => {
    const scope = root as HTMLElement;
    const triggers: ScrollTrigger[] = [];

    // Heading / block reveals (only animate elements below the initial fold)
    const reveals = Array.from(scope.querySelectorAll<HTMLElement>('[data-gsap-reveal]'));
    const belowFoldReveals = reveals.filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight * 0.92
    );
    belowFoldReveals.forEach((el) => {
      const tween = gsap.fromTo(
        el,
        { opacity: 0, y: profile.revealY },
        {
          opacity: 1,
          y: 0,
          duration: profile.duration,
          ease: 'power3.out',
          force3D: true,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: profile.batchStart,
            once: true,
            fastScrollEnd: true,
          },
        }
      );
      if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
    });

    // Card groups (mission bento, feature bento, etc.)
    const groups = Array.from(scope.querySelectorAll<HTMLElement>('[data-gsap-stagger]'));
    groups.forEach((group) => {
      const cards = Array.from(group.querySelectorAll<HTMLElement>('[data-gsap-card]'));
      if (!cards.length) return;
      const isBelowFold = group.getBoundingClientRect().top > window.innerHeight * 0.92;
      if (!isBelowFold) return;

      gsap.set(cards, { opacity: 0, y: profile.revealY });
      const tween = gsap.to(cards, {
        opacity: 1,
        y: 0,
        duration: profile.duration,
        stagger: profile.stagger,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        overwrite: 'auto',
        scrollTrigger: {
          trigger: group,
          start: profile.batchStart,
          once: true,
          fastScrollEnd: true,
        },
      });
      if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
    });

    // Soft compositor-only backdrop parallax for dark section & CTA banner
    if (profile.parallaxShift > 0) {
      const backdrops = Array.from(
        scope.querySelectorAll<HTMLElement>('[data-gsap-parallax="soft"]')
      );
      backdrops.forEach((bg) => {
        const container = bg.parentElement;
        if (!container) return;
        const tween = gsap.fromTo(
          bg,
          { yPercent: -profile.parallaxShift },
          {
            yPercent: profile.parallaxShift,
            ease: 'none',
            force3D: true,
            scrollTrigger: {
              trigger: container,
              start: 'top bottom',
              end: 'bottom top',
              scrub: profile.parallaxScrub,
            },
          }
        );
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      });
    }

    return () => {
      triggers.forEach((t) => t.kill());
    };
  };

  mm.add(
    '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
    () => wireProfile(getViewportMotionProfile('laptop'))
  );
  mm.add(
    '(min-width: 768px) and (max-width: 1023px) and (prefers-reduced-motion: no-preference)',
    () => wireProfile(getViewportMotionProfile('tablet'))
  );

  // Refresh once after layout settles so scroll trigger positions stay accurate on laptop/tablet
  const raf = window.requestAnimationFrame(() => ScrollTrigger.refresh());

  return () => {
    window.cancelAnimationFrame(raf);
    mm.revert();
  };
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
    force3D: true,
    overwrite: 'auto',
  });
}
