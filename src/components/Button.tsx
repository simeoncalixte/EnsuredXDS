import React from 'react';
import styled, { css } from 'styled-components';
import { colors } from '../colors.js';
import { radii, typography } from '../tokens.js';

export type XdsButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'outline' | 'text' | 'inline-select';
export type XdsButtonTone = 'default' | 'success' | 'warning' | 'danger';
export type XdsButtonSize = 'sm' | 'md';

export type XdsButtonProps = React.ComponentPropsWithRef<'button'> & {
  variant?: XdsButtonVariant;
  tone?: XdsButtonTone;
  size?: XdsButtonSize;
};

type StyledButtonProps = {
  $variant: XdsButtonVariant;
  $tone: XdsButtonTone;
  $size: XdsButtonSize;
};

// Map a tone to a solid accent color used for filled/outline/text emphasis.
const toneColor = (tone: XdsButtonTone): string => {
  switch (tone) {
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'danger':
      return colors.danger;
    case 'default':
    default:
      return colors.primary;
  }
};

// Preserve the EXACT original computed styles for primary/secondary/ghost when
// tone is left at its default. Tone (when set) and the additive variants layer
// on top without disturbing the legacy defaults.
const variantStyles = (variant: XdsButtonVariant, tone: XdsButtonTone) => {
  const accent = toneColor(tone);
  const tinted = tone !== 'default';

  switch (variant) {
    case 'primary':
      return css`
        background: ${tinted ? accent : colors.primary};
        color: ${colors.onPrimary};
        border: none;
      `;
    case 'secondary':
      return css`
        background: ${tinted ? accent : colors.secondaryContainer};
        color: ${tinted ? colors.onPrimary : colors.onSecondaryContainer};
        border: none;
      `;
    case 'ghost':
      return css`
        background: transparent;
        color: ${tinted ? accent : colors.text.primary};
        border: 1px solid transparent;
      `;
    case 'outline':
      return css`
        background: transparent;
        color: ${tinted ? accent : colors.text.primary};
        border: 1px solid ${tinted ? accent : colors.secondaryContainer};
      `;
    case 'inline-select':
      return css`
        display: inline-flex;
        align-items: center;
        vertical-align: baseline;
        gap: 8px;
        min-height: 44px;
        background: transparent;
        color: ${colors.text.primary};
        border: 0;
        border-bottom: 1px solid currentColor;
        border-radius: 0;
        font: inherit;
        white-space: nowrap;
        & svg {
          flex: none;
        }
        &:hover:not(:disabled) {
          background: transparent;
          border-bottom-color: ${colors.primary};
        }
      `;
    case 'text':
      return css`
        background: transparent;
        color: ${tinted ? accent : colors.primary};
        border: none;
      `;
    default:
      return css``;
  }
};

const sizeStyles = (size: XdsButtonSize) => {
  // 'md' preserves the original 8px 14px padding and default font size.
  switch (size) {
    case 'sm':
      return css`
        padding: 4px 10px;
        font-size: ${typography.sizes.xs}px;
      `;
    case 'md':
    default:
      return css`
        padding: 8px 14px;
      `;
  }
};

const StyledButton = styled.button<StyledButtonProps>`
  border-radius: ${radii.md}px;
  cursor: pointer;
  font-weight: ${typography.weights.semibold};
  font-family: Inter, system-ui, sans-serif;
  ${({ $variant, $tone }) => variantStyles($variant, $tone)}
  ${({ $size, $variant }) =>
    $variant === 'inline-select'
      ? css`
          padding: 2px 4px;
        `
      : sizeStyles($size)}

  &:hover:not(:disabled) {
    background: ${({ $variant, $tone }) =>
      $variant === 'primary' && $tone === 'default' ? colors.primaryHover : undefined};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 3px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

export const Button: React.FC<XdsButtonProps> = ({
  variant = 'primary',
  tone = 'default',
  size = 'md',
  children,
  ...rest
}) => {
  return (
    <StyledButton $variant={variant} $tone={tone} $size={size} {...rest}>
      {children}
    </StyledButton>
  );
};

export default Button;

/**
 * A native link with the same visual variants as Button; keeps browser navigation semantics.
 *
 * - `href` renders `<a href>`, so it announces as a link, opens in a new tab and works without JS.
 * - `as` swaps the element for a router link component (for example `as={RouterLink} to="/x"`);
 *   that component must render an `<a>`. `to` is passed through to it.
 * - `disabled` renders `<a role="link" aria-disabled="true">` with no `href`, `to` or click
 *   handler, so nothing navigates. It stays a link (never `role="button"`), dimmed like a
 *   disabled Button and out of the tab order, and it never takes the hover style.
 */
export type XdsLinkButtonProps = Omit<React.ComponentPropsWithRef<'a'>, 'href'> & {
  /** Destination. Required unless `as` is a router link that takes `to`, or `disabled` is set. */
  href?: string;
  /** Router link component (it must render an anchor). Defaults to a native `<a>`. */
  as?: React.ElementType;
  /** Router destination, passed through to `as`. Ignored without `as`. */
  to?: string | object;
  /** Renders a non-navigating link with `aria-disabled="true"`. */
  disabled?: boolean;
  variant?: XdsButtonVariant;
  tone?: XdsButtonTone;
  size?: XdsButtonSize;
};

const StyledLink = styled(StyledButton)`
  &[aria-disabled='true'] {
    cursor: not-allowed;
    opacity: 0.6;
    pointer-events: none;
  }
`;

export const LinkButton: React.FC<XdsLinkButtonProps> = ({
  variant = 'primary',
  tone = 'default',
  size = 'md',
  as,
  to,
  href,
  disabled = false,
  children,
  onClick,
  tabIndex,
  style,
  ...rest
}) => {
  const linkProps = disabled
    ? { as: 'a' as const, role: 'link', 'aria-disabled': true as const }
    : {
        as: as ?? ('a' as const),
        href,
        ...(as && to !== undefined ? { to } : {}),
        onClick,
        tabIndex,
      };
  return (
    <StyledLink
      $variant={variant}
      $tone={tone}
      $size={size}
      {...rest}
      {...linkProps}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        minHeight: 44,
        boxSizing: 'border-box',
        textDecoration: 'none',
        ...style,
      }}
    >
      {children}
    </StyledLink>
  );
};
