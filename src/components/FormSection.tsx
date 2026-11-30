import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, radii, typography } from '../tokens.js';

/** Heading level of the section title: 2 for a top-level section, 3 or 4 for a sub-section. */
export type FormSectionHeadingLevel = 2 | 3 | 4;

/**
 * Completion status shown on the right of the header, as text (never colour alone).
 * - `'complete'` renders "✓ Complete".
 * - `{ issues, summary }` renders "● N issues" (error tone) when `issues` > 0, and the
 *   optional `summary` (e.g. "5 rows") underneath.
 */
export type FormSectionStatus = 'complete' | { issues?: number; summary?: string };

export type FormSectionProps = {
  /**
   * Stable id of the section, e.g. the shape path `occupancy`. It's set on the group
   * element and prefixes the heading, status and body ids, so a validation-summary link
   * can expand the section and focus a field inside it.
   */
  id: string;
  /** Visible section name, e.g. "Occupancy" or "Loss history". */
  title: string;
  /** Optional line under the title that says what the section holds. */
  description?: string;
  /**
   * Heading level, taken from the section's depth in the form: 2 at the top, 3 for a
   * sub-section, 4 below that. Choose it so headings never skip a level.
   */
  headingLevel: FormSectionHeadingLevel;
  /** Controlled open state. A collapsed section still shows its title and status. */
  collapsed: boolean;
  onToggle: () => void;
  /** Completion status; leave it out while the section has no status to report. */
  status?: FormSectionStatus;
  /** The section's fields (FormField, FieldGroup, RecordList and so on). */
  children?: React.ReactNode;
  className?: string;
};

const Group = styled.div`
  border: 1px solid ${colors.outlineVariant};
  border-radius: ${radii.md}px;
  /* surface, not surfaceContainer: FormField's muted label only reaches 4.5:1 on surface in light. */
  background: ${colors.surface};
  font-family: ${typography.fontFamily};
  color: ${colors.text.primary};
  container-type: inline-size;
  min-width: 0;
`;

const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.sm}px ${spacing.md}px;
  padding: ${spacing.md}px;

  @container (max-width: 479px) {
    flex-direction: column;
  }
`;

const TitleBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${spacing.xs}px;
  min-width: 0;
  flex: 1;
`;

const Heading = styled.h2`
  margin: 0;
  font-size: ${typography.sizes.md}px;
  font-weight: ${typography.weights.semibold};
  line-height: 1.4;
`;

/* The whole toggle glyph + title is one button, so the hit area is never just the glyph. */
const Toggle = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm}px;
  min-height: 32px;
  max-width: 100%;
  margin: -${spacing.xs}px;
  padding: ${spacing.xs}px;
  border: none;
  border-radius: ${radii.sm}px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover > span:first-child {
    background: ${colors.surfaceContainerHigh};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }

  @media (max-width: 768px) {
    min-height: 44px;
  }
`;

const Glyph = styled.span<{ $collapsed: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border: 1px solid ${colors.outline};
  border-radius: ${radii.sm}px;
  color: ${colors.text.secondary};

  & > svg {
    transition: transform 0.2s ease;
    transform: rotate(${({ $collapsed }) => ($collapsed ? '-90deg' : '0deg')});
  }

  @media (prefers-reduced-motion: reduce) {
    & > svg {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    border-color: ButtonText;
    color: ButtonText;
  }
`;

const Description = styled.p`
  margin: 0;
  /* Aligns with the title text: glyph width + gap. */
  padding-left: ${24 + spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  color: ${colors.text.secondary};
  line-height: 1.5;
`;

const Status = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  font-size: ${typography.sizes.xs}px;
  line-height: 1.5;
  color: ${colors.text.secondary};
  text-align: right;

  @container (max-width: 479px) {
    align-items: flex-start;
    padding-left: ${24 + spacing.sm}px;
    text-align: left;
  }
`;

const StatusLine = styled.span<{ $tone?: 'error' }>`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.xs}px;
  white-space: nowrap;
  font-weight: ${({ $tone }) =>
    $tone === 'error' ? typography.weights.semibold : typography.weights.regular};
  color: ${({ $tone }) => ($tone === 'error' ? colors.error : colors.text.secondary)};
`;

const Body = styled.div`
  padding: ${spacing.md}px;
  border-top: 1px solid ${colors.outlineVariant};

  &[hidden] {
    display: none;
  }
`;

const headingTags = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

const issueText = (issues: number): string => `${issues} ${issues === 1 ? 'issue' : 'issues'}`;

/** True when the status renders anything; exported for renderers and tests. */
export function formSectionHasStatus(status: FormSectionStatus | undefined): boolean {
  if (status === undefined) return false;
  if (status === 'complete') return true;
  return (status.issues ?? 0) > 0 || Boolean(status.summary);
}

/**
 * A single (non-repeatable) part of a form: a collapsible heading with a text status.
 * It follows the `xds.collapsible-section` disclosure contract (a button with
 * aria-expanded / aria-controls, a controlled `collapsed` state) and adds form semantics:
 * a `role="group"` labelled by a real heading whose level comes from depth, and a status
 * that is read with the toggle. The body stays mounted while collapsed, so field values
 * and ids survive and a validation-summary link can expand the section and focus a field.
 */
export const FormSection: React.FC<FormSectionProps> = ({
  id,
  title,
  description,
  headingLevel,
  collapsed,
  onToggle,
  status,
  children,
  className,
}) => {
  const headingId = `${id}-heading`;
  const descriptionId = `${id}-description`;
  const statusId = `${id}-status`;
  const bodyId = `${id}-body`;
  const hasStatus = formSectionHasStatus(status);
  const issues = status !== undefined && status !== 'complete' ? (status.issues ?? 0) : 0;
  const summary = status !== undefined && status !== 'complete' ? status.summary : undefined;

  return (
    <Group
      id={id}
      role="group"
      aria-labelledby={headingId}
      aria-describedby={description ? descriptionId : undefined}
      className={className}
      data-xds-collapsed={collapsed ? 'true' : 'false'}
    >
      <Header>
        <TitleBlock>
          <Heading as={headingTags[headingLevel]} id={headingId}>
            <Toggle
              type="button"
              aria-expanded={!collapsed}
              aria-controls={bodyId}
              aria-describedby={hasStatus ? statusId : undefined}
              onClick={onToggle}
            >
              <Glyph $collapsed={collapsed} aria-hidden="true">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  focusable="false"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </Glyph>
              <span>{title}</span>
            </Toggle>
          </Heading>
          {description && <Description id={descriptionId}>{description}</Description>}
        </TitleBlock>
        {hasStatus && (
          <Status id={statusId} data-xds-status={status === 'complete' ? 'complete' : 'open'}>
            {status === 'complete' ? (
              <StatusLine>
                <span aria-hidden="true">✓</span>
                Complete
              </StatusLine>
            ) : (
              <>
                {issues > 0 && (
                  <StatusLine $tone="error">
                    <span aria-hidden="true">●</span>
                    {issueText(issues)}
                  </StatusLine>
                )}
                {summary && <StatusLine>{summary}</StatusLine>}
              </>
            )}
          </Status>
        )}
      </Header>
      <Body id={bodyId} hidden={collapsed}>
        {children}
      </Body>
    </Group>
  );
};

export default FormSection;
