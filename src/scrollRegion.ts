import { css } from 'styled-components';
import { colors } from './colors.js';
import { useCallback, useEffect, useState, type FocusEvent, type RefObject } from 'react';

/** Shared keyboard-focus ring for scroll regions. Uses `secondary`: `primary` reads as an error state in this theme. */
export const scrollRegionFocusCss = css`
  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }
`;

/** Props that mark an element as a keyboard-reachable scroll region. */
export type ScrollRegionProps = {
  tabIndex?: 0;
  'data-xds-scroll-region': 'overflowing' | '';
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
};

/**
 * Scroll-region contract shared by horizontally scrolling XDS containers (WCAG 2.2 SC 2.1.1,
 * 4.1.2 and 1.4.10; AIN-452 rules 1-4).
 *
 * While the element is wider than its box it carries `data-xds-scroll-region="overflowing"` and
 * joins the tab order, so a keyboard user can scroll it. When it fits it drops both. An element
 * that has focus when it stops overflowing keeps its tab stop until blur, so focus never falls
 * to `<body>`. Pass `focusable: false` when a focusable descendant already scrolls the region.
 * Pass `mounted` when the element is rendered conditionally, so it is measured once it appears.
 * The caller supplies the accessible name (`aria-label` or `aria-labelledby`).
 */
export function useScrollRegion(
  ref: RefObject<HTMLElement | null>,
  { focusable: canFocus = true, mounted = true }: { focusable?: boolean; mounted?: boolean } = {},
): ScrollRegionProps {
  const [overflowing, setOverflowing] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setOverflowing(element.scrollWidth > element.clientWidth + 1);
    measure();
    // Content (rows, lanes, links) can change without resizing the element itself.
    const mutations =
      typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(measure);
    mutations?.observe(element, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', measure);
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    resize?.observe(element);
    Array.from(element.children).forEach((child) => resize?.observe(child));
    return () => {
      mutations?.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, mounted]);

  const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) setFocused(true);
  }, []);
  const onBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) setFocused(false);
  }, []);

  return {
    ...(canFocus && (overflowing || focused) ? { tabIndex: 0 as const } : {}),
    'data-xds-scroll-region': overflowing ? 'overflowing' : '',
    onFocus,
    onBlur,
  };
}
