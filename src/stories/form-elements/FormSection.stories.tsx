import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import FormSection from '../../components/FormSection.js';
import type { FormSectionProps } from '../../components/FormSection.js';
import { FormField } from '../../components/FormField.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

/**
 * xds.form-section (AIN-256 part 2, design docs design/AIN-256 decision 12, frame
 * field-group-form-section-1440). A single, non-repeatable part of a form: a collapsible
 * heading with a text status. Stories: Open (h3, complete), CollapsedWithIssues,
 * Light, Nested (h2 → h3), Focus from a validation-summary link, NoStatus, Narrow375.
 */
const meta: Meta<typeof FormSection> = {
  id: 'xds-form-section',
  title: 'Form Elements/FormSection',
  component: FormSection,
  parameters: { viewport: { viewports: storyViewports } },
  argTypes: {
    headingLevel: { control: 'inline-radio', options: [2, 3, 4] },
    collapsed: { control: 'boolean' },
    status: { control: 'object' },
    description: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof FormSection>;

function ThemeFrame({
  theme,
  maxWidth = 960,
  children,
}: React.PropsWithChildren<{ theme: XdsThemeName; maxWidth?: number }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        fontFamily: typography.fontFamily,
        padding: spacing.lg,
        boxSizing: 'border-box',
        maxWidth,
      }}
    >
      {children}
    </div>
  );
}

const themed = (theme: XdsThemeName, maxWidth?: number) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme} maxWidth={maxWidth}>
      <StoryFn />
    </ThemeFrame>
  ),
];

/** Story-local stateful wrapper; the component itself is controlled. */
function Stateful({
  initialCollapsed = false,
  ...rest
}: Omit<FormSectionProps, 'collapsed' | 'onToggle'> & { initialCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  return <FormSection {...rest} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />;
}

const twoColumns: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: spacing.md,
  alignItems: 'start',
};

function OccupancyFields() {
  return (
    <div style={twoColumns}>
      <FormField
        id="occupancy-primary"
        label="Primary occupancy (required)"
        defaultValue="Warehouse — general"
      />
      <FormField id="occupancy-hours" label="Hours of operation" defaultValue="24/7" />
    </div>
  );
}

function LossHistoryFields() {
  return (
    <div style={twoColumns}>
      <FormField
        id="loss-2024-paid"
        label="2024 paid losses (USD)"
        inputMode="decimal"
        error="Enter the paid amount, or 0 if there were no losses."
      />
      <FormField
        id="loss-2023-paid"
        label="2023 paid losses (USD)"
        inputMode="decimal"
        error="Enter the paid amount, or 0 if there were no losses."
      />
    </div>
  );
}

const heading = (canvas: ReturnType<typeof within>, name: string, level: number) =>
  canvas.getByRole('heading', { name, level });

export const Open: Story = {
  name: 'Open (h3, complete)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Stateful
      id="occupancy"
      title="Occupancy"
      description="Single sub-section (not repeatable). Its values sit under occupancy."
      headingLevel={3}
      status="complete"
    >
      <OccupancyFields />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Occupancy' });
    await expect(heading(canvas, 'Occupancy', 3)).toBeInTheDocument();
    const toggle = canvas.getByRole('button', { name: 'Occupancy' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAccessibleDescription('Complete');
    await expect(group).toHaveAccessibleDescription(
      'Single sub-section (not repeatable). Its values sit under occupancy.',
    );
    await expect(canvas.getByLabelText('Primary occupancy (required)')).toBeVisible();
    // Status sits on the right of the header at 1280.
    const status = canvasElement.querySelector('#occupancy-status') as HTMLElement;
    const toggleBox = toggle.getBoundingClientRect();
    await expect(status.getBoundingClientRect().left).toBeGreaterThan(toggleBox.right);
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(1280);
  },
};

export const CollapsedWithIssues: Story = {
  name: 'Collapsed with issues',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Stateful
      id="loss-history"
      title="Loss history"
      description="Five years of losses for this location."
      headingLevel={3}
      status={{ issues: 2, summary: '5 rows' }}
      initialCollapsed
    >
      <LossHistoryFields />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Loss history' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // The status is read with the toggle and stays visible while collapsed.
    await expect(toggle).toHaveAccessibleDescription(/2 issues\s*5 rows/);
    await expect(canvas.getByText('2 issues')).toBeVisible();
    // Body is mounted (fields keep their ids) but hidden.
    const body = canvasElement.querySelector('#loss-history-body') as HTMLElement;
    await expect(body).not.toBeVisible();
    await expect(canvasElement.querySelector('#loss-2024-paid')).not.toBeNull();
    // Keyboard: Tab to the toggle, Enter opens, Space closes.
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByLabelText('2024 paid losses (USD)')).toBeVisible();
    await userEvent.keyboard(' ');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(body).not.toBeVisible();
  },
};

export const Light: Story = {
  name: 'Light theme',
  decorators: themed('light'),
  parameters: storyViewport(1280),
  render: () => (
    <div style={{ display: 'grid', gap: spacing.md }}>
      <Stateful
        id="occupancy-light"
        title="Occupancy"
        description="Single sub-section (not repeatable)."
        headingLevel={3}
        status="complete"
      >
        <OccupancyFields />
      </Stateful>
      <Stateful
        id="loss-history-light"
        title="Loss history"
        description="Five years of losses for this location."
        headingLevel={3}
        status={{ issues: 1, summary: '5 rows' }}
        initialCollapsed
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByText('1 issue')).toBeVisible();
    await expect(canvas.getAllByRole('group')).toHaveLength(2);
  },
};

export const Nested: Story = {
  name: 'Nested (h2 → h3)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Stateful
      id="risk"
      title="Risk details"
      description="Everything about the insured location."
      headingLevel={2}
      status={{ issues: 2 }}
    >
      <div style={{ display: 'grid', gap: spacing.md }}>
        <Stateful id="risk-occupancy" title="Occupancy" headingLevel={3} status="complete">
          <OccupancyFields />
        </Stateful>
        <Stateful
          id="risk-loss-history"
          title="Loss history"
          headingLevel={3}
          status={{ issues: 2, summary: '5 rows' }}
        >
          <LossHistoryFields />
        </Stateful>
      </div>
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(heading(canvas, 'Risk details', 2)).toBeInTheDocument();
    await expect(heading(canvas, 'Occupancy', 3)).toBeInTheDocument();
    await expect(heading(canvas, 'Loss history', 3)).toBeInTheDocument();
    // Collapsing the parent hides both children but leaves them mounted.
    await userEvent.click(canvas.getByRole('button', { name: 'Risk details' }));
    await expect(canvas.queryByRole('heading', { name: 'Occupancy' })).toBeNull();
    await expect(canvasElement.querySelector('#risk-occupancy')).not.toBeNull();
  },
};

/**
 * A validation summary outside the section: activating a link expands the section that
 * holds the error and focuses the field. The body is mounted while collapsed, so the
 * field exists to focus as soon as the section opens.
 */
// 24 px tall targets with spacing (WCAG 2.5.8).
const summaryLink: React.CSSProperties = {
  display: 'inline-block',
  minHeight: 24,
  lineHeight: '24px',
  color: colors.primary,
};

function SummaryAndSection() {
  const [collapsed, setCollapsed] = useState(true);
  const goTo = (fieldId: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setCollapsed(false);
    requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
  };
  return (
    <div style={{ display: 'grid', gap: spacing.md }}>
      <div role="region" aria-label="2 issues to fix">
        <p style={{ margin: 0, fontWeight: typography.weights.semibold }}>2 issues to fix</p>
        <ul
          style={{
            margin: `${spacing.xs}px 0 0`,
            paddingLeft: spacing.lg,
            display: 'grid',
            gap: spacing.sm,
          }}
        >
          <li>
            <a href="#loss-2024-paid" onClick={goTo('loss-2024-paid')} style={summaryLink}>
              Loss history › 2024 paid losses
            </a>
          </li>
          <li>
            <a href="#loss-2023-paid" onClick={goTo('loss-2023-paid')} style={summaryLink}>
              Loss history › 2023 paid losses
            </a>
          </li>
        </ul>
      </div>
      <FormSection
        id="loss-history"
        title="Loss history"
        description="Five years of losses for this location."
        headingLevel={3}
        status={{ issues: 2, summary: '5 rows' }}
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
      >
        <LossHistoryFields />
      </FormSection>
    </div>
  );
}

export const FocusFromValidationSummary: Story = {
  name: 'Validation-summary link expands and focuses',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <SummaryAndSection />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Loss history' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(canvas.getByRole('link', { name: 'Loss history › 2023 paid losses' }));
    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'true'));
    const field = canvas.getByLabelText('2023 paid losses (USD)');
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field).toHaveAttribute('aria-invalid', 'true');
  },
};

export const NoStatus: Story = {
  name: 'No status yet (empty section)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Stateful id="notes" title="Underwriter notes" headingLevel={3}>
      <p style={{ margin: 0, color: colors.text.secondary, fontSize: typography.sizes.sm }}>
        No fields in this section yet.
      </p>
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Underwriter notes' });
    await expect(toggle).not.toHaveAttribute('aria-describedby');
    await expect(canvas.getByRole('group')).not.toHaveAttribute('aria-describedby');
  },
};

export const Narrow375: Story = {
  name: 'Narrow (375)',
  decorators: themed('dark', 375),
  parameters: storyViewport(375),
  render: () => (
    <Stateful
      id="loss-history-narrow"
      title="Loss history"
      description="Five years of losses for this location."
      headingLevel={3}
      status={{ issues: 2, summary: '5 rows' }}
    >
      <LossHistoryFields />
    </Stateful>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Loss history' });
    // 44 px touch target at ≤768.
    await expect(toggle.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // The status drops under the title instead of squeezing it.
    const status = canvasElement.querySelector('#loss-history-narrow-status') as HTMLElement;
    await expect(status.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      toggle.getBoundingClientRect().bottom,
    );
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};
