import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { fn, within, userEvent, expect, waitFor } from '@storybook/test';
import FormContents, {
  type FormContentsGroup,
  type FormContentsItem,
} from '../../components/FormContents.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';

const viewports = {
  xds375: { name: '375 px', styles: { width: '375px', height: '812px' }, type: 'mobile' },
  xds768: { name: '768 px', styles: { width: '768px', height: '1024px' }, type: 'tablet' },
  xds1440: { name: '1440 px', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
};

/** Northwind Logistics, commercial property submission, form v2: 6 sections, 1 nested. */
const northwind: FormContentsItem[] = [
  { id: 'insured', label: 'Insured', href: '#insured', status: { kind: 'complete' } },
  {
    id: 'locations',
    label: 'Locations',
    href: '#locations',
    status: { kind: 'complete' },
    children: [
      {
        id: 'location-1',
        label: 'Warehouse, Newark NJ',
        href: '#location-1',
        status: { kind: 'complete' },
      },
      {
        id: 'location-2',
        label: 'Depot, Allentown PA',
        href: '#location-2',
        status: { kind: 'text', text: 'Optional' },
      },
    ],
  },
  { id: 'coverages', label: 'Coverages', href: '#coverages', status: { kind: 'complete' } },
  {
    id: 'limits',
    label: 'Limits and deductibles',
    href: '#limits',
    status: { kind: 'complete' },
  },
  { id: 'loss-history', label: 'Loss history', href: '#loss-history' },
  {
    id: 'attachments',
    label: 'Attachments',
    href: '#attachments',
    status: { kind: 'text', text: 'Optional' },
  },
];

const withIssues: FormContentsItem[] = northwind.map((item) =>
  item.id === 'coverages'
    ? { ...item, status: { kind: 'issues', count: 2 } }
    : item.id === 'loss-history'
      ? { ...item, status: { kind: 'issues', count: 1 } }
      : item,
);

// Design (AIN-252 region 3): a change entry's second line is the field's location in the form,
// because the old value sits beside the field itself ("Changed · was …"). Detached values are one
// entry that links to the detached-values panel; `count` keeps the real number in the title and summary.
const groups: FormContentsGroup[] = [
  {
    id: 'changes',
    title: 'Changes in this edit',
    summaryLabel: { one: 'change', other: 'changes' },
    items: [
      {
        id: 'chg-deductible',
        label: 'Deductible',
        detail: 'Limits and deductibles',
        href: '#limits',
      },
      {
        id: 'chg-tiv',
        label: 'Total insured value',
        detail: 'Location 2 › Building 1',
        href: '#location-2',
      },
      {
        id: 'chg-sprinklers',
        label: 'Sprinklered',
        detail: 'Location 1 › Building 1',
        href: '#location-1',
      },
    ],
  },
  {
    id: 'detached',
    title: 'Not in this form',
    count: 2,
    summaryLabel: { one: 'detached value', other: 'detached values' },
    items: [
      {
        id: 'detached-values',
        label: 'No longer in this form · 2 values',
        href: '#detached-values',
      },
    ],
  },
  { id: 'empty', title: 'Referral notes', items: [] },
];

const meta: Meta<typeof FormContents> = {
  id: 'xds-form-contents',
  title: 'Navigation/FormContents',
  component: FormContents,
  parameters: { viewport: { viewports }, layout: 'fullscreen' },
  argTypes: {
    compact: { control: 'inline-radio', options: ['auto', true, false] },
    loading: { control: 'boolean' },
    currentId: { control: 'text' },
  },
  args: {
    label: 'Form contents',
    heading: 'Contents · form v2',
    items: northwind,
    currentId: 'coverages',
    onNavigate: fn(),
    compact: false,
    stickyTop: null,
  },
};

export default meta;
type Story = StoryObj<typeof FormContents>;

function ThemeFrame({
  theme,
  width = 280,
  children,
}: React.PropsWithChildren<{ theme: XdsThemeName; width?: number | string }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        padding: spacing.lg,
        boxSizing: 'border-box',
        minHeight: '100vh',
      }}
    >
      <div style={{ width, maxWidth: '100%' }}>{children}</div>
    </div>
  );
}

const themed = (theme: XdsThemeName, width?: number | string) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme} width={width}>
      <StoryFn />
    </ThemeFrame>
  ),
];

/** Default: Northwind shape, 6 sections with one nested level, "Coverages" in view. */
export const Default: Story = {
  name: 'Default · Northwind shape',
  decorators: themed('dark'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'Form contents' });
    await expect(within(nav).getByRole('heading', { level: 2 })).toHaveTextContent(
      'Contents · form v2',
    );
    const lists = nav.querySelectorAll('ol');
    await expect(lists.length).toBe(2);
    await expect(within(nav).getAllByRole('link')).toHaveLength(8);
    const current = within(nav).getByRole('link', { name: /Coverages/ });
    await expect(current).toHaveAttribute('aria-current', 'location');
    await expect(within(nav).getByRole('link', { name: /Insured/ })).not.toHaveAttribute(
      'aria-current',
    );
    await expect(within(nav).getByRole('link', { name: /Insured/ })).toHaveTextContent(
      'Insured✓ Complete',
    );
    // The compact toggle is not rendered as a control in full mode.
    await expect(within(nav).queryByRole('button')).toBeNull();
    // D2: the rail heading uses the same overline style as the group titles.
    const headingStyle = getComputedStyle(within(nav).getByRole('heading', { level: 2 }));
    await expect(headingStyle.textTransform).toBe('uppercase');
    await expect(headingStyle.fontSize).toBe(`${typography.sizes.xs}px`);
    // D3: a 1 px rail down the section list; the current item's 3 px rule sits on it.
    await expect(getComputedStyle(lists[0]).borderLeftWidth).toBe('1px');
    await expect(getComputedStyle(current).boxShadow).toMatch(/3px 0px 0px 0px inset/);
    await expect(current.getBoundingClientRect().left).toBeLessThan(
      lists[0].getBoundingClientRect().left + 1,
    );
    // D4: about 32 px rows on desktop, never below the 32 px target.
    for (const link of within(nav).getAllByRole('link')) {
      const h = link.getBoundingClientRect().height;
      await expect(h).toBeGreaterThanOrEqual(32);
      await expect(h).toBeLessThanOrEqual(34);
    }
  },
};

export const LightTheme: Story = {
  name: 'Light theme',
  decorators: themed('light'),
};

/** Sections with issues: "● N issues" in danger text, singular and plural. */
export const WithIssues: Story = {
  name: 'With issues',
  decorators: themed('dark'),
  args: { items: withIssues },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: /Coverages/ })).toHaveTextContent('2 issues');
    await expect(canvas.getByRole('link', { name: /Loss history/ })).toHaveTextContent('1 issue');
    await expect(canvas.getByRole('link', { name: /Loss history/ })).not.toHaveTextContent(
      '1 issues',
    );
  },
};

export const WithIssuesLight: Story = {
  name: 'With issues · light',
  decorators: themed('light'),
  args: { items: withIssues },
};

/** Change and detached-value groups with counts. The empty "Referral notes" group is hidden. */
export const WithGroups: Story = {
  name: 'Change and detached groups',
  decorators: themed('dark'),
  args: { items: withIssues, groups, currentId: 'limits' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('region', { name: 'Changes in this edit · 3' }),
    ).toBeInTheDocument();
    await expect(canvas.getByRole('region', { name: 'Not in this form · 2' })).toBeInTheDocument();
    await expect(canvas.queryByText(/Referral notes/)).toBeNull();
    await expect(canvas.getByRole('heading', { level: 3, name: /Changes in this edit/ })).toBe(
      canvas.getByText('Changes in this edit · 3'),
    );
    // D5: change entries show the field's location; detached values are one entry with count 2.
    await expect(canvas.getByRole('link', { name: /Total insured value/ })).toHaveTextContent(
      'Location 2 › Building 1',
    );
    const notInForm = canvas.getByRole('region', { name: 'Not in this form · 2' });
    await expect(within(notInForm).getAllByRole('link')).toHaveLength(1);
    // D3: each group list has the same 1 px rail.
    for (const list of canvasElement.querySelectorAll('section ol')) {
      await expect(getComputedStyle(list).borderLeftWidth).toBe('1px');
    }
  },
};

export const WithGroupsLight: Story = {
  name: 'Change and detached groups · light',
  decorators: themed('light'),
  args: { items: withIssues, groups, currentId: 'limits' },
};

/** Activating a link calls onNavigate and moves focus to the target section. */
export const NavigateAndFocus: Story = {
  name: 'Navigate · focuses target',
  decorators: themed('dark', '100%'),
  render: function Render(args) {
    const [current, setCurrent] = useState(args.currentId);
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.lg }}>
        <div style={{ flex: '1 1 260px', maxWidth: 360, minWidth: 0 }}>
          <FormContents
            {...args}
            stickyTop={spacing.md}
            currentId={current}
            onNavigate={(id) => {
              setCurrent(id);
              args.onNavigate?.(id);
            }}
          />
        </div>
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          {northwind.map((s) => (
            <section
              key={s.id}
              id={s.id}
              aria-labelledby={`${s.id}-h`}
              style={{ minHeight: 280, scrollMarginTop: spacing.md }}
            >
              <h2 id={`${s.id}-h`} style={{ fontSize: typography.sizes.lg, margin: 0 }}>
                {s.label}
              </h2>
            </section>
          ))}
        </div>
      </div>
    );
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: /Loss history/ });
    await userEvent.click(link);
    await expect(args.onNavigate).toHaveBeenCalledWith('loss-history');
    const target = canvasElement.ownerDocument.getElementById('loss-history')!;
    await waitFor(() => expect(target).toHaveFocus());
    await expect(target).toHaveAttribute('tabindex', '-1');
    await expect(canvas.getByRole('link', { name: /Loss history/ })).toHaveAttribute(
      'aria-current',
      'location',
    );
  },
};

/** Compact, collapsed: one 44 px disclosure button with section, issue and change counts. */
export const CompactCollapsed: Story = {
  name: 'Compact · collapsed',
  decorators: themed('dark', '100%'),
  args: { items: withIssues, groups, compact: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', {
      name: 'Contents · 6 sections · 3 issues · 3 changes · 2 detached values',
    });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // D1: two parts. The issues segment uses the error tone of the list's "● N issues".
    const [labelPart, countsPart] = Array.from(toggle.children) as HTMLElement[];
    await expect(labelPart).toHaveTextContent(/^Contents · 6 sections$/);
    const issues = toggle.querySelector<HTMLElement>('[data-part="summary-issues"]')!;
    await expect(issues).toHaveTextContent('● 3 issues');
    const issueRow = canvas.queryByRole('link', { name: /Coverages/ });
    await expect(issueRow).toBeNull();
    await expect(getComputedStyle(issues).color).not.toBe(getComputedStyle(labelPart).color);
    // Each segment stays on one line; at narrow widths the counts wrap to their own line as a unit.
    for (const seg of Array.from(countsPart.children).filter((el) => el.textContent?.trim())) {
      if (seg.getAttribute('aria-hidden') === 'true') continue;
      await expect(getComputedStyle(seg).whiteSpace).toBe('nowrap');
    }
    await expect(countsPart.textContent).toMatch(/3 changes · 2 detached values▾$/);
    await expect(canvas.queryByRole('link', { name: /Coverages/ })).toBeNull();
  },
};

/** Compact, expanded: links are 44 px; choosing one collapses the panel. */
export const CompactExpanded: Story = {
  name: 'Compact · expanded',
  decorators: themed('dark', '100%'),
  args: { items: withIssues, groups, compact: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: /^Contents · 6 sections/ });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const panel = canvasElement.ownerDocument.getElementById(toggle.getAttribute('aria-controls')!);
    await expect(panel).toBeVisible();
    const link = canvas.getByRole('link', { name: /Coverages/ });
    await expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await userEvent.keyboard('{Tab}');
    await expect(canvas.getByRole('link', { name: /^Insured/ })).toHaveFocus();
    await userEvent.click(link);
    await expect(args.onNavigate).toHaveBeenCalledWith('coverages');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  },
};

export const CompactExpandedLight: Story = {
  name: 'Compact · expanded · light',
  decorators: themed('light', '100%'),
  args: { items: withIssues, groups, compact: true },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Contents/ }));
  },
};

/** Auto mode at 375 px: the viewport is under 1024 px, so the rail is a disclosure. */
export const AutoNarrow: Story = {
  name: 'Auto · 375 px',
  decorators: themed('dark', '100%'),
  args: { items: withIssues, groups, compact: 'auto' },
  parameters: { viewport: { defaultViewport: 'xds375' } },
};

/** Loading: skeleton items, aria-busy on the list, screen-reader text. */
export const Loading: Story = {
  name: 'Loading',
  decorators: themed('dark'),
  args: { loading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'Form contents' });
    await expect(nav.querySelector('ol')).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByText('Loading contents')).toBeInTheDocument();
    await expect(canvas.queryAllByRole('link')).toHaveLength(0);
  },
};

/** Empty shape: no sections yet. The heading and landmark stay. */
export const Empty: Story = {
  name: 'Empty · no sections',
  decorators: themed('dark'),
  args: { items: [], currentId: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('navigation', { name: 'Form contents' })).toBeInTheDocument();
    await expect(canvas.queryAllByRole('link')).toHaveLength(0);
  },
};

// AIN-753: groups-only mode, for forms whose sections are picked from a tab row (AIN-635 / AIN-754).
const railGroups = (filled: boolean): FormContentsGroup[] => [
  {
    id: 'changes',
    title: 'Changes in this edit',
    summaryLabel: { one: 'change', other: 'changes' },
    emptyText: 'No changes yet',
    items: filled ? groups[0].items.slice(0, 2) : [],
  },
  {
    id: 'detached',
    title: 'Not in this form',
    count: 1,
    summaryLabel: { one: 'detached value', other: 'detached values' },
    items: filled ? groups[1].items : [],
  },
];

/** Groups-only, nothing edited: "Changes in this edit" stays with plain "No changes yet"; "Not in this form" is hidden. */
export const GroupsOnlyAllEmpty: Story = {
  name: 'Groups only · all empty',
  decorators: themed('dark'),
  args: { mode: 'groups', items: undefined, groups: railGroups(false) },
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Form contents' });
    await expect(nav.querySelector('ol')).toBeNull();
    await expect(within(nav).getByRole('heading', { level: 3 })).toHaveTextContent(
      'Changes in this edit',
    );
    await expect(within(nav).getByText('No changes yet')).toBeInTheDocument();
    await expect(within(nav).queryByText('Not in this form')).toBeNull();
    await expect(within(nav).queryAllByRole('link')).toHaveLength(0);
    await expect(nav).not.toHaveTextContent(/sections/);
  },
};

export const GroupsOnlyAllEmptyLight: Story = {
  ...GroupsOnlyAllEmpty,
  name: 'Groups only · all empty · light',
  decorators: themed('light'),
};

/** Some empty: with `emptyText` stays visible, without it is hidden. */
export const GroupsOnlySomeEmpty: Story = {
  name: 'Groups only · some empty',
  decorators: themed('dark'),
  args: {
    mode: 'groups',
    groups: [
      ...railGroups(false),
      { id: 'notes', title: 'Referral notes', items: [] },
      {
        id: 'flags',
        title: 'Flags',
        emptyText: 'None raised',
        items: [],
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Form contents' });
    await expect(within(nav).getByText('None raised')).toBeInTheDocument();
    await expect(within(nav).getByText('No changes yet')).toBeInTheDocument();
    await expect(within(nav).queryByText('Referral notes')).toBeNull();
    await expect(within(nav).queryAllByRole('link')).toHaveLength(0);
  },
};

/** All filled: counts in group titles, links in tab order, no section list. */
export const GroupsOnlyFilled: Story = {
  name: 'Groups only · all filled',
  decorators: themed('dark'),
  args: { mode: 'groups', groups: railGroups(true) },
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Form contents' });
    await expect(within(nav).getByText('Changes in this edit · 2')).toBeInTheDocument();
    await expect(within(nav).getAllByRole('link')).toHaveLength(3);
    await userEvent.tab();
    await expect(within(nav).getAllByRole('link')[0]).toHaveFocus();
  },
};

export const GroupsOnlyFilledLight: Story = {
  ...GroupsOnlyFilled,
  name: 'Groups only · all filled · light',
  decorators: themed('light'),
};

export const GroupsOnlyLoading: Story = {
  name: 'Groups only · loading',
  decorators: themed('dark'),
  args: { mode: 'groups', groups: railGroups(false), loading: true },
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Form contents' });
    await expect(nav.querySelector('ol')).toHaveAttribute('aria-busy', 'true');
    await expect(within(nav).queryByText('No changes yet')).toBeNull();
  },
};

/** Compact, all groups empty: the summary reads just "Contents". */
export const GroupsOnlyCompactEmpty: Story = {
  name: 'Groups only · compact · all empty',
  decorators: themed('dark', '100%'),
  args: { mode: 'groups', groups: railGroups(false), compact: true },
  parameters: { viewport: { defaultViewport: 'xds375' } },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', { name: 'Contents' });
    await expect(toggle).not.toHaveTextContent(/section/);
    await userEvent.click(toggle);
    await expect(within(canvasElement).getByText('No changes yet')).toBeVisible();
  },
};

/** Compact, filled: counts only non-empty groups. */
export const GroupsOnlyCompactFilled: Story = {
  name: 'Groups only · compact · filled',
  decorators: themed('dark', '100%'),
  args: { mode: 'groups', groups: railGroups(true), compact: true },
  parameters: { viewport: { defaultViewport: 'xds375' } },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', {
      name: 'Contents · 2 changes · 1 detached value',
    });
    await expect(toggle).not.toHaveTextContent(/section/);
  },
};

export const GroupsOnlyCompactFilledLight: Story = {
  ...GroupsOnlyCompactFilled,
  name: 'Groups only · compact · filled · light',
  decorators: themed('light', '100%'),
};
