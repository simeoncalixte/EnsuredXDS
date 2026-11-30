import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect } from '@storybook/test';
import DataTable, { type DataTableColumn } from '../../components/DataTable.js';
import Badge from '../../components/Badge.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';
import registry from '@simeoncalixte/ensured-xds/schema/component-registry.json';

/**
 * Docs entry for `schema/component-registry.json` (AIN-430).
 * `summary` is the user-facing palette copy. `description` stays the AI shape
 * generator's note and is shown here only so reviewers can compare the two.
 */
interface RegistryEntry {
  id: string;
  version: number;
  description: string;
  formAllowed?: boolean;
  summary?: string;
  placement?: 'any' | 'topLevelOnly';
  placementReason?: string;
}

const entries = registry.components as RegistryEntry[];
const formAllowed = entries.filter((entry) => entry.formAllowed === true);
const placementRules = entries.filter((entry) => (entry.placement ?? 'any') !== 'any');

// Palette copy is user-facing text, so show it in the body face rather than the table's data face.
const copy: React.CSSProperties = { fontFamily: typography.fontFamily };

const muted: React.CSSProperties = {
  color: colors.onSurfaceVariant,
  fontSize: typography.sizes.sm,
};

const columns: DataTableColumn<RegistryEntry>[] = [
  {
    key: 'id',
    header: 'Component',
    render: (entry) => (
      <span>
        <code>{entry.id}</code> <span style={muted}>v{entry.version}</span>
      </span>
    ),
  },
  {
    key: 'summary',
    header: 'Summary (palette copy)',
    render: (entry) =>
      entry.summary ? (
        <span style={copy}>{entry.summary}</span>
      ) : (
        <span style={muted}>No summary</span>
      ),
  },
  {
    key: 'placement',
    header: 'Placement',
    render: (entry) =>
      entry.placement === 'topLevelOnly' ? (
        <span style={{ display: 'grid', gap: spacing.xs }}>
          <span>
            <Badge variant="neutral">Top level only</Badge>
          </span>
          <span style={{ ...muted, ...copy }}>{entry.placementReason}</span>
        </span>
      ) : (
        <span style={copy}>Anywhere{entry.placement ? '' : ' (default)'}</span>
      ),
  },
  {
    key: 'description',
    header: 'Generator note (description)',
    render: (entry) => <span style={muted}>{entry.description}</span>,
  },
];

const Page: React.FC<{ title: string; intro: string; rows: RegistryEntry[]; empty: string }> = ({
  title,
  intro,
  rows,
  empty,
}) => (
  <div
    style={{
      padding: spacing.lg,
      background: colors.surface,
      color: colors.onSurface,
      minHeight: '100vh',
    }}
  >
    <h2 style={{ marginTop: 0 }}>{title}</h2>
    <p style={{ ...muted, maxWidth: 720 }}>{intro}</p>
    <DataTable<RegistryEntry>
      caption={title}
      captionHidden
      columns={columns}
      data={rows}
      rowKey={(entry) => entry.id}
      emptyText={empty}
      stacked
    />
  </div>
);

const meta: Meta = {
  id: 'xds-foundations-component-registry',
  title: 'Foundations/Component registry',
  parameters: { layout: 'fullscreen' },
};

export default meta;

type Story = StoryObj;

export const FormAllowed: Story = {
  name: 'Form-allowed components',
  render: () => (
    <Page
      title="Form-allowed components"
      intro="Registry entries with formAllowed: true. The shape editor palette shows the summary to users. The AI shape generator keeps reading description."
      rows={formAllowed}
      empty="No registry entry is marked formAllowed, so there is no palette copy to show."
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Form-allowed components' });
    const rows = within(table).getAllByRole('row').slice(1);
    await expect(rows.length).toBe(formAllowed.length);
    await expect(formAllowed.length).toBeGreaterThan(0);
    for (const entry of formAllowed) {
      await expect(entry.summary).toBeTruthy();
      await expect(within(table).getByText(entry.summary as string)).toBeInTheDocument();
    }
    await expect(within(table).queryByText('No summary')).not.toBeInTheDocument();
    await expect(
      within(table).getByText(
        'Coverage belongs to the whole submission, so it can only sit at the top level of the form.',
      ),
    ).toBeInTheDocument();
  },
};

export const PlacementRules: Story = {
  name: 'Placement rules',
  render: () => (
    <Page
      title="Placement rules"
      intro="Entries whose placement is not the default 'any'. A consumer lists these as disabled, with 'Top level only' and the reason, when the target is below the top level."
      rows={placementRules}
      empty="No registry entry restricts its placement."
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Placement rules' });
    await expect(within(table).getByText('xds.requested-coverage')).toBeInTheDocument();
    await expect(within(table).getAllByText('Top level only').length).toBe(placementRules.length);
  },
};
