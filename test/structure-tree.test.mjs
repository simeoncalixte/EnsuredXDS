import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';
import Ajv from 'ajv';

const withTree = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/StructureTree.tsx'));
  } finally {
    await server.close();
  }
};

const nodes = [
  {
    id: 'locations',
    kind: 'section',
    label: 'Locations',
    kindLabel: 'List 1–50',
    repeatable: true,
    children: [
      {
        id: 'buildings',
        kind: 'subsection',
        label: 'Buildings',
        kindLabel: 'Table',
        children: [
          {
            id: 'tiv',
            kind: 'component',
            label: 'Total insured value',
            locked: { reason: 'rating' },
          },
          { id: 'sprinklers', kind: 'component', label: 'Sprinklers', markers: ['ai'] },
        ],
      },
    ],
  },
  { id: 'loss-history', kind: 'section', label: 'Loss history', markers: ['new'] },
];

const ids = (html) => new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
const refs = (html) =>
  [
    ...html.matchAll(/aria-(?:labelledby|describedby|controls|activedescendant)="([^"]+)"/g),
  ].flatMap((m) => m[1].split(' '));
const noop = () => {};
const editable = {
  onAddChild: noop,
  onMove: noop,
  onReorder: noop,
  onRemove: noop,
  onRename: noop,
};

test('renders a WAI-ARIA tree with levels, positions and one tab stop', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const html = renderToStaticMarkup(
      React.createElement(StructureTree, { label: 'Property shape', nodes, ...editable }),
    );
    assert.match(html, /role="tree"[^>]*aria-label="Property shape"/);
    assert.equal((html.match(/role="treeitem"/g) ?? []).length, 5);
    assert.equal((html.match(/role="group"/g) ?? []).length, 3); // 2 nested groups + toolbar
    assert.match(html, /aria-level="3"[^>]*aria-posinset="1"[^>]*aria-setsize="2"/);
    assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
    // Only nodes with children carry aria-expanded.
    assert.equal((html.match(/aria-expanded="true"/g) ?? []).length, 2);
    for (const ref of refs(html)) assert.ok(ids(html).has(ref), `dangling reference ${ref}`);
  });
});

test('locked, repeatable and marker states are text, not colour alone', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const html = renderToStaticMarkup(
      React.createElement(StructureTree, { label: 'Property shape', nodes, ...editable }),
    );
    // Lock tag: visible reason in sentence case (E1), with "Locked: " kept in the accessible text.
    assert.match(html, /Locked: <\/span>Rating</);
    // Kind and lock tags sit in the trailing cell, after the label cell.
    assert.match(html, /data-part="tags"[^>]*><span[^>]*>Table</);
    // E2: markers sit in the trailing tag cell; "AI · new" is visible, "AI proposed" is spoken.
    assert.match(html, /data-part="tags"[^>]*><span[^>]*data-part="markers"/);
    assert.match(html, /aria-hidden="true">AI · new</);
    assert.match(html, />AI proposed</);
    assert.match(html, />New</);
    assert.match(html, />List 1–50</);
    assert.match(html, /<svg[^>]*aria-hidden="true"/);
  });
});

test('add controls stay focusable with a real reason when disabled', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const html = renderToStaticMarkup(
      React.createElement(StructureTree, {
        label: 'Property shape',
        nodes,
        selectedId: 'buildings',
        maxDepth: 2,
        ...editable,
      }),
    );
    const sub = html.match(/<button[^>]*>Add sub-section<\/button>/)[0];
    assert.match(sub, /aria-disabled="true"/);
    assert.doesNotMatch(sub, / disabled=""/);
    const reasonId = sub.match(/aria-describedby="([^"]+)"/)[1];
    assert.match(
      html,
      new RegExp(
        `id="${reasonId}"[^>]*>Level 2 of 2: the form&#x27;s depth limit\\. Add fields or a table instead\\.<`,
      ),
    );
    // The visible line names the action it belongs to.
    assert.match(html, /data-part="reason"[^>]*><span[^>]*>Add sub-section:<\/span>/);
    const component = html.match(/<button[^>]*>Add component<\/button>/)[0];
    assert.doesNotMatch(component, /aria-disabled/);
    for (const ref of refs(html)) assert.ok(ids(html).has(ref), `dangling reference ${ref}`);
  });
});

test('a locked selection disables Move and Remove with the lock reason', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const html = renderToStaticMarkup(
      React.createElement(StructureTree, {
        label: 'Property shape',
        nodes,
        selectedId: 'tiv',
        ...editable,
      }),
    );
    for (const name of ['Move…', 'Remove']) {
      const button = html.match(new RegExp(`<button[^>]*>${name}</button>`))[0];
      assert.match(button, /aria-disabled="true"/);
    }
    assert.match(html, />Total insured value is locked: rating\.</);
  });
});

test('toolbar={false} hides the toolbar and its reason lines but keeps the tree', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const html = renderToStaticMarkup(
      React.createElement(StructureTree, {
        label: 'Property shape',
        nodes,
        toolbar: false,
        ...editable,
      }),
    );
    assert.doesNotMatch(html, /<button/);
    assert.doesNotMatch(html, /data-part="reason"/);
    assert.match(html, /role="tree"/);
    assert.match(html, /Alt\+Up or Alt\+Down reorders/);
    for (const ref of refs(html)) assert.ok(ids(html).has(ref), `dangling reference ${ref}`);
  });
});

test('getStructureTreeActionState matches the toolbar for each selection', async () => {
  await withTree(async ({ getStructureTreeActionState }) => {
    const none = getStructureTreeActionState(nodes, null);
    assert.deepEqual(none.addSection, { disabled: false, reason: undefined, targetId: null });
    assert.equal(none.addComponent.reason, 'Select a section first.');
    assert.equal(none.move.reason, 'Select a node first.');

    const field = getStructureTreeActionState(nodes, 'sprinklers', { maxDepth: 2 });
    assert.equal(field.addComponent.disabled, false);
    assert.equal(field.addComponent.targetId, 'buildings');
    assert.equal(
      field.addSubsection.reason,
      "Level 2 of 2: the form's depth limit. Add fields or a table instead.",
    );
    assert.equal(field.remove.targetId, 'sprinklers');

    const locked = getStructureTreeActionState(nodes, 'tiv');
    assert.equal(locked.move.reason, 'Total insured value is locked: rating.');
    assert.equal(locked.remove.disabled, true);

    const published = getStructureTreeActionState(nodes, 'locations', {
      disabledAddReason: 'Version 3 is published.',
    });
    for (const key of ['addSection', 'addSubsection', 'addComponent'])
      assert.equal(published[key].reason, 'Version 3 is published.');
    assert.equal(published.move.disabled, false);

    const readOnly = getStructureTreeActionState(nodes, 'locations', { readOnly: true });
    assert.ok(Object.values(readOnly).every((state) => state.disabled));
  });
});

test('read-only, empty and loading states', async () => {
  await withTree(async ({ default: StructureTree }) => {
    const readOnly = renderToStaticMarkup(
      React.createElement(StructureTree, { label: 'Shape', nodes, readOnly: true, ...editable }),
    );
    assert.doesNotMatch(readOnly, /<button/);
    assert.match(readOnly, /role="tree"/);

    const empty = renderToStaticMarkup(
      React.createElement(StructureTree, { label: 'Shape', nodes: [], ...editable }),
    );
    assert.doesNotMatch(empty, /role="tree"/);
    assert.match(empty, /No sections yet\. Add a section to start the shape\./);
    assert.match(empty, />Add section</);

    const loading = renderToStaticMarkup(
      React.createElement(StructureTree, { label: 'Shape', nodes, loading: true }),
    );
    assert.match(loading, /aria-hidden="true" data-part="skeleton"/);
    assert.match(loading, /role="status"[^>]*>Loading <!-- -->Shape|Loading Shape/);
    assert.doesNotMatch(loading, /role="tree"/);
  });
});

test('the registry dataSchema accepts nested nodes and rejects bad ones', () => {
  const registry = JSON.parse(
    readFileSync(new URL('../schema/component-registry.json', import.meta.url), 'utf8'),
  );
  const entry = registry.components.find((c) => c.id === 'xds.structure-tree');
  const validate = new Ajv({ strict: false }).compile(entry.dataSchema);
  assert.equal(validate(nodes), true);
  assert.equal(validate([{ id: 'x', kind: 'folder', label: 'X' }]), false);
  assert.equal(validate([{ id: 'x', kind: 'section', label: 'X', locked: true }]), false);
  assert.equal(
    validate([
      { id: 'x', kind: 'section', label: 'X', children: [{ id: 'y', kind: 'component' }] },
    ]),
    false,
  );
});
