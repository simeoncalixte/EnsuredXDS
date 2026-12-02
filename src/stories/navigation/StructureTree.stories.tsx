import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { fn, within, userEvent, expect, waitFor } from '@storybook/test';
import StructureTree, {
  getStructureTreeActionState,
  type StructureTreeNode,
  type StructureTreeProps,
} from '../../components/StructureTree.js';
import { Button } from '../../components/Button.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

const propertyShape: StructureTreeNode[] = [
  {
    id: 'insured',
    kind: 'section',
    label: 'Named insured',
    kindLabel: 'Section',
    children: [
      { id: 'legal-name', kind: 'component', label: 'Legal name', kindLabel: 'Text' },
      { id: 'fein', kind: 'component', label: 'FEIN', kindLabel: 'Text' },
    ],
  },
  {
    id: 'locations',
    kind: 'section',
    label: 'Locations',
    kindLabel: 'List 1–50',
    repeatable: true,
    children: [
      { id: 'address', kind: 'component', label: 'Address', kindLabel: 'Text' },
      {
        id: 'buildings',
        kind: 'subsection',
        label: 'Buildings',
        kindLabel: 'Table',
        repeatable: true,
        children: [
          {
            id: 'tiv',
            kind: 'component',
            label: 'Total insured value',
            kindLabel: 'Currency',
            locked: { reason: 'rating' },
          },
          {
            id: 'construction',
            kind: 'component',
            label: 'Construction class',
            kindLabel: 'Select',
            locked: { reason: 'rating' },
          },
          {
            id: 'sprinklers',
            kind: 'component',
            label: 'Sprinklered',
            kindLabel: 'Yes / No',
            markers: ['ai'],
          },
        ],
      },
    ],
  },
  {
    id: 'loss-history',
    kind: 'section',
    label: 'Loss history',
    kindLabel: 'List 0–10',
    repeatable: true,
    markers: ['new'],
    children: [{ id: 'loss-date', kind: 'component', label: 'Date of loss', kindLabel: 'Date' }],
  },
];

// --- Pure tree edits for the stateful demo (the caller owns the tree in real use). ---

const detach = (
  list: StructureTreeNode[],
  id: string,
): [StructureTreeNode[], StructureTreeNode | null] => {
  let found: StructureTreeNode | null = null;
  const next = list
    .filter((node) => {
      if (node.id === id) {
        found = node;
        return false;
      }
      return true;
    })
    .map((node) => {
      if (found || !node.children) return node;
      const [children, hit] = detach(node.children, id);
      if (hit) found = hit;
      return hit ? { ...node, children } : node;
    });
  return [next, found];
};

const insert = (
  list: StructureTreeNode[],
  parentId: string | null,
  index: number,
  node: StructureTreeNode,
): StructureTreeNode[] => {
  if (parentId === null) {
    const copy = [...list];
    copy.splice(index, 0, node);
    return copy;
  }
  return list.map((n) =>
    n.id === parentId
      ? { ...n, children: insert(n.children ?? [], null, index, node) }
      : n.children
        ? { ...n, children: insert(n.children, parentId, index, node) }
        : n,
  );
};

const parentOf = (
  list: StructureTreeNode[],
  id: string,
  parent: string | null = null,
): string | null | undefined => {
  for (const node of list) {
    if (node.id === id) return parent;
    const hit = node.children ? parentOf(node.children, id, node.id) : undefined;
    if (hit !== undefined) return hit;
  }
  return undefined;
};

let added = 0;

function EditableTree(props: Partial<StructureTreeProps> & { initial?: StructureTreeNode[] }) {
  const { initial = propertyShape, ...rest } = props;
  const [nodes, setNodes] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(rest.selectedId ?? null);
  return (
    <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
      <StructureTree
        label="Commercial property shape"
        {...rest}
        nodes={nodes}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          rest.onSelect?.(id);
        }}
        onReorder={(move) => {
          rest.onReorder?.(move);
          setNodes((current) => {
            const parent = parentOf(current, move.id) ?? null;
            const [without, node] = detach(current, move.id);
            return node ? insert(without, parent, move.index, node) : current;
          });
        }}
        onMove={(move) => {
          rest.onMove?.(move);
          setNodes((current) => {
            const [without, node] = detach(current, move.id);
            if (!node) return current;
            const kind =
              node.kind === 'component' ? 'component' : move.newParentId ? 'subsection' : 'section';
            return insert(without, move.newParentId, move.index, { ...node, kind });
          });
        }}
        onRename={(id, label) => {
          rest.onRename?.(id, label);
          const rename = (list: StructureTreeNode[]): StructureTreeNode[] =>
            list.map((n) =>
              n.id === id
                ? { ...n, label }
                : n.children
                  ? { ...n, children: rename(n.children) }
                  : n,
            );
          setNodes(rename);
        }}
        onRemove={(id) => {
          rest.onRemove?.(id);
          setNodes((current) => detach(current, id)[0]);
          setSelectedId(null);
        }}
        onAddChild={(parentId, kind) => {
          rest.onAddChild?.(parentId, kind);
          added += 1;
          const node: StructureTreeNode = {
            id: `added-${added}`,
            kind,
            label: kind === 'component' ? 'New field' : 'New section',
            markers: ['new'],
          };
          setNodes((current) => insert(current, parentId, Number.MAX_SAFE_INTEGER, node));
        }}
        onLockedAttempt={(id) => rest.onLockedAttempt?.(id)}
      />
      {rest.toolbar === false ? (
        <Inspector
          nodes={nodes}
          selectedId={selectedId}
          maxDepth={rest.maxDepth}
          onAddChild={(parentId, kind) => {
            rest.onAddChild?.(parentId, kind);
            added += 1;
            setNodes((current) =>
              insert(current, parentId, Number.MAX_SAFE_INTEGER, {
                id: `added-${added}`,
                kind,
                label: kind === 'component' ? 'New field' : 'New section',
                markers: ['new'],
              }),
            );
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Stand-in for the AIN-253 inspector: with `toolbar={false}` the page shows the add actions
 * itself and takes their enabled state and reasons from `getStructureTreeActionState`.
 */
function Inspector({
  nodes,
  selectedId,
  maxDepth,
  onAddChild,
}: {
  nodes: StructureTreeNode[];
  selectedId: string | null;
  maxDepth?: number;
  onAddChild: StructureTreeProps['onAddChild'];
}) {
  const state = getStructureTreeActionState(nodes, selectedId, { maxDepth });
  const actions = [
    { key: 'addComponent', kind: 'component', text: 'Add component' },
    { key: 'addSubsection', kind: 'subsection', text: 'Add sub-section' },
  ] as const;
  return (
    <section aria-label="Inspector" style={{ display: 'grid', gap: 8 }}>
      {actions.map(({ key, kind, text }) => {
        const { disabled, reason, targetId } = state[key];
        const reasonId = `inspector-${key}-reason`;
        return (
          <div key={key} style={{ display: 'grid', gap: 4, justifyItems: 'start' }}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-disabled={disabled ? 'true' : undefined}
              aria-describedby={disabled ? reasonId : undefined}
              onClick={() => {
                if (!disabled && targetId) onAddChild?.(targetId, kind);
              }}
            >
              {text}
            </Button>
            {disabled ? (
              <span id={reasonId} style={{ fontSize: 12, color: colors.text.secondary }}>
                {reason}
              </span>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function ThemeFrame({ theme, children }: React.PropsWithChildren<{ theme: XdsThemeName }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        padding: 24,
        minHeight: 520,
        boxSizing: 'border-box',
        maxWidth: '100%',
      }}
    >
      {children}
    </div>
  );
}

const themed = (theme: XdsThemeName) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme}>
      <StoryFn />
    </ThemeFrame>
  ),
];

const meta: Meta<typeof EditableTree> = {
  id: 'xds-structure-tree',
  title: 'Navigation/StructureTree',
  component: EditableTree,
  parameters: { viewport: { viewports: storyViewports } },
  args: {
    maxDepth: 3,
    readOnly: false,
    loading: false,
    onSelect: fn(),
    onMove: fn(),
    onReorder: fn(),
    onRename: fn(),
    onRemove: fn(),
    onAddChild: fn(),
    onLockedAttempt: fn(),
  },
  render: (args) => <EditableTree {...args} />,
};

export default meta;
type Story = StoryObj<typeof EditableTree>;

const tree = (el: HTMLElement) =>
  within(el).getByRole('tree', { name: 'Commercial property shape' });
const item = (el: HTMLElement, name: string) => within(el).getByRole('treeitem', { name });
const announcer = (el: HTMLElement) => el.querySelector('[data-part="announcer"]') as HTMLElement;

/** Nested shape: Locations (repeats 1–50) → Buildings table → fields, with locked and AI-proposed nodes. */
export const Default: Story = {
  decorators: themed('light'),
  play: async ({ canvasElement }) => {
    const t = tree(canvasElement);
    await expect(within(t).getAllByRole('treeitem')).toHaveLength(11);
    const buildings = item(canvasElement, 'Buildings');
    await expect(buildings).toHaveAttribute('aria-level', '2');
    await expect(buildings).toHaveAttribute('aria-expanded', 'true');
    const tiv = item(canvasElement, 'Total insured value');
    await expect(tiv).toHaveAttribute('aria-level', '3');
    await expect(tiv).toHaveAccessibleDescription('Currency Locked: Rating');
    await expect(item(canvasElement, 'Sprinklered')).toHaveAccessibleDescription(
      'Yes / No AI proposed',
    );
    // Exactly one tab stop.
    await expect(t.querySelectorAll('[role="treeitem"][tabindex="0"]')).toHaveLength(1);
    // D1: kind and lock tags sit in a trailing column, right-aligned at every depth.
    const rights = ['Named insured', 'Address', 'Total insured value', 'Date of loss'].map((name) =>
      Math.round(
        item(canvasElement, name).querySelector('[data-part="tags"]')!.getBoundingClientRect()
          .right,
      ),
    );
    await expect(new Set(rights).size).toBe(1);
    // D3: no leading bar on marked rows; the text marker is the cue.
    const marked = item(canvasElement, 'Sprinklered').querySelector('[data-part="row"]')!;
    await expect(getComputedStyle(marked).borderLeftWidth).toBe('0px');
    // D2: a level-3 row draws one guide per ancestor level.
    await expect(getComputedStyle(marked).backgroundImage.match(/linear-gradient/g)).toHaveLength(
      2,
    );
    // D4: each visible reason names the actions it belongs to.
    const reasons = [...canvasElement.querySelectorAll('[data-part="reason"]')].map(
      (el) => el.textContent,
    );
    await expect(reasons).toEqual([
      'Add sub-section and Add component: Select a section first.',
      'Move and Remove: Select a node first.',
    ]);
    await expect(
      within(canvasElement).getByRole('button', { name: 'Move…' }),
    ).toHaveAccessibleDescription('Select a node first.');
    // E1: tags are Inter 11.5 px / 600 in sentence case, not mono caps.
    const kindTag = item(canvasElement, 'Total insured value').querySelector(
      '[data-part="tags"] > span:not([data-part])',
    ) as HTMLElement;
    const tagStyle = getComputedStyle(kindTag);
    await expect(tagStyle.fontFamily).toMatch(/^Inter/);
    await expect(tagStyle.fontSize).toBe('11.5px');
    await expect(tagStyle.fontWeight).toBe('600');
    await expect(tagStyle.textTransform).toBe('none');
    await expect(kindTag).toHaveTextContent('Currency');
    await expect(
      item(canvasElement, 'Total insured value').querySelector('[data-part="locked-tag"]'),
    ).toHaveTextContent('Locked: Rating');
    // E2: AI and New markers sit in the trailing tag column, not after the label.
    for (const [name, text] of [
      ['Sprinklered', 'AI · new'],
      ['Loss history', 'New'],
    ] as const) {
      const row = item(canvasElement, name).querySelector('[data-part="row"]')!;
      const markers = row.querySelector('[data-part="markers"]')!;
      await expect(markers.closest('[data-part="tags"]')).not.toBeNull();
      await expect(markers.textContent).toContain(text);
      // E2 order: kind (and lock) tags come before the markers, which end the trailing cell.
      await expect(markers.nextElementSibling).toBeNull();
      const kind = row.querySelector('[id$="-kind"]');
      if (kind) {
        await expect(
          kind.compareDocumentPosition(markers) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
    }
  },
};

export const Dark: Story = { ...Default, decorators: themed('dark') };

/** Arrow keys move focus and selection; Right/Left expand, collapse and move to the parent. */
export const KeyboardNavigation: Story = {
  name: 'Keyboard · navigate and expand',
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    const insured = item(canvasElement, 'Named insured');
    insured.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(item(canvasElement, 'Legal name')).toHaveFocus();
    await expect(item(canvasElement, 'Legal name')).toHaveAttribute('aria-selected', 'true');
    await expect(args.onSelect).toHaveBeenCalledWith('legal-name');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(insured).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(insured).toHaveAttribute('aria-expanded', 'false');
    await expect(within(canvasElement).queryByRole('treeitem', { name: 'Legal name' })).toBeNull();
    await userEvent.keyboard('{ArrowRight}');
    await expect(insured).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{End}');
    await expect(item(canvasElement, 'Date of loss')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect(insured).toHaveFocus();
    await userEvent.keyboard('l');
    await expect(item(canvasElement, 'Legal name')).toHaveFocus();
  },
};

/** Alt+Down reorders among siblings and announces the new position politely. */
export const KeyboardReorder: Story = {
  name: 'Keyboard · reorder (Alt+Arrow)',
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    item(canvasElement, 'Named insured').focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect(args.onReorder).toHaveBeenCalledWith({ id: 'insured', index: 1 });
    await waitFor(() =>
      expect(item(canvasElement, 'Named insured')).toHaveAttribute('aria-posinset', '2'),
    );
    await waitFor(() => expect(item(canvasElement, 'Named insured')).toHaveFocus());
    await expect(announcer(canvasElement)).toHaveTextContent(
      'Named insured moved to position 2 of 3 in Top level.',
    );
    await expect(announcer(canvasElement)).toHaveAttribute('aria-live', 'polite');
  },
};

/** M opens "Move to"; disabled targets say why; Enter moves the node into another section. */
export const KeyboardMove: Story = {
  name: 'Keyboard · move to another parent (M)',
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    item(canvasElement, 'Date of loss').focus();
    await userEvent.keyboard('m');
    const listbox = await canvas.findByRole('listbox', { name: 'Move Date of loss to' });
    await waitFor(() => expect(listbox).toHaveFocus());
    const top = canvas.getByRole('option', { name: 'Top level' });
    await expect(top).toHaveAttribute('aria-disabled', 'true');
    await expect(top).toHaveAccessibleDescription('Components must sit inside a section.');
    await expect(canvas.getByRole('option', { name: 'Loss history' })).toHaveAccessibleDescription(
      'Already here.',
    );
    const active = listbox.getAttribute('aria-activedescendant');
    await expect(active && document.getElementById(active)).toHaveAccessibleName('Named insured');
    // Move the drop-preview to Buildings and check the tree highlights it as the target.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const buildingsOption = canvas.getByRole('option', { name: 'Buildings' });
    await expect(buildingsOption).toHaveAttribute('aria-selected', 'true');
    await expect(
      item(canvasElement, 'Buildings').querySelector('[data-part="row"]'),
    ).toHaveAttribute('data-move-target', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(args.onMove).toHaveBeenCalledWith({
      id: 'loss-date',
      newParentId: 'buildings',
      index: 3,
    });
    await waitFor(() =>
      expect(item(canvasElement, 'Date of loss')).toHaveAttribute('aria-level', '3'),
    );
    await waitFor(() => expect(item(canvasElement, 'Date of loss')).toHaveFocus());
    await expect(announcer(canvasElement)).toHaveTextContent('Date of loss moved into Buildings.');
  },
};

/** Esc closes "Move to" without moving and returns focus to the node. */
export const MoveCancelled: Story = {
  name: 'Keyboard · move cancelled (Esc)',
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    item(canvasElement, 'Address').focus();
    await userEvent.keyboard('m');
    await canvas.findByRole('listbox');
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await waitFor(() => expect(item(canvasElement, 'Address')).toHaveFocus());
    await expect(args.onMove).not.toHaveBeenCalled();
  },
};

/** Locked node: move, reorder and Delete call `onLockedAttempt`; Move and Remove explain why. */
export const LockedNode: Story = {
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    item(canvasElement, 'Total insured value').focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Delete}');
    await expect(args.onRemove).not.toHaveBeenCalled();
    await expect(args.onLockedAttempt).toHaveBeenCalledWith('tiv');
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await userEvent.keyboard('m');
    await expect(args.onReorder).not.toHaveBeenCalled();
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(announcer(canvasElement)).toHaveTextContent(
      "Total insured value is locked: rating. It can't be moved or removed.",
    );
    const move = canvas.getByRole('button', { name: 'Move…' });
    await expect(move).toHaveAttribute('aria-disabled', 'true');
    await expect(move).toHaveAccessibleDescription('Total insured value is locked: rating.');
  },
};

/** Depth limit: at level 2 of a 2-level shape, "Add sub-section" stays focusable and says why. */
export const DepthLimit: Story = {
  decorators: themed('light'),
  args: { maxDepth: 2, selectedId: 'buildings' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const add = canvas.getByRole('button', { name: 'Add sub-section' });
    await expect(add).toHaveAttribute('aria-disabled', 'true');
    await expect(add).toHaveAccessibleDescription(
      "Level 2 of 2: the form's depth limit. Add fields or a table instead.",
    );
    add.focus();
    await expect(add).toHaveFocus();
    await userEvent.click(add);
    await expect(args.onAddChild).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: 'Add component' }));
    await expect(args.onAddChild).toHaveBeenCalledWith('buildings', 'component');
  },
};

const deepShape: StructureTreeNode[] = [
  {
    id: 'schedule',
    kind: 'section',
    label: 'Statement of values',
    kindLabel: 'Section',
    children: [
      {
        id: 'sites',
        kind: 'subsection',
        label: 'Sites',
        kindLabel: 'List 1–50',
        repeatable: true,
        children: [
          {
            id: 'site-buildings',
            kind: 'subsection',
            label: 'Buildings',
            kindLabel: 'List 1–20',
            repeatable: true,
            children: [
              {
                id: 'occupancies',
                kind: 'subsection',
                label: 'Occupancies',
                kindLabel: 'Table',
                children: [
                  {
                    id: 'occupancy-class',
                    kind: 'component',
                    label: 'Occupancy class',
                    kindLabel: 'Select',
                    locked: { reason: 'rating' },
                  },
                  {
                    id: 'occupancy-share',
                    kind: 'component',
                    label: 'Share of floor area',
                    kindLabel: 'Percent',
                    markers: ['ai'],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

/** The AIN-253 shape limit: 4 levels. At level 4, "Add sub-section" explains the limit and the next step. */
export const DepthLimitFour: Story = {
  name: 'Depth limit · 4 levels',
  decorators: themed('light'),
  args: { initial: deepShape, maxDepth: 4, selectedId: 'occupancies' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(item(canvasElement, 'Occupancies')).toHaveAttribute('aria-level', '4');
    await expect(item(canvasElement, 'Occupancy class')).toHaveAttribute('aria-level', '5');
    const add = canvas.getByRole('button', { name: 'Add sub-section' });
    await expect(add).toHaveAttribute('aria-disabled', 'true');
    await expect(add).toHaveAccessibleDescription(
      "Level 4 of 4: the form's depth limit. Add fields or a table instead.",
    );
    await userEvent.click(add);
    await expect(args.onAddChild).not.toHaveBeenCalled();
    // Guides for each of the four ancestor levels of a level-5 field.
    const row = item(canvasElement, 'Occupancy class').querySelector('[data-part="row"]')!;
    await expect(getComputedStyle(row).backgroundImage.match(/linear-gradient/g)).toHaveLength(4);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};

/**
 * `toolbar={false}`: the page puts add actions in its inspector (AIN-253) and takes their state
 * and reasons from `getStructureTreeActionState`. Keyboard edits still work in the tree.
 */
export const ToolbarHidden: Story = {
  name: 'Toolbar hidden · inspector actions',
  decorators: themed('light'),
  args: { toolbar: false, maxDepth: 4 },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('group', { name: /^Edit / })).toBeNull();
    await expect(canvasElement.querySelector('[data-part="reason"]')).toBeNull();
    const inspector = within(canvas.getByRole('region', { name: 'Inspector' }));
    const addComponent = inspector.getByRole('button', { name: 'Add component' });
    await expect(addComponent).toHaveAttribute('aria-disabled', 'true');
    await expect(addComponent).toHaveAccessibleDescription('Select a section first.');
    item(canvasElement, 'Buildings').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(addComponent).not.toHaveAttribute('aria-disabled'));
    await userEvent.click(addComponent);
    await expect(args.onAddChild).toHaveBeenCalledWith('buildings', 'component');
    // Keyboard reorder still works without the toolbar.
    item(canvasElement, 'Address').focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect(args.onReorder).toHaveBeenCalledWith({ id: 'address', index: 1 });
  },
};

/** F2 renames in place; Enter commits. */
export const Rename: Story = {
  decorators: themed('light'),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    item(canvasElement, 'Address').focus();
    await userEvent.keyboard('{F2}');
    const input = await canvas.findByRole('textbox', { name: 'Rename Address' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Risk address{Enter}');
    await expect(args.onRename).toHaveBeenCalledWith('address', 'Risk address');
    await waitFor(() => expect(item(canvasElement, 'Risk address')).toHaveFocus());
  },
};

/** Read-only (published shape): navigation only; no toolbar; edit keys do nothing. */
export const ReadOnly: Story = {
  decorators: themed('light'),
  args: { readOnly: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button')).toBeNull();
    item(canvasElement, 'Address').focus();
    await userEvent.keyboard('{Delete}{F2}m{Alt>}{ArrowDown}{/Alt}');
    await expect(args.onRemove).not.toHaveBeenCalled();
    await expect(args.onReorder).not.toHaveBeenCalled();
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(canvas.queryByRole('textbox')).toBeNull();
  },
};

/** Shape with a published-version reason: every add control is disabled and says why. */
export const AddDisabled: Story = {
  decorators: themed('light'),
  args: {
    disabledAddReason: 'Version 3 is published. Create version 4 to change its structure.',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ['Add section', 'Add sub-section', 'Add component']) {
      const button = canvas.getByRole('button', { name });
      await expect(button).toHaveAttribute('aria-disabled', 'true');
      await expect(button).toHaveAccessibleDescription(
        'Version 3 is published. Create version 4 to change its structure.',
      );
    }
  },
};

export const Empty: Story = {
  decorators: themed('light'),
  args: { initial: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('tree')).toBeNull();
    await expect(
      canvas.getByText('No sections yet. Add a section to start the shape.'),
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Add section' }));
    await expect(args.onAddChild).toHaveBeenCalledWith(null, 'section');
    await expect(await canvas.findByRole('treeitem', { name: 'New section' })).toBeInTheDocument();
  },
};

export const Loading: Story = {
  decorators: themed('light'),
  args: { loading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('tree')).toBeNull();
    await expect(canvas.getByText('Loading Commercial property shape…')).toBeInTheDocument();
    await expect(canvasElement.querySelector('[data-part="skeleton"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  },
};

/** 375 px: 44 px rows, labels wrap to two lines, tags stay on line 1, nothing scrolls sideways. */
export const Narrow: Story = {
  name: 'Narrow · 375 px',
  decorators: themed('dark'),
  parameters: storyViewport(375),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    await expect(tree(canvasElement)).toBeInTheDocument();
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    // E3: below 480 px every row is at least 44 px tall.
    const rows = [...canvasElement.querySelectorAll<HTMLElement>('[data-part="row"]')];
    for (const row of rows)
      await expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // Labels wrap (no ellipsis) to at most two lines, and tags stay on the label's first line.
    const label = item(canvasElement, 'Total insured value').querySelector(
      '[id$="-label"]',
    ) as HTMLElement;
    const style = getComputedStyle(label);
    await expect(style.whiteSpace).toBe('normal');
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
    await expect(label.getBoundingClientRect().height).toBeLessThanOrEqual(lineHeight * 2 + 1);
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    const tags = item(canvasElement, 'Sprinklered').querySelector(
      '[data-part="tags"]',
    ) as HTMLElement;
    const sprinkLabel = item(canvasElement, 'Sprinklered').querySelector(
      '[id$="-label"]',
    ) as HTMLElement;
    await expect(
      Math.abs(tags.getBoundingClientRect().top - sprinkLabel.getBoundingClientRect().top),
    ).toBeLessThan(8);
  },
};
