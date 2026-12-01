import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { spacing } from '../tokens.js';

/**
 * The tab row is the declared XDS scroll region (AIN-462 f, AIN-452 rule 2). Tabs keep their
 * intrinsic width, so a label is never cut mid-word: when the tabs don't fit (a phone at 375 px),
 * the row scrolls horizontally instead. While it overflows it carries
 * `data-xds-scroll-region="overflowing"`, joins the tab order so keyboard users can scroll it with
 * the arrow keys, and fades the edge that has more tabs behind it (the scroll shadow). The mask
 * only changes opacity, so it uses no colour.
 */
const TabRow = styled.div<{ $fadeLeft: boolean; $fadeRight: boolean }>`
  display: flex;
  min-width: 0;
  gap: ${spacing.lg}px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  border-bottom: 1px solid ${withAlpha(colors.neutral[400], 0.15)};
  &::-webkit-scrollbar {
    display: none;
  }
  ${({ $fadeLeft, $fadeRight }) =>
    $fadeLeft || $fadeRight
      ? `mask-image: linear-gradient(to right, ${$fadeLeft ? 'transparent' : 'black'}, black ${spacing.lg}px, black calc(100% - ${spacing.lg}px), ${$fadeRight ? 'transparent' : 'black'});`
      : ''}

  &:focus-visible {
    outline: none;
  }
`;

/**
 * The scroll shadow's mask would also hide an outline drawn on the row itself, so the row's focus
 * ring is drawn on this unmasked wrapper instead.
 */
const Root = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: ${spacing.md}px;
  border-radius: 2px;
  &:has(> [data-xds-scroll-region]:focus-visible) {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }
`;

const TabButton = styled.button<{ $active: boolean }>`
  /* Grow to share spare width on wide screens; never shrink below the label. */
  flex: 1 0 auto;
  white-space: nowrap;
  padding: 0 0 12px 0;
  font-size: 14px;
  font-weight: 700;
  background: transparent;
  border: none;
  cursor: pointer;
  color: ${({ $active }) => ($active ? colors.text.accent : 'var(--text-secondary)')};
  border-bottom: 2px solid ${({ $active }) => ($active ? colors.text.accent : 'transparent')};

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: -2px;
  }
`;

export type Tab = { id: string; label: string };

export const SubNavigation: React.FC<{
  tabs: Tab[];
  activeId?: string;
  onChange?: (id: string) => void;
  /** Accessible name of the scrollable tab row. */
  label?: string | null;
}> = ({ tabs, activeId, onChange, label = 'Sub-Navigation Tabs' }) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [focused, setFocused] = useState(false);

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((current) =>
      current.left === left && current.right === right ? current : { left, right },
    );
  }, []);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    Array.from(el.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [tabs, measure]);

  // Keep the current tab visible when it changes or the row is first laid out.
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>('[aria-current="step"]');
    if (active) {
      const bounds = el.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      if (rect.left < bounds.left || rect.right > bounds.right) {
        el.scrollLeft += rect.left - bounds.left - (el.clientWidth - rect.width) / 2;
      }
    }
    measure();
  }, [activeId, tabs, measure]);

  const overflowing = edges.left || edges.right;
  // A row that has focus when it stops overflowing keeps its tab stop until blur, so focus
  // never drops to <body>.
  const focusable = overflowing || focused;

  return (
    <Root>
      <TabRow
        ref={rowRef}
        $fadeLeft={edges.left}
        $fadeRight={edges.right}
        onScroll={measure}
        {...(label ? { role: 'region', 'aria-label': label } : {})}
        {...(focusable ? { tabIndex: 0 } : {})}
        onFocus={(event) => {
          if (event.target === event.currentTarget) setFocused(true);
        }}
        onBlur={(event) => {
          if (event.target === event.currentTarget) setFocused(false);
        }}
        data-xds-scroll-region={overflowing ? 'overflowing' : ''}
      >
        {tabs.map((t) => {
          const active = t.id === activeId;
          return (
            <TabButton
              key={t.id}
              type="button"
              $active={active}
              aria-current={active ? 'step' : undefined}
              onClick={() => onChange?.(t.id)}
            >
              {t.label}
            </TabButton>
          );
        })}
      </TabRow>
    </Root>
  );
};

export default SubNavigation;
