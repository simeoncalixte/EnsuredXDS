import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import Badge, {
  type XdsBadgeEmphasis,
  type XdsBadgeVariant,
  SUBMISSION_SYSTEM_STATUSES,
  QUOTE_LIFECYCLE_STATUSES,
  QUOTE_STATUS_UNAVAILABLE_LABEL,
  quoteStatusPresentation,
  statusPresentation,
  statusTone,
} from '../../components/Badge.js';
import { expectStoryViewport, storyViewport, type StoryViewportWidth } from '../viewport.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';

const meta: Meta<typeof Badge> = {
  id: 'xds-badge',
  title: 'Feedback/Badge',
  component: Badge,
  args: {
    variant: 'surface',
    dot: false,
    children: 'Badge',
  },
};

export default meta;

type Story = StoryObj<typeof Badge>;

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>{children}</div>
);

// Original (backward-compatible) variants.
export const Variants: Story = {
  render: () => (
    <Row>
      <Badge variant="primary">Bound</Badge>
      <Badge variant="surface">Pending</Badge>
      <Badge variant="secondary">Claim</Badge>
      <Badge variant="tertiary">Historical</Badge>
    </Row>
  ),
};

// New additive semantic tones.
export const Tones: Story = {
  render: () => (
    <Row>
      <Badge variant="success">Success</Badge>
      <Badge variant="warning">Warning</Badge>
      <Badge variant="danger">Danger</Badge>
      <Badge variant="info">Info</Badge>
      <Badge variant="neutral">Neutral</Badge>
    </Row>
  ),
};

// Leading dot variant.
export const WithDot: Story = {
  render: () => (
    <Row>
      <Badge variant="success" dot>
        Active
      </Badge>
      <Badge variant="danger" dot>
        Failed
      </Badge>
      <Badge variant="info" dot>
        Syncing
      </Badge>
    </Row>
  ),
};

// Interaction test: a controlled wrapper cycles tone + toggles the dot,
// and we assert the resulting DOM reflects the change.
const tones: XdsBadgeVariant[] = ['success', 'warning', 'danger', 'info', 'neutral'];

const InteractiveBadge: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [dot, setDot] = useState(false);
  const variant = tones[index];
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <span data-testid="badge-host">
        <Badge variant={variant} dot={dot}>
          {variant}
        </Badge>
      </span>
      <button type="button" onClick={() => setIndex((i) => (i + 1) % tones.length)}>
        Next tone
      </button>
      <button type="button" onClick={() => setDot((d) => !d)}>
        Toggle dot
      </button>
    </div>
  );
};

export const Interactive: Story = {
  render: () => <InteractiveBadge />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const host = canvas.getByTestId('badge-host');
    expect(host).toHaveTextContent(/success/i);

    // Cycle the tone forward.
    await userEvent.click(canvas.getByRole('button', { name: 'Next tone' }));
    expect(host).toHaveTextContent(/warning/i);

    // Toggle the leading dot on; an aria-hidden dot span should appear.
    expect(host.querySelector('[aria-hidden="true"]')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Toggle dot' }));
    expect(host.querySelector('[aria-hidden="true"]')).not.toBeNull();
  },
};

// ---------------------------------------------------------------------------
// AIN-281: statusTone() and the Archived variant (submission list and Kanban).
// ---------------------------------------------------------------------------

function ThemeFrame({ theme, children }: React.PropsWithChildren<{ theme: XdsThemeName }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        padding: 24,
        boxSizing: 'border-box',
        maxWidth: '100%',
      }}
    >
      {children}
    </div>
  );
}

/** Illustrative labels as an org might show them. Board statuses are org-defined. */
const statusLabels: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  modeling: 'Modeling',
  priced: 'Priced',
  approved: 'Approved',
  rejected: 'Declined',
  quoted: 'Quoted',
  bound: 'Bound',
};
const boardStatuses = ['Awaiting loss runs', 'Broker follow-up'];

const SubmissionStatusRow: React.FC = () => (
  <div style={{ display: 'grid', gap: 16 }}>
    <Row>
      {SUBMISSION_SYSTEM_STATUSES.map((status) => (
        <span key={status} data-status={status}>
          <Badge variant={statusTone(status)}>{statusLabels[status]}</Badge>
        </span>
      ))}
    </Row>
    <Row>
      {boardStatuses.map((status) => (
        <span key={status} data-status={status}>
          <Badge variant={statusTone(status)}>{status}</Badge>
        </span>
      ))}
      <span data-status="archived-row">
        <Badge variant={statusTone('bound')}>Bound</Badge> <Badge variant="archived" />
      </span>
    </Row>
  </div>
);

const expectedTones: Record<string, XdsBadgeVariant> = {
  draft: 'neutral',
  submitted: 'info',
  modeling: 'info',
  priced: 'info',
  approved: 'primary',
  rejected: 'danger',
  quoted: 'primary',
  bound: 'success',
};

const submissionStatusesPlay: Story['play'] = async ({ canvasElement }) => {
  for (const status of SUBMISSION_SYSTEM_STATUSES) {
    const badge = canvasElement.querySelector(`[data-status="${status}"] [data-xds-variant]`);
    expect(badge).not.toBeNull();
    expect(badge?.getAttribute('data-xds-variant')).toBe(expectedTones[status]);
    // Text is always visible; tone is never the only signal.
    expect(badge).toHaveTextContent(statusLabels[status]);
  }
  for (const status of boardStatuses) {
    const badge = canvasElement.querySelector(`[data-status="${status}"] [data-xds-variant]`);
    expect(badge?.getAttribute('data-xds-variant')).toBe('surface');
  }
  const archived = canvasElement.querySelector(
    '[data-status="archived-row"] [data-xds-variant="archived"]',
  );
  expect(archived).toHaveTextContent('Archived');
  expect(archived?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
};

export const SubmissionStatusesDark: Story = {
  name: 'Submission statuses (statusTone) · dark',
  render: () => (
    <ThemeFrame theme="dark">
      <SubmissionStatusRow />
    </ThemeFrame>
  ),
  play: submissionStatusesPlay,
};

export const SubmissionStatusesLight: Story = {
  name: 'Submission statuses (statusTone) · light',
  render: () => (
    <ThemeFrame theme="light">
      <SubmissionStatusRow />
    </ThemeFrame>
  ),
  play: submissionStatusesPlay,
};

export const Archived: Story = {
  render: () => (
    <Row>
      <Badge variant="archived" />
      <Badge variant="archived">Archived 20 Nov 2026</Badge>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText('Archived')).toBeInTheDocument();
    expect(canvas.getByText('Archived 20 Nov 2026')).toBeInTheDocument();
    const icons = canvasElement.querySelectorAll('[data-xds-variant="archived"] svg');
    expect(icons).toHaveLength(2);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  },
};

// ---------------------------------------------------------------------------
// AIN-362: statusPresentation() and the Badge emphasis / icon props.
// statusTone() is unchanged. statusPresentation(s).tone === statusTone(s) except
// approved → success and quoted → warning (PM decision 11154).
// ---------------------------------------------------------------------------

const emphases: XdsBadgeEmphasis[] = ['outline', 'tint', 'solid'];
const allStatuses = [...SUBMISSION_SYSTEM_STATUSES, ...boardStatuses];
const labelFor = (status: string) => statusLabels[status] ?? status;

const PresentationRow: React.FC = () => (
  <ul
    aria-label="Submission statuses"
    style={{ display: 'flex', gap: 12, flexWrap: 'wrap', listStyle: 'none', margin: 0, padding: 0 }}
  >
    {allStatuses.map((status) => {
      const { tone, emphasis, icon } = statusPresentation(status);
      return (
        <li key={status} data-status={status}>
          <Badge variant={tone} emphasis={emphasis} icon={icon}>
            {labelFor(status)}
          </Badge>
        </li>
      );
    })}
  </ul>
);

/** Every status at every emphasis level, so each level can be checked for contrast. */
const EmphasisMatrix: React.FC = () => (
  <div style={{ display: 'grid', gap: 12 }}>
    {emphases.map((emphasis) => (
      <section key={emphasis} aria-label={`${emphasis} emphasis`} data-emphasis-row={emphasis}>
        <Row>
          {allStatuses.map((status) => {
            const { tone, icon } = statusPresentation(status);
            return (
              <Badge key={status} variant={tone} emphasis={emphasis} icon={icon}>
                {labelFor(status)}
              </Badge>
            );
          })}
        </Row>
      </section>
    ))}
  </div>
);

const expectedIcons: Record<string, string | null> = {
  draft: null,
  submitted: null,
  modeling: null,
  priced: null,
  quoted: 'arrowUpRight',
  approved: 'check',
  rejected: 'cross',
  bound: 'dot',
};

const presentationPlay = async (canvasElement: HTMLElement) => {
  for (const status of allStatuses) {
    const badge = canvasElement.querySelector(`[data-status="${status}"] [data-xds-variant]`);
    expect(badge).not.toBeNull();
    const p = statusPresentation(status);
    expect(badge?.getAttribute('data-xds-variant')).toBe(p.tone);
    expect(badge?.getAttribute('data-xds-emphasis')).toBe(p.emphasis);
    // The label is always visible text; the icon is decorative only.
    expect(badge).toHaveTextContent(labelFor(status));
    const icon = badge?.querySelector('[data-xds-icon]');
    expect(icon?.getAttribute('data-xds-icon') ?? null).toBe(expectedIcons[status] ?? null);
    if (icon) expect(icon).toHaveAttribute('aria-hidden', 'true');
  }
  // Approved and declined, and bound and submitted, never look alike.
  const look = (s: string) => {
    const el = canvasElement.querySelector(`[data-status="${s}"] [data-xds-variant]`)!;
    const cs = getComputedStyle(el);
    return [cs.backgroundColor, el.querySelector('[data-xds-icon]')?.getAttribute('data-xds-icon')];
  };
  expect(look('approved')).not.toEqual(look('rejected'));
  // AC2b: approved and quoted have a different computed fill from declined.
  const fill = (s: string) =>
    getComputedStyle(canvasElement.querySelector(`[data-status="${s}"] [data-xds-variant]`)!)
      .backgroundColor;
  expect(fill('approved')).not.toBe(fill('rejected'));
  expect(fill('quoted')).not.toBe(fill('rejected'));
  expect(look('bound')).not.toEqual(look('submitted'));
};

const presentation = (theme: XdsThemeName, width: StoryViewportWidth): Story => ({
  name: `Status presentation · ${theme} · ${width} px`,
  parameters: storyViewport(width),
  render: () => (
    <ThemeFrame theme={theme}>
      <div style={{ display: 'grid', gap: 24 }}>
        <PresentationRow />
        <EmphasisMatrix />
      </div>
    </ThemeFrame>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    await presentationPlay(canvasElement);
    // The badge row wraps instead of overflowing at phone width.
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    for (const emphasis of emphases)
      expect(
        canvasElement.querySelectorAll(
          `[data-emphasis-row="${emphasis}"] [data-xds-emphasis="${emphasis}"]`,
        ),
      ).toHaveLength(allStatuses.length);
  },
});

export const StatusPresentationDark1280 = presentation('dark', 1280);
export const StatusPresentationLight1280 = presentation('light', 1280);
export const StatusPresentationDark375 = presentation('dark', 375);
export const StatusPresentationLight375 = presentation('light', 375);

export const EmphasisLevels: Story = {
  name: 'Emphasis levels (outline / tint / solid)',
  render: () => (
    <div style={{ display: 'grid', gap: 12 }}>
      {emphases.map((emphasis) => (
        <Row key={emphasis}>
          {tones.map((tone) => (
            <Badge key={tone} variant={tone} emphasis={emphasis}>
              {`${tone} ${emphasis}`}
            </Badge>
          ))}
          <Badge variant="primary" emphasis={emphasis}>{`primary ${emphasis}`}</Badge>
        </Row>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Default (no emphasis) badges render without the attribute; set levels render with it.
    expect(canvasElement.querySelectorAll('[data-xds-emphasis]')).toHaveLength(
      emphases.length * (tones.length + 1),
    );
  },
};

// ---------------------------------------------------------------------------
// AIN-478 (from AIN-460): quoteStatusPresentation() for quote lifecycle statuses.
// Accepted is success + tint + check, never the primary (accent) or danger family.
// The caller appends the version (" · v{n}") to the label.
// ---------------------------------------------------------------------------

/** A synthetic status that the quote service might send but XDS doesn't know. */
const UNKNOWN_QUOTE_STATUS = 'pending_broker_ack';
const quoteStatuses = [...QUOTE_LIFECYCLE_STATUSES, UNKNOWN_QUOTE_STATUS];

const expectedQuoteIcons: Record<string, string | null> = {
  sent: 'arrowUpRight',
  accepted: 'check',
};

/** Design Review 11838: sent is info (not warning); failed is danger with no ✕. */
const expectedQuoteTones: Record<string, string> = {
  sent: 'info',
  failed: 'danger',
};

const QuoteStatusList: React.FC = () => (
  <div
    style={{
      background: colors.surfaceLow,
      padding: 16,
      borderRadius: 8,
      display: 'grid',
      gap: 12,
    }}
  >
    <ul
      aria-label="Quote statuses"
      style={{
        display: 'flex',
        gap: 12,
        flexWrap: 'wrap',
        listStyle: 'none',
        margin: 0,
        padding: 0,
      }}
    >
      {quoteStatuses.map((status) => {
        const { tone, emphasis, icon, label } = quoteStatusPresentation(status);
        return (
          <li key={status} data-quote-status={status}>
            <Badge variant={tone} emphasis={emphasis} icon={icon}>
              {`${label} · v3`}
            </Badge>
          </li>
        );
      })}
    </ul>
    {/* Reference tones for the play's "accepted is not accent or error" check; not shown. */}
    <div aria-hidden="true" style={{ display: 'none' }} data-quote-reference>
      <Badge variant="primary" emphasis="tint">
        accent
      </Badge>
      <Badge variant="danger" emphasis="tint">
        error
      </Badge>
    </div>
  </div>
);

const parseRgb = (value: string): number[] => {
  const m = value.match(/[\d.]+/g) ?? [];
  const [r = 0, g = 0, b = 0, a = 1] = m.map(Number);
  return [r, g, b, value.startsWith('rgba') || m.length > 3 ? a : 1];
};
const luminance = ([r, g, b]: number[]) => {
  const lin = [r, g, b].map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return lin[0] * 0.2126 + lin[1] * 0.7152 + lin[2] * 0.0722;
};
const over = (fg: number[], bg: number[]) =>
  [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
const contrastRatio = (a: number[], b: number[]) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const quoteStatusPlay = async (canvasElement: HTMLElement) => {
  const badgeFor = (status: string) =>
    canvasElement.querySelector<HTMLElement>(`[data-quote-status="${status}"] [data-xds-variant]`)!;
  for (const status of QUOTE_LIFECYCLE_STATUSES) {
    const p = quoteStatusPresentation(status);
    const badge = badgeFor(status);
    expect(badge).not.toBeNull();
    expect(badge.getAttribute('data-xds-variant')).toBe(p.tone);
    if (expectedQuoteTones[status])
      expect(badge.getAttribute('data-xds-variant')).toBe(expectedQuoteTones[status]);
    expect(badge.getAttribute('data-xds-emphasis')).toBe(p.emphasis);
    expect(badge).toHaveTextContent(`${p.label} · v3`);
    const icon = badge.querySelector('[data-xds-icon]');
    expect(icon?.getAttribute('data-xds-icon') ?? null).toBe(expectedQuoteIcons[status] ?? null);
    if (icon) expect(icon).toHaveAttribute('aria-hidden', 'true');
  }

  // Accepted is never in the primary (accent) or error family.
  const accepted = badgeFor('accepted');
  expect(['primary', 'danger', 'tertiary']).not.toContain(
    accepted.getAttribute('data-xds-variant'),
  );
  const [accentRef, errorRef] = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-quote-reference] [data-xds-variant]'),
  );
  const ink = (el: HTMLElement) => getComputedStyle(el).color;
  const fill = (el: HTMLElement) => getComputedStyle(el).backgroundColor;
  expect(ink(accepted)).not.toBe(ink(accentRef));
  expect(ink(accepted)).not.toBe(ink(errorRef));
  expect(fill(accepted)).not.toBe(fill(accentRef));
  expect(fill(accepted)).not.toBe(fill(errorRef));

  // Accepted text keeps at least 4.5:1 on its tint over the panel (surfaceLow).
  const panel = parseRgb(getComputedStyle(accepted.closest('ul')!.parentElement!).backgroundColor);
  const tintFill = over(parseRgb(fill(accepted)), panel);
  expect(contrastRatio(parseRgb(ink(accepted)), tintFill)).toBeGreaterThanOrEqual(4.5);

  // An unknown status shows "Status unavailable", never the raw value.
  const unknown = badgeFor(UNKNOWN_QUOTE_STATUS);
  expect(unknown).toHaveTextContent(QUOTE_STATUS_UNAVAILABLE_LABEL);
  expect(unknown.textContent).not.toContain(UNKNOWN_QUOTE_STATUS);
  expect(unknown.getAttribute('data-xds-variant')).toBe('surface');
  expect(unknown.getAttribute('data-xds-emphasis')).toBe('outline');
};

const quoteStatus = (theme: XdsThemeName, width: StoryViewportWidth): Story => ({
  name: `Quote status presentation · ${theme} · ${width} px`,
  parameters: storyViewport(width),
  render: () => (
    <ThemeFrame theme={theme}>
      <QuoteStatusList />
    </ThemeFrame>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    await quoteStatusPlay(canvasElement);
    // The badge row wraps instead of overflowing at phone width.
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
});

export const QuoteStatusPresentationDark1280 = quoteStatus('dark', 1280);
export const QuoteStatusPresentationLight1280 = quoteStatus('light', 1280);
export const QuoteStatusPresentationDark375 = quoteStatus('dark', 375);
export const QuoteStatusPresentationLight375 = quoteStatus('light', 375);
