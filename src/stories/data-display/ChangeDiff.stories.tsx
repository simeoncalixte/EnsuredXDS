import React, { useState } from 'react';
import { cssVariables, xdsThemes } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing } from '../../tokens.js';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from '@storybook/test';
import ChangeDiff, {
  type ChangeDiffItem,
  type ChangeDiffProps,
} from '../../components/ChangeDiff.js';

const changes: ChangeDiffItem[] = [
  {
    id: 'seam',
    path: 'Form',
    section: 'Form structure',
    kind: 'seam',
    label: 'Northwind template v1 → v2',
    detail: 'Fields are identified by their canonical paths, never matched by guesswork.',
  },
  {
    id: 'added',
    path: 'Statement of values › Fire protection survey',
    section: 'Form structure',
    kind: 'added',
    label: 'Fire protection survey',
    after: 'Section added',
    changedIn: { version: 'v3', actor: 'Synthetic broker', actorType: 'user' },
  },
  {
    id: 'value',
    path: 'Statement of values › Location 2 › Building 1 › Building value',
    section: 'Statement of values',
    kind: 'value',
    label: 'Building value',
    before: { amount: '17900000.00', currency: 'USD' },
    after: { amount: '18400000.00', currency: 'USD' },
    changedIn: { version: 'v5', actor: 'Synthetic underwriter', actorType: 'user' },
  },
  {
    id: 'detached',
    path: 'Statement of values › Location 2 › Building 1 › Protection 1 › Sprinkler percentage',
    section: 'Statement of values',
    kind: 'removed',
    label: 'Sprinkler percentage',
    before: '85 %',
    detached: true,
    changedIn: { version: 'v3', actor: 'Synthetic broker', actorType: 'user' },
  },
  {
    id: 'moved',
    path: 'Statement of values › Locations › Protections',
    section: 'Form structure',
    kind: 'moved',
    label: 'Protections',
    before: 'Buildings',
    after: 'Locations',
  },
];
const proposals: ChangeDiffItem[] = [
  {
    id: 'p1',
    path: 'Loss history',
    kind: 'added',
    label: 'Prior losses',
    opNumber: 1,
    opName: 'addSection',
    detail: 'Add a repeatable section for prior losses.',
    effect: 'Existing answers are unchanged.',
    rationale: 'The supplied schedule lists prior losses.',
    evidence: {
      label: 'Synthetic loss schedule',
      href: '#synthetic-evidence',
      page: 2,
      quote: 'Prior losses for five years',
    },
    provenance: { actor: 'ai', proposalId: 'P-0192', opIndex: 0 },
  },
  {
    id: 'p2',
    path: 'Locations › Buildings',
    kind: 'shape',
    label: 'Building details',
    opNumber: 2,
    opName: 'updateSection',
    provenance: { actor: 'ai', proposalId: 'P-0192', opIndex: 1 },
  },
  {
    id: 'refused',
    path: 'Locations › Buildings › Construction class',
    kind: 'removed',
    label: 'Construction class',
    opNumber: 3,
    opName: 'removeField',
    disabledReason: 'Protected field: required for rating.',
    provenance: { actor: 'ai', proposalId: 'P-0192', opIndex: 2 },
  },
];
const meta = {
  title: 'Data Display/Change diff',
  component: ChangeDiff,
  args: { changes, fromLabel: 'v2 · template v1', toLabel: 'v5 · template v2' },
} satisfies Meta<typeof ChangeDiff>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Comparison: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('USD 17900000.00')).toBeVisible();
    await expect(c.getByText('+USD 500000.00 · increase')).toBeVisible();
    await expect(c.getByText('REMOVED FROM FORM · DETACHED')).toBeVisible();
    await expect(c.getByRole('article', { name: 'Sprinkler percentage' })).toHaveTextContent(
      'Value kept (detached) · 85 %',
    );
    await expect(c.getAllByRole('article')).toHaveLength(5);
    await expect(c.getByText(changes[3].path)).toBeVisible();
    await expect(c.getByText('MOVED')).toBeVisible();
  },
};
const selection = fn();
function ProposalHarness(args: ChangeDiffProps) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <ChangeDiff
      {...args}
      selectedIds={ids}
      onSelectionChange={(next) => {
        setIds(next);
        selection(next);
      }}
    />
  );
}
export const ProposalSelection: Story = {
  args: { changes: proposals, layout: 'summary', selectable: true },
  render: (args) => <ProposalHarness {...args} />,
  beforeEach: () => {
    selection.mockClear();
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement),
      first = c.getByRole('checkbox', { name: 'Select Prior losses' });
    await expect(first).not.toBeChecked();
    const refused = c.getByRole('checkbox', { name: 'Select Construction class' });
    await expect(refused).toBeDisabled();
    await expect(refused).toHaveAccessibleDescription('Protected field: required for rating.');
    first.focus();
    await userEvent.keyboard(' ');
    await expect(selection).toHaveBeenLastCalledWith(['p1']);
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Building details' }));
    await expect(selection).toHaveBeenLastCalledWith(['p1', 'p2']);
    await userEvent.click(first);
    await expect(selection).toHaveBeenLastCalledWith(['p2']);
    await expect(c.getByRole('link', { name: 'Synthetic loss schedule' })).toHaveAttribute(
      'href',
      '#synthetic-evidence',
    );
  },
};
export const RefusedSelectionIsNeverEmitted: Story = {
  args: {
    changes: proposals,
    selectable: true,
    selectedIds: ['refused', 'missing'],
    onSelectionChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('checkbox', { name: 'Select Construction class' })).not.toBeChecked();
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Prior losses' }));
    await expect(args.onSelectionChange).toHaveBeenCalledWith(['p1']);
  },
};
export const AcceptedAI: Story = {
  args: {
    changes: [
      {
        ...proposals[0],
        provenance: {
          actor: 'ai',
          proposalId: 'P-0192',
          acceptedBy: 'Synthetic reviewer',
          acceptedAt: '2026-12-05T09:30:00-05:00',
        },
      },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/Accepted by Synthetic reviewer/),
    ).toHaveTextContent('2026-12-05 14:30:00.000 UTC');
  },
};
export const ExactMoney: Story = {
  args: {
    changes: [
      {
        ...changes[2],
        before: { amount: '9007199254740993.00000001', currency: 'USD' },
        after: { amount: '9007199254740993.00000002', currency: 'USD' },
      },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('+USD 0.00000001 · increase')).toBeVisible();
  },
};
export const DifferentCurrency: Story = {
  args: { changes: [{ ...changes[2], after: { amount: '18400000.00', currency: 'EUR' } }] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('No delta: currencies differ. No currency conversion.'),
    ).toBeVisible();
  },
};
export const Inline: Story = { args: { layout: 'inline' }, play: Comparison.play };
export const GroupByKind: Story = {
  args: { groupBy: 'kind' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: /^CHANGED/ })).toBeVisible();
  },
};
export const LongCollapsedGroup: Story = {
  args: {
    changes: Array.from({ length: 25 }, (_, i) => ({
      ...changes[2],
      id: `v${i}`,
      label: `Building ${i + 1}`,
    })),
    collapseAfter: 20,
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement),
      button = c.getByRole('button', { name: /Statement of values/ });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    button.focus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getAllByRole('article')).toHaveLength(25);
    await userEvent.click(button);
    await expect(c.queryAllByRole('article')).toHaveLength(0);
  },
};
export const Empty: Story = {
  args: { changes: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('No changes.');
  },
};
export const Loading: Story = {
  args: { loading: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('status')).toHaveTextContent('Loading changes');
    await expect(c.queryAllByRole('article')).toHaveLength(0);
  },
};
function RetryHarness(args: ChangeDiffProps) {
  const [failed, setFailed] = useState(true);
  return (
    <ChangeDiff
      {...args}
      error={failed ? 'Changes could not be loaded.' : undefined}
      onRetry={() => setFailed(false)}
    />
  );
}
export const FailureRetry: Story = {
  render: (args) => <RetryHarness {...args} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('alert')).toBeVisible();
    await expect(c.queryAllByRole('article')).toHaveLength(0);
    await userEvent.click(c.getByRole('button', { name: 'Retry' }));
    await expect(c.getAllByRole('article')).toHaveLength(5);
  },
};

export const LightComparison: Story = {
  render: (args) => (
    <div
      style={
        {
          ...cssVariables(xdsThemes.light),
          background: colors.surface,
          color: colors.onSurface,
          padding: spacing.md,
        } as React.CSSProperties
      }
    >
      <ChangeDiff {...args} />
    </div>
  ),
  play: Comparison.play,
};
