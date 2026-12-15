import React, { useEffect, useId, useRef, useState } from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { radii, spacing, typography, zIndices } from '../tokens.js';

export type ToggletipPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';

export type ToggletipProps = {
  /** Accessible name of the trigger. It must contain the trigger's visible text. */
  label: string;
  /** The short supplementary information. Plain text and inline elements only. */
  children: React.ReactNode;
  /** Visible content of the trigger. Defaults to an information icon. */
  triggerContent?: React.ReactNode;
  /** Where the bubble sits. Use an `end` placement near the right edge of the screen. */
  placement?: ToggletipPlacement;
  /** Controlled open state (the pinned state set by click, tap, Enter or Space). */
  open?: boolean;
  /** Initial pinned state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the pinned state should change. */
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

const Root = styled.span`
  position: relative;
  display: inline-flex;
  max-width: 100%;
  vertical-align: baseline;
`;

const Trigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.xs}px;
  min-height: 24px;
  min-width: 24px;
  margin: 0;
  padding: 0 ${spacing.xs}px;
  border: 0;
  border-radius: ${radii.sm}px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: inherit;
  cursor: pointer;

  &:hover {
    background: ${colors.surfaceContainerHigh};
  }
  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
  &[aria-expanded='true'] {
    background: ${colors.surfaceContainerHigh};
  }
`;

/**
 * The live region is always mounted and empty while closed, so assistive technology announces
 * the bubble when its content is inserted. It has no box of its own.
 */
const Live = styled.span<{ $placement: ToggletipPlacement }>`
  position: absolute;
  z-index: ${zIndices.dropdown};
  ${({ $placement }) => ($placement.startsWith('top') ? 'bottom' : 'top')}: calc(100% + ${spacing.xs}px);
  ${({ $placement }) => ($placement.endsWith('end') ? 'right: 0;' : 'left: 0;')}
  width: max-content;
  max-width: min(320px, calc(100vw - ${spacing.lg * 2}px));
  pointer-events: none;
`;

const Bubble = styled.span`
  display: block;
  box-sizing: border-box;
  padding: ${spacing.sm}px ${spacing.sm + 4}px;
  border: 1px solid ${colors.outlineVariant};
  border-radius: ${radii.md}px;
  background: ${colors.surfaceRaised};
  color: ${colors.onSurface};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.regular};
  line-height: 1.5;
  text-align: start;
  white-space: normal;
  overflow-wrap: anywhere;
  pointer-events: auto;
`;

const InfoIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <rect x="7.25" y="7" width="1.5" height="4.5" fill="currentColor" />
    <rect x="7.25" y="4.5" width="1.5" height="1.5" fill="currentColor" />
  </svg>
);

/**
 * An accessible disclosure for short supplementary information (a rate source, a definition).
 *
 * The trigger is a real button with `aria-expanded` and `aria-controls`. Click, tap, Enter and
 * Space pin the bubble open or closed. Hovering the trigger or the bubble also shows it, and
 * Escape or a click outside dismisses it. Focus alone does not open it, so tabbing through a
 * table never opens a bubble. The content is announced politely through a live region.
 */
export function Toggletip({
  label,
  children,
  triggerContent,
  placement = 'bottom-start',
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: ToggletipProps) {
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const [pinnedState, setPinnedState] = useState(defaultOpen);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const pinned = open ?? pinnedState;
  const visible = pinned || (hovered && !dismissed);

  const setPinned = (next: boolean) => {
    if (open === undefined) setPinnedState(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!pinned) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        if (open === undefined) setPinnedState(false);
        onOpenChange?.(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [pinned, open, onOpenChange]);

  return (
    <Root
      ref={rootRef}
      className={className}
      data-xds="toggletip"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setDismissed(false);
      }}
      onKeyDown={(event: React.KeyboardEvent) => {
        if (event.key === 'Escape' && visible) {
          event.stopPropagation();
          setDismissed(true);
          setPinned(false);
        }
      }}
    >
      <Trigger
        type="button"
        aria-label={label}
        aria-expanded={visible}
        aria-controls={id}
        onClick={() => {
          setDismissed(false);
          setPinned(!pinned);
        }}
      >
        {triggerContent ?? <InfoIcon />}
      </Trigger>
      <Live id={id} role="status" $placement={placement}>
        {visible ? <Bubble data-xds-toggletip="">{children}</Bubble> : null}
      </Live>
    </Root>
  );
}

export default Toggletip;
