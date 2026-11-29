import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect } from '@storybook/test';
import FieldGroup from '../../components/FieldGroup.js';
import { FormField } from '../../components/FormField.js';
import Select from '../../components/Select.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

const meta: Meta<typeof FieldGroup> = {
  id: 'xds-field-group',
  title: 'Form Elements/FieldGroup',
  component: FieldGroup,
  parameters: { viewport: { viewports: storyViewports } },
  argTypes: {
    depth: { control: 'inline-radio', options: [1, 2] },
    columns: { control: 'object' },
    readOnly: { control: 'boolean' },
    description: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof FieldGroup>;

function ThemeFrame({
  theme,
  maxWidth = 720,
  children,
}: React.PropsWithChildren<{ theme: XdsThemeName; maxWidth?: number }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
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

// Matches the xds FormField label, so the local select and read-only examples line up with it.
const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 6,
  fontFamily: typography.labelFamily,
  fontSize: typography.sizes.xs,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: colors.outline,
};

function SelectField({
  id,
  label,
  value,
  options,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
}) {
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <Select id={id} defaultValue={value}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </Select>
    </div>
  );
}

/** Read-only value: the label stays a label and the value is plain text. */
function ReadOnlyValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      <div style={{ fontSize: typography.sizes.md, color: colors.text.primary }}>{value}</div>
    </div>
  );
}

const constructionClasses = [
  'Frame (ISO 1)',
  'Joisted masonry (ISO 2)',
  'Non-combustible (ISO 3)',
  'Masonry non-combustible (ISO 4)',
  'Modified fire resistive (ISO 5)',
  'Fire resistive (ISO 6)',
];

function ConstructionGroup({ yearError }: { yearError?: string }) {
  return (
    <FieldGroup
      id="construction"
      legend="Construction"
      description="ISO construction class drives the rating factor."
      columns={[2, 1, 1]}
    >
      <SelectField
        id="construction-class"
        label="Construction class (required)"
        value="Masonry non-combustible (ISO 4)"
        options={constructionClasses}
      />
      <FormField
        id="year-built"
        label="Year built (required)"
        inputMode="numeric"
        required
        error={yearError}
      />
      <FormField id="storeys" label="Storeys (required)" inputMode="numeric" defaultValue="4" />
    </FieldGroup>
  );
}

const describedByResolves = (root: HTMLElement) => {
  for (const element of root.querySelectorAll('[aria-describedby]')) {
    for (const ref of (element.getAttribute('aria-describedby') ?? '').split(/\s+/)) {
      if (ref) expect(root.ownerDocument.getElementById(ref)).not.toBeNull();
    }
  }
};

const sameRow = (elements: HTMLElement[]) =>
  new Set(elements.map((el) => Math.round(el.getBoundingClientRect().top))).size === 1;

/** True when the element's text renders on one line. */
const singleLine = (element: HTMLElement) => {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const tops = new Set(
    [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)),
  );
  return tops.size === 1;
};

/** True when a select's chosen option text fits inside the control without being cut off. */
const selectShowsFullValue = (select: HTMLSelectElement) => {
  const style = getComputedStyle(select);
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return false;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const textWidth = context.measureText(select.selectedOptions[0]?.text ?? '').width;
  const room =
    select.clientWidth -
    parseFloat(style.paddingLeft) -
    // Leave room for the chevron, which sits in the right padding.
    parseFloat(style.paddingRight);
  return textWidth <= room;
};

/** Design 11308 D1: 2 : 1 : 1 tracks, nothing truncated, no label wraps, fields top-aligned. */
const expectWeightedConstructionRow = (canvasElement: HTMLElement, labels: string[]) => {
  const canvas = within(canvasElement);
  const labelElements = labels.map((text) => canvas.getByText(text));
  expect(sameRow(labelElements)).toBe(true);
  for (const label of labelElements) expect(singleLine(label)).toBe(true);
  const cells = labelElements.map((label) => label.parentElement as HTMLElement);
  const [wide, narrowA, narrowB] = cells.map((cell) => cell.getBoundingClientRect().width);
  // 2fr 1fr 1fr with equal gaps: the first track is about twice the others.
  expect(Math.abs(narrowA - narrowB)).toBeLessThanOrEqual(1);
  expect(wide / narrowA).toBeGreaterThan(1.8);
  expect(wide / narrowA).toBeLessThan(2.4);
  // No control spills out of its cell into the next column.
  for (const cell of cells) {
    const cellBox = cell.getBoundingClientRect();
    for (const control of cell.querySelectorAll('input, select, textarea')) {
      expect(Math.round(control.getBoundingClientRect().right)).toBeLessThanOrEqual(
        Math.round(cellBox.right),
      );
    }
  }
};

/** Default: a group with a description, 2 : 1 : 1 columns and a field error on Year built. */
export const DefaultWithError: Story = {
  name: 'Default · field error · dark 1280',
  decorators: themed('dark', 960),
  parameters: storyViewport(1280),
  render: () => (
    <ConstructionGroup yearError="Year built is required. Enter the year construction finished." />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Construction' });
    expect(group.tagName).toBe('FIELDSET');
    expect(group).toHaveAccessibleDescription('ISO construction class drives the rating factor.');
    expect(group.querySelector('legend')).toHaveTextContent('Construction');
    expect(group).toHaveAttribute('data-xds-depth', '1');
    expect(group).not.toHaveAttribute('data-xds-readonly');

    const year = canvas.getByLabelText('Year built (required)');
    expect(year).toHaveAttribute('aria-invalid', 'true');
    expect(year).toHaveAccessibleDescription(
      'Year built is required. Enter the year construction finished.',
    );
    describedByResolves(canvasElement);

    // 2 : 1 : 1 columns at a wide container: the three labels sit on one row, unwrapped.
    expectWeightedConstructionRow(canvasElement, [
      'Construction class (required)',
      'Year built (required)',
      'Storeys (required)',
    ]);
    const select = canvas.getByLabelText('Construction class (required)') as HTMLSelectElement;
    expect(select.value).toBe('Masonry non-combustible (ISO 4)');
    expect(selectShowsFullValue(select)).toBe(true);
    // align-items: start: the error under Year built doesn't move Storeys.
    const storeys = canvas.getByLabelText('Storeys (required)');
    expect(Math.round(storeys.getBoundingClientRect().top)).toBe(
      Math.round(year.getBoundingClientRect().top),
    );
    expect(sameRow([select, year, storeys])).toBe(true);
  },
};

export const DefaultLight: Story = {
  name: 'Default · field error · light 1280',
  decorators: themed('light', 960),
  parameters: storyViewport(1280),
  render: () => (
    <ConstructionGroup yearError="Year built is required. Enter the year construction finished." />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    expect(canvas.getByRole('group', { name: 'Construction' })).toBeVisible();
    describedByResolves(canvasElement);
    expectWeightedConstructionRow(canvasElement, [
      'Construction class (required)',
      'Year built (required)',
      'Storeys (required)',
    ]);
    const select = canvas.getByLabelText('Construction class (required)') as HTMLSelectElement;
    expect(selectShowsFullValue(select)).toBe(true);
  },
};

/** Nested: Roof inside Building (2 deep max). Nesting adds no indent; the second rule is enough. */
export const Nested: Story = {
  name: 'Nested · 2 deep · dark 1280',
  decorators: themed('dark', 960),
  parameters: storyViewport(1280),
  render: () => (
    <FieldGroup id="building" legend="Construction" columns={2}>
      <SelectField
        id="nested-construction-class"
        label="Construction class"
        value="Masonry non-combustible (ISO 4)"
        options={constructionClasses}
      />
      <FormField id="nested-storeys" label="Storeys" inputMode="numeric" defaultValue="4" />
      <div style={{ gridColumn: '1 / -1' }}>
        <FieldGroup id="roof" legend="Roof" depth={2} columns={[2, 1, 1]}>
          <SelectField
            id="roof-covering"
            label="Roof covering"
            value="Single-ply membrane"
            options={['Single-ply membrane', 'Built-up', 'Metal', 'Tile', 'Asphalt shingle']}
          />
          <FormField id="roof-age" label="Roof age (years)" inputMode="numeric" defaultValue="9" />
          <FormField
            id="roof-inspected"
            label="Last inspected"
            type="date"
            defaultValue="2026-03-14"
          />
        </FieldGroup>
      </div>
    </FieldGroup>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const outer = canvas.getByRole('group', { name: 'Construction' });
    const inner = canvas.getByRole('group', { name: 'Roof' });
    expect(outer.contains(inner)).toBe(true);
    expect(inner).toHaveAttribute('data-xds-depth', '2');
    // No description: no aria-describedby pointing at a missing id.
    expect(outer).not.toHaveAttribute('aria-describedby');
    expect(inner).not.toHaveAttribute('aria-describedby');
    // Nesting adds no indent.
    const outerLeft = outer.getBoundingClientRect().left;
    const innerLeft = inner.getBoundingClientRect().left;
    expect(Math.round(innerLeft - outerLeft)).toBe(0);
    // Roof uses 2 : 1 : 1 as in the nested frame; no label wraps.
    expectWeightedConstructionRow(inner, ['Roof covering', 'Roof age (years)', 'Last inspected']);
  },
};

/** Read-only: values are text and labels stay labels. The group looks the same. */
export const ReadOnly: Story = {
  name: 'Read-only · dark 1280',
  decorators: themed('dark', 960),
  parameters: storyViewport(1280),
  render: () => (
    <FieldGroup legend="Construction" readOnly columns={[2, 1, 1]}>
      <ReadOnlyValue label="Construction class" value="Masonry non-combustible (ISO 4)" />
      <ReadOnlyValue label="Year built" value="1998" />
      <ReadOnlyValue label="Storeys" value="4" />
    </FieldGroup>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Construction' });
    expect(group).toHaveAttribute('data-xds-readonly', 'true');
    expect(within(group).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(group).queryAllByRole('combobox')).toHaveLength(0);
    expect(canvas.getByText('1998')).toBeVisible();
    expectWeightedConstructionRow(canvasElement, ['Construction class', 'Year built', 'Storeys']);
    expect(singleLine(canvas.getByText('Masonry non-combustible (ISO 4)'))).toBe(true);
  },
};

/** Stacked: no `columns`, so the fields stack in the order given. */
export const Stacked: Story = {
  name: 'Stacked (no columns) · light 1280',
  decorators: themed('light', 480),
  parameters: storyViewport(1280),
  render: () => (
    <FieldGroup legend="Values" description="Values at this location are held in USD.">
      <FormField id="building-value" label="Building value (USD)" inputMode="decimal" />
      <FormField id="contents-value" label="Contents value (USD)" inputMode="decimal" />
    </FieldGroup>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const a = canvas.getByLabelText('Building value (USD)');
    const b = canvas.getByLabelText('Contents value (USD)');
    expect(sameRow([a, b])).toBe(false);
    describedByResolves(canvasElement);
  },
};

/** Narrow: a 3-column group drops to one column below a 640 px container. */
export const Narrow375: Story = {
  name: 'Narrow · one column · dark 375',
  decorators: themed('dark'),
  parameters: storyViewport(375),
  render: () => (
    <ConstructionGroup yearError="Year built is required. Enter the year construction finished." />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    const fields = [
      canvas.getByLabelText('Construction class (required)'),
      canvas.getByLabelText('Year built (required)'),
      canvas.getByLabelText('Storeys (required)'),
    ];
    const tops = fields.map((el) => el.getBoundingClientRect().top);
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};
