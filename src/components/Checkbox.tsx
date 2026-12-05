import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { radii, spacing } from '../tokens.js';

export type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: React.ReactNode;
};

const Label = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm}px;
`;

const Input = styled.input`
  width: 24px;
  height: 24px;
  margin: 0;
  flex: none;
  border-radius: ${radii.sm}px;
  appearance: none;
  background: transparent;
  border: 2px solid ${colors.outline};
  display: inline-grid;
  place-content: center;
  cursor: pointer;

  /* Checked: info fill with a check glyph, so state is told apart by shape and not colour alone. */
  &:checked {
    background: ${colors.info};
    border-color: ${colors.info};
  }

  &:checked::before {
    content: '\\2713';
    color: ${colors.surface};
    font-size: 16px;
    font-weight: 700;
    line-height: 1;
  }

  /* Error: unfilled, with a visible outline-width border; the ring and message carry the rest. */
  &[aria-invalid='true'] {
    background: transparent;
    border-color: ${colors.error};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 3px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  @media (pointer: coarse) {
    width: 44px;
    height: 44px;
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

const Checkbox: React.FC<CheckboxProps> = ({ label, className, ...rest }) => {
  if (label) {
    return (
      <Label className={className}>
        <Input type="checkbox" {...rest} />
        <LabelText>{label}</LabelText>
      </Label>
    );
  }

  return <Input type="checkbox" {...rest} />;
};

export default Checkbox;
