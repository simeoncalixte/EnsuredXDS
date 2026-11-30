// Clipped-content check for the XDS story runner (AIN-452 Part B).
//
// Page-level checks (`document.scrollWidth > innerWidth`) can't see content that is cut off
// inside a container: a money cell with `overflow: hidden`, or a table in an `overflow-x: auto`
// wrapper with no cue that it scrolls. This module finds those cases.
//
// It has two halves:
// - `collectClipSnapshot` runs in the browser (it is passed to Playwright's `page.evaluate`, so it
//   must stay self-contained: no imports and no references to module scope). It measures the DOM
//   and returns plain data.
// - `evaluateClip` is a pure function over that data. It applies the AIN-452 acceptance criteria
//   and is unit-tested in test/clip-check.test.mjs without a browser.
//
// Rules (AIN-452 PM decision, comment 11651):
// - AC1: an element with computed overflow-x `hidden` or `clip` whose scrollWidth exceeds its
//   clientWidth by more than 1px fails. The output names it and what falls outside its box.
// - AC2: an overflowing `overflow-x: auto | scroll` container fails unless it declares a scroll
//   affordance (`data-xds-scroll-region="overflowing"` or `data-xds-scroll-shadow`), is keyboard
//   focusable (tabindex >= 0, or holds a focusable descendant that scrolls it) and has an
//   accessible name.
// - AC3: money (`[data-money]`), tabular numeric cells and interactive elements whose box lies
//   outside their nearest clipping ancestor fail when that ancestor is `hidden`/`clip` or an
//   undeclared scroll region. Inside a declared, focusable, named scroll region they pass
//   (WCAG 2.2 SC 1.4.10 exempts two-dimensional data tables). Story-declared sticky selectors
//   (`parameters.xds.sticky`) are exempt.
//   Separately, a table row whose only action is outside the visible box produces a warning.
// - AC4: `parameters.allowClip: '<reason>'` skips AC1-AC3 for that story. An empty reason fails.

/** Allowed slack in px, so sub-pixel rounding never fails a story. */
export const CLIP_TOLERANCE = 1;

/**
 * Browser half. Returns `{ width, containers }`, where each container is an element that clips
 * horizontally and currently overflows, plus anything inside it that falls outside its box.
 * @param {{ tolerance: number, sticky: string[] }} options
 */
export function collectClipSnapshot(options) {
  const tolerance = options.tolerance;
  const stickySelectors = options.sticky || [];

  function cssEscape(value) {
    return window.CSS && CSS.escape ? CSS.escape(value) : value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  }

  function describe(el) {
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 5) {
      let part = node.tagName.toLowerCase();
      if (node.id) {
        parts.unshift(`${part}#${cssEscape(node.id)}`);
        break;
      }
      const testId = node.getAttribute('data-testid');
      if (testId) {
        parts.unshift(`${part}[data-testid="${testId}"]`);
        break;
      }
      const role = node.getAttribute('role');
      if (role) part += `[role="${role}"]`;
      const label = node.getAttribute('aria-label');
      if (label) part += `[aria-label="${label.slice(0, 40)}"]`;
      const parent = node.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      if (node === document.body) break;
      node = parent;
    }
    return parts.join(' > ');
  }

  function isRendered(el) {
    if (typeof el.checkVisibility === 'function') {
      if (!el.checkVisibility({ visibilityProperty: true })) return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  // Visually hidden helpers (1px boxes, clip/clip-path tricks) are meant to clip.
  function isVisuallyHiddenPattern(el, style) {
    if (el.clientWidth <= 1 || el.clientHeight <= 1) return true;
    if (style.clip && style.clip !== 'auto' && /rect\(\s*0/.test(style.clip)) return true;
    if (style.clipPath && /inset\(\s*50%/.test(style.clipPath)) return true;
    return false;
  }

  function accessibleName(el) {
    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
      const text = labelledby
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() || '')
        .join(' ')
        .trim();
      if (text) return text;
    }
    const label = el.getAttribute('aria-label')?.trim();
    if (label) return label;
    const title = el.getAttribute('title')?.trim();
    return title || '';
  }

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
  const ACTION =
    'a[href], button, [role="button"], [role="link"], [role="menuitem"], [aria-haspopup]:not([aria-haspopup="false"]), input[type="button"], input[type="submit"]';

  // An amount, count or rate, optionally with an ISO currency code: "USD 6,700,000.00", "(1,200)", "12.5%".
  const NUMERIC_TEXT = /^(?:[A-Z]{3}\s?)?[-\u2212+(]?\d[\d,.\s]*\)?%?$/;

  function kindOf(el, style) {
    if (el.hasAttribute('data-money')) return 'money';
    if (el.matches(ACTION)) return 'action';
    if (
      (el.tagName === 'TD' || el.tagName === 'TH' || el.getAttribute('role') === 'cell') &&
      /tabular-nums/.test(style.fontVariantNumeric || '') &&
      NUMERIC_TEXT.test((el.textContent || '').replace(/\s+/g, ' ').trim())
    )
      return 'numeric';
    return null;
  }

  function isSticky(el) {
    return stickySelectors.some((selector) => {
      try {
        return Boolean(el.closest(selector));
      } catch {
        return false;
      }
    });
  }

  function textOutside(container, box) {
    const found = [];
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode()) && found.length < 8) {
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const parent = node.parentElement;
      if (!parent || !isRendered(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects());
      if (rects.some((r) => r.right > box.right + tolerance || r.left < box.left - tolerance))
        found.push(text.slice(0, 80));
    }
    return found;
  }

  const containers = [];
  for (const el of document.querySelectorAll('body, body *')) {
    const style = getComputedStyle(el);
    const overflowX = style.overflowX;
    if (overflowX === 'visible') continue;
    if (el.scrollWidth <= el.clientWidth + tolerance) continue;
    // Text fields scroll their own value by design; only a money field must show it whole.
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !el.hasAttribute('data-money')) continue;
    if (!isRendered(el) || isVisuallyHiddenPattern(el, style)) continue;

    const rect = el.getBoundingClientRect();
    // The visible box is the padding box (client area), not the border box.
    const left = rect.left + el.clientLeft;
    const box = { left, right: left + el.clientWidth };

    const outside = [];
    for (const child of el.querySelectorAll('*')) {
      const childStyle = getComputedStyle(child);
      const kind = kindOf(child, childStyle);
      if (!kind || !isRendered(child)) continue;
      // Only judge an element against its nearest clipping ancestor.
      let ancestor = child.parentElement;
      while (ancestor && ancestor !== el && getComputedStyle(ancestor).overflowX === 'visible')
        ancestor = ancestor.parentElement;
      if (ancestor !== el) continue;
      const r = child.getBoundingClientRect();
      if (r.right > box.right + tolerance || r.left < box.left - tolerance) {
        const hidden = r.left >= box.right - tolerance || r.right <= box.left + tolerance;
        outside.push({
          kind,
          selector: describe(child),
          text: (child.textContent || child.getAttribute('aria-label') || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80),
          sticky: isSticky(child),
          fullyHidden: hidden,
          rowOnlyAction: false,
          row: child.closest('tr, [role="row"]')
            ? describe(child.closest('tr, [role="row"]'))
            : null,
        });
      }
    }

    // Rows whose only action is entirely outside the box: AC3 warning.
    const rows = new Set(
      outside.filter((o) => o.kind === 'action' && o.fullyHidden && o.row).map((o) => o.row),
    );
    for (const rowSelector of rows) {
      const rowEl = Array.from(el.querySelectorAll('tr, [role="row"]')).find(
        (r) => describe(r) === rowSelector,
      );
      if (!rowEl) continue;
      const actions = Array.from(rowEl.querySelectorAll(ACTION)).filter(isRendered);
      if (actions.length === 1)
        for (const o of outside)
          if (o.row === rowSelector && o.kind === 'action' && o.fullyHidden) o.rowOnlyAction = true;
    }

    const focusable =
      el.tabIndex >= 0 || Array.from(el.querySelectorAll(FOCUSABLE)).some((f) => isRendered(f));

    containers.push({
      selector: describe(el),
      overflowX,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      declared:
        el.getAttribute('data-xds-scroll-region') === 'overflowing' ||
        el.hasAttribute('data-xds-scroll-shadow'),
      focusable,
      name: accessibleName(el),
      sticky: isSticky(el),
      text: el.tagName === 'INPUT' ? [String(el.value).slice(0, 80)] : textOutside(el, box),
      outside,
    });
  }
  return { width: window.innerWidth, containers };
}

/**
 * Pure half. Applies AC1-AC4 to a snapshot.
 * @param {{ width: number, containers: Array<object> }} snapshot
 * @param {{ allowClip?: unknown }} [parameters] story parameters (only allowClip is read)
 * @returns {{ failures: string[], warnings: string[], allowClip?: string }}
 */
export function evaluateClip(snapshot, parameters = {}) {
  const failures = [];
  const warnings = [];

  if (Object.prototype.hasOwnProperty.call(parameters, 'allowClip')) {
    const reason = typeof parameters.allowClip === 'string' ? parameters.allowClip.trim() : '';
    if (!reason) {
      failures.push('AC4: parameters.allowClip needs a non-empty reason string');
      return { failures, warnings };
    }
    return { failures, warnings, allowClip: reason };
  }

  const list = (items) => items.map((i) => `"${i}"`).join(', ');
  for (const c of snapshot.containers) {
    if (c.sticky) continue;
    const size = `scrollWidth ${c.scrollWidth} > clientWidth ${c.clientWidth}`;
    const hidden = c.overflowX === 'hidden' || c.overflowX === 'clip';
    const declaredRegion = !hidden && c.declared && c.focusable && Boolean(c.name);

    if (hidden) {
      const what = [];
      if (c.text.length) what.push(`text outside: ${list(c.text)}`);
      const interactive = c.outside.filter((o) => o.kind === 'action');
      if (interactive.length) what.push(`actions outside: ${list(interactive.map(label))}`);
      failures.push(
        `AC1 hidden clip at ${snapshot.width}px: ${c.selector} (overflow-x: ${c.overflowX}, ${size})` +
          (what.length ? `; ${what.join('; ')}` : ''),
      );
    } else if (!declaredRegion) {
      const missing = [];
      if (!c.declared)
        missing.push('no data-xds-scroll-region="overflowing" or scroll-shadow marker');
      if (!c.focusable) missing.push('not keyboard-focusable');
      if (!c.name) missing.push('no accessible name');
      failures.push(
        `AC2 undeclared scroll region at ${snapshot.width}px: ${c.selector} (overflow-x: ${c.overflowX}, ${size}); ${missing.join(', ')}`,
      );
    }

    for (const o of c.outside) {
      if (o.sticky) continue;
      if (!declaredRegion)
        failures.push(
          `AC3 ${o.kind} outside its clipping box at ${snapshot.width}px: ${label(o)} in ${c.selector}`,
        );
      if (o.rowOnlyAction)
        warnings.push(
          `AC3 warning at ${snapshot.width}px: the only action in row ${o.row} (${label(o)}) is outside the visible box of ${c.selector}`,
        );
    }
  }
  return { failures, warnings };
}

function label(o) {
  return o.text ? `${o.selector} "${o.text}"` : o.selector;
}
