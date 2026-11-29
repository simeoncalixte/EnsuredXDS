import React, { useId } from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, typography } from '../tokens.js';

/** Nesting depth of a field group. A group can sit inside one other group, never deeper. */
export type FieldGroupDepth = 1 | 2;

/** Number of equal field columns at container widths of 640 px and above. */
export type FieldGroupColumnCount = 1 | 2 | 3 | 4;

/**
 * Relative column weights, one per column (1 to 4 entries), e.g. `[2, 1, 1]` for a wide
 * Construction class next to narrow Year built and Storeys. Each weight becomes an `fr` track.
 */
export type FieldGroupColumnWeights = readonly number[];

/** Field columns: a count of equal columns, or relative weights per column. */
export type FieldGroupColumns = FieldGroupColumnCount | FieldGroupColumnWeights;

export type FieldGroupProps = {
  /** Visible group name, rendered as the fieldset `<legend>`, e.g. "Construction" or "Values". */
  legend: React.ReactNode;
  /**
   * Optional line under the legend that says what the fields are for, e.g.
   * "ISO construction class drives the rating factor." It's linked to the fieldset
   * with aria-describedby.
   */
  description?: React.ReactNode;
  /**
   * 1 (default) for a top-level group, 2 for a group inside another group. Nesting adds
   * no indent: the second legend rule is enough. A third level isn't supported (the shape
   * validator refuses it as `depth_exceeded`), and the component warns in development.
   */
  depth?: FieldGroupDepth;
  /**
   * The fields show their values as text (a submitted version, or no edit permission).
   * The group itself looks the same; the children render their own read-only state. The
   * flag is exposed as `data-xds-readonly` for the renderer and tests.
   */
  readOnly?: boolean;
  /**
   * Lay the children out in a grid. Pass a count (1–4) for equal columns, or an array of
   * relative weights such as `[2, 1, 1]` (rendered as `2fr 1fr 1fr`) when one field needs
   * more room. Below a 640 px container width the grid always drops to one column. Fields
   * align to the top of their row, so an error under one field doesn't move its neighbours.
   * Leave it out to stack children as given.
   */
  columns?: FieldGroupColumns;
  /** The fields (or a nested FieldGroup). */
  children: React.ReactNode;
  id?: string;
  className?: string;
};

const isDevelopment = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

const Fieldset = styled.fieldset`
  margin: 0;
  padding: 0;
  border: none;
  min-width: 0;
  container-type: inline-size;
  font-family: ${typography.fontFamily};
  color: ${colors.text.primary};
`;

/*
 * The legend floats so it leaves the fieldset's border slot and can be laid out as a
 * flex row: the label text followed by a hairline rule. It's drawn as a rule, not a
 * box, so a group never competes visually with a section or a record-list row.
 */
const Legend = styled.legend`
  float: left;
  width: 100%;
  padding: 0;
  margin: 0 0 ${spacing.xs}px;
  display: flex;
  align-items: center;
  gap: ${spacing.sm}px;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.regular};
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};
`;

const Rule = styled.span`
  flex: 1 1 auto;
  min-width: ${spacing.md}px;
  border-top: 1px solid ${colors.outlineVariant};
`;

const Body = styled.div`
  clear: both;
`;

const Description = styled.p`
  margin: 0 0 ${spacing.sm}px;
  font-size: ${typography.sizes.xs}px;
  line-height: 1.5;
  color: ${colors.onSurfaceVariant};
`;

const isValidWeight = (weight: number): boolean => Number.isFinite(weight) && weight > 0;

/** Turns `columns` into a grid-template-columns value. Invalid weights fall back to 1. */
export function fieldGroupTemplateColumns(columns?: FieldGroupColumns): string {
  if (columns === undefined) return 'minmax(0, 1fr)';
  if (typeof columns === 'number') return `repeat(${columns}, minmax(0, 1fr))`;
  return columns
    .slice(0, 4)
    .map((weight) => `minmax(0, ${isValidWeight(weight) ? weight : 1}fr)`)
    .join(' ');
}

const Fields = styled.div<{ $template: string }>`
  display: grid;
  grid-template-columns: ${({ $template }) => $template};
  align-items: start;
  gap: ${spacing.md}px;

  /*
   * Keep every field inside its track. Grid items get min-width: 0, and native controls
   * can't grow past their cell (an input's intrinsic ~20ch width would otherwise spill
   * into the next column when a weighted track is narrow).
   */
  & > * {
    min-width: 0;
  }

  & input,
  & select,
  & textarea {
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
  }

  @container (max-width: 639px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

/**
 * xds.field-group: a `<fieldset>` + `<legend>` that shows which fields belong together
 * (Construction, Values, Roof) without implying a separate record. It's visual only and
 * owns no data scope: the renderer keeps field paths and values. Nest at most 2 deep.
 */
export function FieldGroup({
  legend,
  description,
  depth = 1,
  readOnly = false,
  columns,
  children,
  id,
  className,
}: FieldGroupProps) {
  const generatedId = useId();
  const descriptionId = description ? `${id ?? generatedId}-description` : undefined;

  if (Array.isArray(columns) && isDevelopment()) {
    const weights = columns;
    if (weights.length < 1 || weights.length > 4 || !weights.every(isValidWeight)) {
      console.warn(
        'FieldGroup: columns weights must be 1 to 4 positive numbers. Invalid weights render as 1.',
      );
    }
  }

  if ((depth as number) > 2 && isDevelopment()) {
    console.warn(
      `FieldGroup: depth ${depth as number} isn't supported. Field groups nest at most 2 deep.`,
    );
  }

  return (
    <Fieldset
      id={id}
      className={className}
      aria-describedby={descriptionId}
      data-xds-depth={depth}
      data-xds-readonly={readOnly ? 'true' : undefined}
    >
      <Legend>
        <span>{legend}</span>
        <Rule aria-hidden="true" />
      </Legend>
      <Body>
        {description ? <Description id={descriptionId}>{description}</Description> : null}
        <Fields $template={fieldGroupTemplateColumns(columns)}>{children}</Fields>
      </Body>
    </Fieldset>
  );
}

export default FieldGroup;
