import React, { useId, useState } from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, typography } from '../tokens.js';
import { Button } from './Button.js';
import Checkbox from './Checkbox.js';
import CollapsibleSection from './CollapsibleSection.js';

export type ChangeDiffActor = 'user' | 'ai' | 'system';
/** Decimal strings are required: a JS number cannot prove exact monetary precision. */
export type ChangeDiffMoney = { amount: string; currency: string };
export type ChangeDiffValue = string | number | boolean | null | ChangeDiffMoney;
export type ChangeDiffItem = {
  id: string;
  /** Full canonical path supplied by the server; never inferred or shortened. */
  path: string;
  label: string;
  section?: string;
  kind: 'value' | 'added' | 'removed' | 'moved' | 'shape' | 'seam';
  before?: ChangeDiffValue;
  after?: ChangeDiffValue;
  detached?: boolean;
  changedIn?: { version: string; actor: string; actorType: ChangeDiffActor };
  provenance?: {
    actor: ChangeDiffActor;
    proposalId?: string;
    opIndex?: number;
    acceptedBy?: string;
    /** ISO timestamp with explicit offset or Z. Rendered in UTC, independent of browser zone. */
    acceptedAt?: string;
  };
  opNumber?: number;
  opName?: string;
  title?: string;
  detail?: string;
  effect?: string;
  rationale?: React.ReactNode;
  evidence?: { label: string; href?: string; page?: string | number; quote?: string };
  selectable?: boolean;
  disabledReason?: string;
};
export type ChangeDiffProps = {
  changes: ChangeDiffItem[];
  layout?: 'summary' | 'side-by-side' | 'inline';
  fromLabel?: string;
  toLabel?: string;
  groupBy?: 'section' | 'kind';
  selectable?: boolean;
  /** Controlled selection, empty by default; refused operations can never be selected. */
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  formatValue?: (path: string, value: ChangeDiffValue) => React.ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyMessage?: string;
  /** Collapse long groups initially, without hiding their change count. */
  collapseAfter?: number;
  label?: string;
  className?: string;
};

const decimal = /^-?\d+(?:\.\d+)?$/;
export function isChangeDiffMoney(value: unknown): value is ChangeDiffMoney {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ChangeDiffMoney>;
  return (
    typeof v.amount === 'string' &&
    decimal.test(v.amount) &&
    typeof v.currency === 'string' &&
    /^[A-Z]{3}$/.test(v.currency)
  );
}
/** Arbitrary precision subtraction, retaining the greater stored decimal scale. No FX. */
export function changeDiffDelta(before: ChangeDiffMoney, after: ChangeDiffMoney): string | null {
  if (!isChangeDiffMoney(before) || !isChangeDiffMoney(after) || before.currency !== after.currency)
    return null;
  const scale = Math.max(
    before.amount.split('.')[1]?.length ?? 0,
    after.amount.split('.')[1]?.length ?? 0,
  );
  const integer = (value: string) => {
    const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
    return BigInt(whole + fraction.padEnd(scale, '0')) * (value.startsWith('-') ? -1n : 1n);
  };
  const delta = integer(after.amount) - integer(before.amount);
  const digits = (delta < 0n ? -delta : delta).toString().padStart(scale + 1, '0');
  const amount = scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits;
  return `${delta > 0n ? '+' : delta < 0n ? '−' : '='}${before.currency} ${amount} · ${delta > 0n ? 'increase' : delta < 0n ? 'decrease' : 'unchanged'}`;
}

const Root = styled.section`
  color: ${colors.onSurface};
  font-family: ${typography.fontFamily};
  min-width: 0;
  display: grid;
  gap: ${spacing.md}px;
  overflow-wrap: anywhere;
`;
const GroupBody = styled.div`
  padding: ${spacing.md}px;
  min-width: 0;
`;
const Entry = styled.article`
  padding: ${spacing.md}px 0;
  border-bottom: 1px solid ${colors.outlineVariant};
  min-width: 0;
  display: grid;
  gap: ${spacing.sm}px;
  &:last-child {
    border-bottom: 0;
  }
`;
const Heading = styled.h3`
  margin: 0;
  font-size: ${typography.sizes.md}px;
`;
const Text = styled.p`
  margin: 0;
  white-space: pre-wrap;
`;
const Muted = styled(Text)`
  color: ${colors.onSurfaceVariant};
  font-size: ${typography.sizes.sm}px;
`;
const Marker = styled.span`
  font-size: ${typography.sizes.sm}px;
  font-weight: 700;
  letter-spacing: 0.04em;
`;
const Values = styled.div<{ $inline: boolean }>`
  display: grid;
  grid-template-columns: ${({ $inline }) => ($inline ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)')};
  gap: ${spacing.md}px;
  min-width: 0;
  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
`;
const Value = styled.div`
  min-width: 0;
  white-space: pre-wrap;
  font-variant-numeric: tabular-nums;
`;
const Seam = styled(Entry)`
  border-block: 1px dashed ${colors.outlineVariant};
`;
const Warning = styled(Text)`
  font-weight: 600;
`;
const Evidence = styled.a`
  color: ${colors.primary};
  overflow-wrap: anywhere;
`;
const MARKERS = {
  value: 'CHANGED',
  added: 'ADDED',
  removed: 'REMOVED',
  moved: 'MOVED',
  shape: 'SHAPE CHANGED',
  seam: 'FORM CHANGED',
};
const actorLabel = (actor: ChangeDiffActor) =>
  actor === 'ai' ? 'AI-proposed' : actor === 'system' ? 'System' : 'User';
function safeHref(href?: string) {
  if (!href) return undefined;
  try {
    const url = new URL(href, 'https://relative.invalid');
    return ['https:', 'http:'].includes(url.protocol) ? href : undefined;
  } catch {
    return undefined;
  }
}
function acceptedTime(value?: string) {
  if (!value || !/(Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
function defaultValue(value: ChangeDiffValue): React.ReactNode {
  if (value === null) return 'Not provided';
  if (isChangeDiffMoney(value)) return `${value.currency} ${value.amount}`;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
function DiffGroup({
  title,
  items,
  collapseAfter,
  children,
}: {
  title: string;
  items: ChangeDiffItem[];
  collapseAfter: number;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(items.length > collapseAfter);
  return (
    <CollapsibleSection
      title={title}
      count={items.length}
      collapsed={collapsed}
      onToggle={() => setCollapsed(!collapsed)}
    >
      <GroupBody>{children}</GroupBody>
    </CollapsibleSection>
  );
}

export function ChangeDiff({
  changes,
  layout = 'side-by-side',
  fromLabel = 'Before',
  toLabel = 'After',
  groupBy = 'section',
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  formatValue = (_path, value) => defaultValue(value),
  loading = false,
  error,
  onRetry,
  emptyMessage = 'No changes.',
  collapseAfter = 20,
  label = 'Changes',
  className,
}: ChangeDiffProps) {
  const baseId = useId();
  if (loading)
    return (
      <Root aria-label={label} className={className} aria-busy="true">
        <Text role="status">Loading changes…</Text>
      </Root>
    );
  if (error)
    return (
      <Root aria-label={label} className={className}>
        <Text role="alert">{error}</Text>
        {onRetry && <Button onClick={onRetry}>Retry</Button>}
      </Root>
    );
  if (!changes.length)
    return (
      <Root aria-label={label} className={className}>
        <Text role="status">{emptyMessage}</Text>
      </Root>
    );
  const groups = new Map<string, ChangeDiffItem[]>();
  changes.forEach((item) => {
    const key = groupBy === 'kind' ? MARKERS[item.kind] : item.section || 'Changes';
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  const eligible = changes
    .filter(
      (item) => (item.selectable ?? selectable) && !item.disabledReason && item.kind !== 'seam',
    )
    .map((item) => item.id);
  return (
    <Root aria-label={label} className={className}>
      {[...groups].map(([title, items]) => (
        <DiffGroup key={title} title={title} items={items} collapseAfter={collapseAfter}>
          {items.map((item) => {
            const reasonId = `${baseId}-${encodeURIComponent(item.id)}-reason`;
            const titleId = `${baseId}-${encodeURIComponent(item.id)}-title`;
            const Container = item.kind === 'seam' ? Seam : Entry;
            const time = acceptedTime(item.provenance?.acceptedAt);
            const money = isChangeDiffMoney(item.before) && isChangeDiffMoney(item.after);
            const delta = money
              ? changeDiffDelta(item.before as ChangeDiffMoney, item.after as ChangeDiffMoney)
              : null;
            const href = safeHref(item.evidence?.href);
            return (
              <Container key={item.id} aria-labelledby={titleId}>
                <Marker>
                  {item.detached && item.kind === 'removed'
                    ? 'REMOVED FROM FORM'
                    : MARKERS[item.kind]}
                  {item.detached ? ' · DETACHED' : ''}
                </Marker>
                <Heading id={titleId}>
                  {item.opNumber !== undefined ? `${item.opNumber}. ` : ''}
                  {item.title ?? item.label}
                </Heading>
                <Muted>{item.path}</Muted>
                {item.opName && <code>{item.opName}</code>}
                {(item.selectable ?? selectable) && item.kind !== 'seam' && (
                  <Checkbox
                    label={`Select ${item.title ?? item.label}`}
                    checked={eligible.includes(item.id) && selectedIds.includes(item.id)}
                    disabled={Boolean(item.disabledReason) || !onSelectionChange}
                    aria-describedby={item.disabledReason ? reasonId : undefined}
                    onChange={(event) => {
                      if (!onSelectionChange || !eligible.includes(item.id)) return;
                      const next = selectedIds.filter(
                        (id) => eligible.includes(id) && id !== item.id,
                      );
                      onSelectionChange(
                        event.target.checked
                          ? [...new Set([...next, item.id])]
                          : [...new Set(next)],
                      );
                    }}
                  />
                )}
                {item.disabledReason && <Text id={reasonId}>{item.disabledReason}</Text>}
                {item.detail && <Text>{item.detail}</Text>}
                {(item.before !== undefined || item.after !== undefined) && (
                  <Values $inline={layout === 'inline' || layout === 'summary'}>
                    <Value>
                      <Muted>{fromLabel}</Muted>
                      {item.before === undefined ? (
                        'Not present'
                      ) : (
                        <del>{formatValue(item.path, item.before)}</del>
                      )}
                    </Value>
                    <Value>
                      <Muted>{toLabel}</Muted>
                      {item.detached ? (
                        <>
                          <strong>Value kept (detached) · </strong>
                          {formatValue(item.path, item.after ?? item.before ?? null)}
                        </>
                      ) : item.after === undefined ? (
                        'Not present'
                      ) : (
                        formatValue(item.path, item.after)
                      )}
                    </Value>
                  </Values>
                )}
                {delta && !item.detached && <Text>{delta}</Text>}
                {money && !delta && (
                  <Text>No delta: currencies differ. No currency conversion.</Text>
                )}
                {item.detached && (
                  <Warning>Detached, not deleted. Earlier versions keep their values.</Warning>
                )}
                {item.changedIn && (
                  <Muted>
                    Changed in {item.changedIn.version} · {item.changedIn.actor} ·{' '}
                    {actorLabel(item.changedIn.actorType)}
                  </Muted>
                )}
                {item.provenance && (
                  <Muted>
                    {actorLabel(item.provenance.actor)}
                    {item.provenance.proposalId ? ` · ${item.provenance.proposalId}` : ''}
                    {item.provenance.acceptedBy
                      ? ` · Accepted by ${item.provenance.acceptedBy}`
                      : ''}
                    {time && (
                      <>
                        {' '}
                        · <time dateTime={time}>{time.replace('T', ' ').replace('Z', ' UTC')}</time>
                      </>
                    )}
                  </Muted>
                )}
                {item.effect && <Text>{item.effect}</Text>}
                {item.rationale && <Text>Rationale: {item.rationale}</Text>}
                {item.evidence && (
                  <blockquote>
                    <Text>
                      {href ? (
                        <Evidence href={href}>{item.evidence.label}</Evidence>
                      ) : (
                        item.evidence.label
                      )}
                      {item.evidence.page !== undefined ? ` · Page ${item.evidence.page}` : ''}
                    </Text>
                    {item.evidence.quote && <Text>“{item.evidence.quote}”</Text>}
                  </blockquote>
                )}
              </Container>
            );
          })}
        </DiffGroup>
      ))}
    </Root>
  );
}
export default ChangeDiff;
