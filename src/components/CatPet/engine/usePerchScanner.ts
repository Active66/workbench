import { useEffect, useRef } from 'react';
import { PerchPlatform } from '../types';

const CANDIDATE_SELECTOR =
  '[data-slot="card"], [class*="card"], [data-cat-perch], article, section';

export function usePerchScanner(enabled: boolean) {
  const platformsRef = useRef<PerchPlatform[]>([]);

  useEffect(() => {
    if (!enabled) {
      platformsRef.current = [];
      return;
    }

    const scanPlatforms = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nodes = document.querySelectorAll<HTMLElement>(CANDIDATE_SELECTOR);
      const result: PerchPlatform[] = [];
      let index = 0;

      nodes.forEach((el) => {
        if (
          el.closest('[data-cat-ignore]') ||
          el.closest('.cat-pet-root-layer')
        ) {
          return;
        }

        const style = window.getComputedStyle(el);
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          parseFloat(style.opacity || '1') < 0.15
        ) {
          return;
        }

        const rect = el.getBoundingClientRect();
        // 宽度足够小猫落脚，且上边缘处于视口安全活动高度内
        if (
          rect.width < 92 ||
          rect.height < 26 ||
          rect.top < 68 ||
          rect.top > vh - 32 ||
          rect.right < 48 ||
          rect.left > vw - 48
        ) {
          return;
        }

        const clampedLeft = Math.max(24, rect.left);
        const clampedRight = Math.min(vw - 24, rect.right);
        if (clampedRight - clampedLeft < 72) {
          return;
        }

        // 避免同一水平高度高度重合的父子容器重复添加跳台
        const duplicate = result.some(
          (p) =>
            Math.abs(p.top - rect.top) < 14 &&
            Math.abs(p.left - clampedLeft) < 36
        );
        if (duplicate) return;

        result.push({
          id: `perch-${index++}`,
          element: el,
          left: clampedLeft,
          right: clampedRight,
          top: rect.top,
          width: clampedRight - clampedLeft,
        });
      });

      platformsRef.current = result;
    };

    scanPlatforms();

    let rafThrottle = 0;
    const handleViewportChange = () => {
      if (rafThrottle) return;
      rafThrottle = window.requestAnimationFrame(() => {
        scanPlatforms();
        rafThrottle = 0;
      });
    };

    window.addEventListener('scroll', handleViewportChange, { passive: true });
    window.addEventListener('resize', handleViewportChange, { passive: true });
    const intervalId = window.setInterval(scanPlatforms, 1800);

    return () => {
      if (rafThrottle) window.cancelAnimationFrame(rafThrottle);
      window.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
      window.clearInterval(intervalId);
    };
  }, [enabled]);

  return platformsRef;
}
