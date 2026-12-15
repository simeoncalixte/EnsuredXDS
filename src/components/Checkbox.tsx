import React from 'react';
import styled from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { radii, spacing } from '../tokens.js';

export type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: React.ReactNode;
  /**
   * Vertical alignment of the box against a wrapped label. `center` (default) keeps the box beside the middle of
   * the label; `start` pins it to the first line, so a long consent statement is clearly attached to its box.
   */
  align?: 'center' | 'start';
};

/* One text line of the label, so the 18px box can be centred on the first line when align="start". */
const START_LINE_HEIGHT = 20;
const START_BOX_OFFSET = (START_LINE_HEIGHT - 18) / 2;

/* The hit area is the whole label row: 24px minimum, 44px on coarse pointers or narrow viewports. */
const Label = styled.label<{ $align: 'center' | 'start'; $hasLabel: boolean }>`
  display: inline-flex;
  align-items: ${({ $align }) => ($align === 'start' ? 'flex-start' : 'center')};
  gap: ${spacing.sm}px;
  min-height: 24px;
  /* Unlabelled boxes (row selection) need a 24px-wide target; labelled rows keep their natural start alignment. */
  ${({ $hasLabel }) => ($hasLabel ? '' : 'min-width: 24px;\n  justify-content: center;')}
  cursor: pointer;

  @media (pointer: coarse), (max-width: 480px) {
    min-height: 44px;
    ${({ $hasLabel }) => ($hasLabel ? '' : 'min-width: 44px;')}
  }

  /* align="start": keep a single-line label centred in the 44px row by padding, not by centring the box. */
  ${({ $align }) =>
    $align === 'start'
      ? `
  @media (pointer: coarse), (max-width: 480px) {
    padding-block: ${(44 - START_LINE_HEIGHT) / 2}px;
  }`
      : ''}
`;

const Input = styled.input`
  width: 18px;
  height: 18px;
  margin: 0;
  flex: none;
  border-radius: ${radii.sm}px;
  appearance: none;
  background: transparent;
  border: 2px solid ${colors.outline};
  display: inline-grid;
  place-content: center;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: ${colors.onSurfaceVariant};
    box-shadow: 0 0 0 4px ${withAlpha(colors.onSurface, 0.1)};
  }

  /* Checked: info fill with a check glyph, so state is told apart by shape and not colour alone. */
  &:checked {
    background: ${colors.info};
    border-color: ${colors.info};
  }

  &:checked::before {
    content: '\\2713';
    color: ${colors.surface};
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
  }

  /* Error: unfilled with an error border. A checked, invalid box keeps its info fill and glyph. */
  &[aria-invalid='true'] {
    border-color: ${colors.error};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }

  /* Disabled uses outlineVariant at 70%, not opacity, so a disabled checked box never reads as active. */
  &:disabled {
    cursor: not-allowed;
    border-color: ${withAlpha(colors.outlineVariant, 0.7)};
  }

  &:disabled:checked {
    background: ${withAlpha(colors.outlineVariant, 0.7)};
    border-color: ${withAlpha(colors.outlineVariant, 0.7)};
  }
`;

const LabelText = styled.span<{ $align: 'center' | 'start' }>`
  color: ${colors.onSurfaceVariant};
  font-size: 13px;
  ${({ $align }) => ($align === 'start' ? `line-height: ${START_LINE_HEIGHT}px;` : '')}

  /* Disabled checked state keeps its dimmed label. */
  input:disabled + & {
    opacity: 0.6;
  }
`;

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className, align = 'center', ...rest },
  ref,
) {
  return (
    <Label className={className} $align={align} $hasLabel={Boolean(label)}>
      <Input
        type="checkbox"
        ref={ref}
        {...rest}
        style={align === 'start' ? { marginTop: START_BOX_OFFSET, ...rest.style } : rest.style}
      />
      {label ? <LabelText $align={align}>{label}</LabelText> : null}
    </Label>
  );
});

export default Checkbox;
