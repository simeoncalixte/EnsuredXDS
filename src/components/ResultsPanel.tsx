import React, { useId } from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, radii, typography } from '../tokens.js';
import Button from './Button.js';

import type { ResultsPanelProps } from './UnderwritingDashboard.types.js';
export type { ResultState, ResultsPanelProps } from './UnderwritingDashboard.types.js';

const Root = styled.section`
  min-width: 0;
  padding: ${spacing.lg}px;
  border-radius: ${radii.lg}px;
  border: 1px solid ${colors.outlineVariant};
  background: ${colors.surfaceContainerLow};
  color: ${colors.onSurface};
  font-family: ${typography.fontFamily};
`;
const Header = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${spacing.md}px;
  margin-bottom: ${spacing.md}px;
  h2,
  h3,
  h4 {
    margin: 0;
    font-size: ${typography.sizes.md}px;
    font-weight: ${typography.weights.semibold};
    overflow-wrap: anywhere;
  }
  p {
    margin: ${spacing.xs}px 0 0;
    color: ${colors.onSurfaceVariant};
    font-size: ${typography.sizes.xs}px;
    line-height: 1.5;
  }
`;
const Notice = styled.div`
  min-height: 96px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: ${spacing.md}px;
  color: ${colors.onSurfaceVariant};
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  p {
    margin: 0;
  }
  code {
    font-family: ${typography.labelFamily};
    color: ${colors.onSurface};
    overflow-wrap: anywhere;
  }
`;
const Message = styled.div<{ $rule: boolean }>`
  display: grid;
  gap: ${spacing.xs}px;
  ${({ $rule }) =>
    $rule ? `border-left: 3px solid ${colors.error}; padding-left: ${spacing.md}px;` : ''}
`;
/** Lead sentence: what happened. Semibold onSurface so it reads before the detail. */
const Lead = styled.p`
  color: ${colors.onSurface};
  font-weight: ${typography.weights.semibold};
`;
const Basis = styled.p`
  font-size: ${typography.sizes.sm}px;
`;
const RetryButton = styled(Button)`
  @media (max-width: 768px) {
    min-height: 44px;
  }
`;
const AdminDetails = styled.details`
  width: 100%;
  font-size: ${typography.sizes.xs}px;
  summary {
    cursor: pointer;
    color: ${colors.onSurface};
  }
  summary:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
  > div {
    margin-top: ${spacing.sm}px;
    padding: ${spacing.sm}px ${spacing.md}px;
    border: 1px solid ${colors.outlineVariant};
    border-radius: ${radii.sm}px;
    overflow-wrap: anywhere;
  }
  /* A <dl> in adminDetails renders as a two-column label/value grid. */
  dl {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    column-gap: ${spacing.md}px;
    row-gap: ${spacing.xs}px;
    margin: 0;
  }
  dt {
    color: ${colors.onSurfaceVariant};
  }
  dd {
    margin: 0;
    font-family: ${typography.labelFamily};
    color: ${colors.onSurface};
  }
`;
const messages = {
  loading: 'Loading results…',
  empty: 'No results match the selected filters.',
  unavailable: 'Data is not available for this result.',
  error: "We couldn't load this panel.",
};
/** Supporting sentence after the default error lead (not shown when `message` overrides it). */
const errorDetail = "The other panels aren't affected. Try again in a moment.";
export function ResultsPanel({
  title,
  description,
  state = 'ready',
  message,
  action,
  children,
  onRetry,
  className,
  headingLevel = 2,
  basis,
  reference,
  adminDetails,
  announce,
}: ResultsPanelProps) {
  const headingId = useId();
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  const live = announce ?? state !== 'unavailable';
  const role = live ? (state === 'error' ? 'alert' : 'status') : undefined;
  const showBasis = basis && (state === 'unavailable' || state === 'empty');
  return (
    <Root className={className} aria-labelledby={headingId} aria-busy={state === 'loading'}>
      <Header>
        <div>
          <Heading id={headingId}>{title}</Heading>
          {description && <p>{description}</p>}
        </div>
        {action}
      </Header>
      {state === 'ready' ? (
        children
      ) : (
        <Notice>
          <Message role={role} $rule={state === 'error'}>
            {state === 'error' || state === 'unavailable' ? (
              <Lead>{message ?? messages[state]}</Lead>
            ) : (
              <p>{message ?? messages[state]}</p>
            )}
            {state === 'error' && !message && <p>{errorDetail}</p>}
            {showBasis && <Basis>{basis}</Basis>}
            {state === 'error' && reference && (
              <p>
                If this keeps happening, contact support and give reference <code>{reference}</code>
                .
              </p>
            )}
          </Message>
          {state === 'error' && onRetry && (
            <RetryButton type="button" variant="outline" onClick={onRetry}>
              Try again
            </RetryButton>
          )}
          {state === 'error' && adminDetails && (
            <AdminDetails>
              <summary>Technical details (admins only)</summary>
              <div>{adminDetails}</div>
            </AdminDetails>
          )}
        </Notice>
      )}
    </Root>
  );
}
export default ResultsPanel;
