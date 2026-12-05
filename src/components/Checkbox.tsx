import React from 'react';
import styled from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { radii, spacing } from '../tokens.js';

export type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: React.ReactNode;
};

/* The hit area is the whole label row: 24px minimum, 44px on coarse pointers or narrow viewports. */
const Label = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm}px;
  min-height: 24px;
  cursor: pointer;

  @media (pointer: coarse), (max-width: 480px) {
    min-height: 44px;
  }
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

const LabelText = styled.span`
  color: ${colors.onSurfaceVariant};
  font-size: 13px;

  /* Disabled checked state keeps its dimmed label. */
  input:disabled + & {
    opacity: 0.6;
  }
`;

const Checkbox: React.FC<CheckboxProps> = ({ label, className, ...rest }) => (
  <Label className={className}>
    <Input type="checkbox" {...rest} />
    {label ? <LabelText>{label}</LabelText> : null}
  </Label>
);

export default Checkbox;
