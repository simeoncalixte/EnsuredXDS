import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { radii, spacing } from '../tokens.js';
import { mergeDescribedBy, useFieldContext } from './Field.js';

const Wrapper = styled.div`
  position: relative;
`;

// Non-bare selects reset the native arrow and draw one XDS chevron (AIN-504); `bare` keeps
// the native arrow and has no glyph.
const StyledSelect = styled.select<{ $single?: boolean }>`
  width: 100%;
  padding: ${spacing.sm + 2}px ${spacing.md - 2}px;
  ${({ $single }) =>
    $single
      ? `appearance: none;
  -webkit-appearance: none;
  padding-right: ${spacing.xl}px;
  text-overflow: ellipsis;`
      : ''}
  border-radius: ${radii.lg - 2}px;
  background: ${colors.surfaceContainer};
  border: none;
  color: ${colors.text.primary};
  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 3px;
  }
`;

const Chevron = styled.span`
  position: absolute;
  right: ${spacing.md - 4}px;
  top: 50%;
  transform: translateY(-50%);
  color: ${colors.onSurfaceVariant};
  pointer-events: none;
`;

export const Select: React.FC<React.ComponentPropsWithRef<'select'> & { bare?: boolean }> = ({
  children,
  bare = false,
  style,
  id,
  disabled,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  ...own
}) => {
  // Inside a Field the ids and states come from it; props passed to the select win.
  const field = useFieldContext();
  const rest = {
    ...own,
    id: id ?? field?.controlId,
    disabled: disabled ?? (field?.disabled || undefined),
    'aria-describedby': mergeDescribedBy(describedBy, !describedBy && field?.describedBy),
    'aria-invalid': ariaInvalid ?? (field?.invalid ? true : undefined),
    'aria-required': ariaRequired ?? (field?.required ? true : undefined),
  };
  if (bare)
    return (
      <StyledSelect {...rest} style={style}>
        {children}
      </StyledSelect>
    );
  return (
    <Wrapper>
      <StyledSelect $single {...rest} style={style}>
        {children}
      </StyledSelect>
      <Chevron aria-hidden="true">▾</Chevron>
    </Wrapper>
  );
};

export default Select;
