import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, typography } from '../tokens.js';
import { ValidationMessage } from './ValidationMessage.js';

/** What a control inside a `Field` needs to be labelled, described and flagged. */
export type FieldControlProps = {
  /** Id for the control, so `<label for>` names it. */
  id: string;
  /** Id of the visible label element. */
  labelId: string;
  /** Space-separated ids of the hint and error text, in that order. */
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  'aria-required'?: true;
  disabled?: boolean;
};

export type FieldContextValue = {
  controlId: string;
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
};

const FieldContext = React.createContext<FieldContextValue | null>(null);

/**
 * Read the surrounding `Field`, or `null` outside one. XDS controls call this so they can be
 * dropped into a `Field` as plain children; explicit props on the control always win.
 */
export const useFieldContext = (): FieldContextValue | null => React.useContext(FieldContext);

/** Join description ids, dropping empties; `undefined` when there is nothing to reference. */
export const mergeDescribedBy = (...ids: Array<string | undefined | false>): string | undefined =>
  ids.filter(Boolean).join(' ') || undefined;

export type FieldProps = {
  /** Visible label. It is also the control's accessible name. */
  label: string;
  /** Help text, read after the label. */
  hint?: string;
  /** Validation message. Sets `aria-invalid` on the control for as long as it is present. */
  error?: string;
  required?: boolean;
  /** Unsaved edit. Shown as the text "Unsaved" next to the label, never by colour alone. */
  changed?: boolean;
  disabled?: boolean;
  /** Control id. Generated when omitted. */
  id?: string;
  /**
   * An XDS control (Select, Textarea, CurrencyInput…), which picks the ids up from context, or a
   * function that receives them for a third-party control.
   */
  children: React.ReactNode | ((control: FieldControlProps) => React.ReactNode);
};

const Root = styled.div`
  display: grid;
  gap: ${spacing.xs}px;
  min-width: 0;
`;

const LabelRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${spacing.sm}px;
  flex-wrap: wrap;
`;

const Label = styled.label`
  color: ${colors.onSurfaceVariant};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.sm}px;
  font-weight: ${typography.weights.medium};
`;

const Asterisk = styled.span`
  color: ${colors.onSurfaceVariant};
  margin-left: -${spacing.xs}px;
`;

const Unsaved = styled.span`
  color: ${colors.onSurfaceVariant};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.semibold};
  border-left: 2px solid ${colors.info};
  padding-left: ${spacing.xs + 2}px;
`;

const Hint = styled.p`
  margin: 0;
  color: ${colors.onSurfaceVariant};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
`;

const Body = styled.div<{ $invalid: boolean; $changed: boolean }>`
  min-width: 0;
  border-left: 2px solid
    ${({ $invalid, $changed }) =>
      $invalid ? colors.dangerBright : $changed ? colors.info : 'transparent'};
  padding-left: ${({ $invalid, $changed }) => ($invalid || $changed ? spacing.sm : 0)}px;
`;

/**
 * Labelled wrapper for any form control: label, required marker, hint, error and unsaved state,
 * with the label/description wiring done once. Use `FormField` for plain text/date/number input.
 */
export const Field: React.FC<FieldProps> = ({
  label,
  hint,
  error,
  required = false,
  changed = false,
  disabled = false,
  id,
  children,
}) => {
  const generated = React.useId();
  const controlId = id ?? `field-${generated}`;
  const labelId = `${controlId}-label`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const changedId = changed ? `${controlId}-changed` : undefined;
  // Order: hint, unsaved state, error. The "Unsaved" text is read when the control takes focus.
  const describedBy = mergeDescribedBy(hintId, changedId, errorId);
  const invalid = Boolean(error);

  const context = React.useMemo<FieldContextValue>(
    () => ({ controlId, labelId, describedBy, invalid, required, disabled }),
    [controlId, labelId, describedBy, invalid, required, disabled],
  );

  const control: FieldControlProps = {
    id: controlId,
    labelId,
    'aria-describedby': describedBy,
    'aria-invalid': invalid ? true : undefined,
    'aria-required': required ? true : undefined,
    disabled: disabled || undefined,
  };

  return (
    <FieldContext.Provider value={context}>
      <Root>
        <LabelRow>
          <Label id={labelId} htmlFor={controlId}>
            {label}
          </Label>
          {required && <Asterisk aria-hidden="true">*</Asterisk>}
          {changed && <Unsaved id={changedId}>Unsaved</Unsaved>}
        </LabelRow>
        {hint && <Hint id={hintId}>{hint}</Hint>}
        <Body $invalid={invalid} $changed={changed}>
          {typeof children === 'function' ? children(control) : children}
        </Body>
        {error && <ValidationMessage id={errorId}>{error}</ValidationMessage>}
      </Root>
    </FieldContext.Provider>
  );
};

export default Field;
