import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import Checkbox from '../../components/Checkbox.js';
import { useXdsTheme } from '../../theme.js';

const meta: Meta<typeof Checkbox> = {
  id: 'xds-checkbox',
  title: 'Form Elements/Checkbox',
  component: Checkbox,
  argTypes: {
    label: { control: 'text' },
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Default: Story = {
  args: {
    label: 'Accept terms',
  },
};

export const Checked: Story = {
  args: {
    label: 'Subscribed',
    defaultChecked: true,
  },
};

export const WithoutLabel: Story = {
  args: {},
};

export const Disabled: Story = {
  args: {
    label: 'Unavailable option',
    disabled: true,
    defaultChecked: true,
  },
};

// Interaction test: toggling the checkbox flips its checked state on and off.
export const ToggleInteraction: Story = {
  render: function Render() {
    const [checked, setChecked] = React.useState(false);
    return (
      <Checkbox
        label="Toggle me"
        checked={checked}
        onChange={(e) => setChecked((e.target as HTMLInputElement).checked)}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const checkbox = canvas.getByRole('checkbox') as HTMLInputElement;

    // Starts unchecked.
    await expect(checkbox).not.toBeChecked();

    // Click via the label text drives the controlled state to checked.
    await userEvent.click(canvas.getByText('Toggle me'));
    await expect(checkbox).toBeChecked();

    // Clicking again toggles it back off.
    await userEvent.click(checkbox);
    await expect(checkbox).not.toBeChecked();
  },
};

const ForceTheme: React.FC<{ name: 'dark' | 'light'; children: React.ReactNode }> = ({
  name,
  children,
}) => {
  const { setTheme } = useXdsTheme();
  React.useLayoutEffect(() => setTheme(name), [name, setTheme]);
  return <>{children}</>;
};

const States: React.FC = () => (
  <div style={{ display: 'grid', gap: 16 }}>
    <Checkbox label="Unchecked" />
    <Checkbox label="Checked" defaultChecked />
    <Checkbox label="Error (unfilled)" aria-invalid="true" />
    <Checkbox label="Error, checked" aria-invalid="true" defaultChecked />
    <Checkbox label="Disabled" disabled />
    <Checkbox label="Disabled checked" disabled defaultChecked />
  </div>
);

export const AllStatesDark: Story = {
  render: () => (
    <ForceTheme name="dark">
      <States />
    </ForceTheme>
  ),
};

export const AllStatesLight: Story = {
  render: () => (
    <ForceTheme name="light">
      <States />
    </ForceTheme>
  ),
};

// Dark: the primary focus ring must stay distinct from the error border.
export const ErrorFocused: Story = {
  render: () => (
    <ForceTheme name="dark">
      <Checkbox label="Accept terms (required)" aria-invalid="true" />
    </ForceTheme>
  ),
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    await userEvent.tab();
    await expect(box).toHaveFocus();
    const style = getComputedStyle(box);
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineColor).not.toBe(style.borderTopColor);
  },
};

// AIN-569: a checkbox with no visible label (table row selection) still gets a 24 px target
// (44 px under a coarse pointer or on narrow viewports), while the box stays 18 px.
export const UnlabelledTarget: Story = {
  args: { 'aria-label': 'Select submission SUB-1042' },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox', {
      name: 'Select submission SUB-1042',
    }) as HTMLInputElement;
    const target = box.parentElement as HTMLElement;
    const { width, height } = target.getBoundingClientRect();
    const min = window.matchMedia('(max-width: 480px)').matches ? 44 : 24;
    await expect(width).toBeGreaterThanOrEqual(min);
    await expect(height).toBeGreaterThanOrEqual(min);
    await expect(box.getBoundingClientRect().width).toBe(18);
  },
};

// Light: the focus ring is a 2 px solid outline, 2 px offset, distinct from the border.
export const FocusedLight: Story = {
  render: () => (
    <ForceTheme name="light">
      <Checkbox label="Accept terms" />
    </ForceTheme>
  ),
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    await userEvent.tab();
    await expect(box).toHaveFocus();
    const style = getComputedStyle(box);
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineWidth).toBe('2px');
    await expect(style.outlineOffset).toBe('2px');
    await expect(style.outlineColor).not.toBe(style.borderTopColor);
  },
};

// AIN-569 review: a labelled row stretched wider than its content stays left-aligned
// (the unlabelled-target centring must not leak onto labelled boxes).
export const LabelledFullWidthStaysLeft: Story = {
  render: () => (
    <div style={{ display: 'grid', width: 480 }}>
      <Checkbox label="Select all submissions" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    const row = box.parentElement as HTMLElement;
    await expect(row.getBoundingClientRect().width).toBeGreaterThan(300);
    await expect(Math.round(box.getBoundingClientRect().left)).toBe(
      Math.round(row.getBoundingClientRect().left),
    );
  },
};

// Checked is told apart by the glyph, not only by fill colour.
export const CheckedShowsGlyph: Story = {
  args: { label: 'Subscribed', defaultChecked: true },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    await expect(getComputedStyle(box, '::before').content).toContain('\u2713');
    await expect(getComputedStyle(box).borderTopWidth).toBe('2px');
  },
};

export const DisabledCheckedDimsLabel: Story = {
  args: { label: 'Unavailable option', disabled: true, defaultChecked: true },
  play: async ({ canvasElement }) => {
    const label = within(canvasElement).getByText('Unavailable option');
    await expect(getComputedStyle(label).opacity).toBe('0.6');
  },
};

// Checked + invalid keeps the info fill and the glyph; only the border turns to error.
const CheckedInvalidPlay: Story['play'] = async ({ canvasElement }) => {
  const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
  const style = getComputedStyle(box);
  await expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  await expect(style.borderTopColor).not.toBe(style.backgroundColor);
  await expect(getComputedStyle(box, '::before').content).toContain('\u2713');
};

export const CheckedInvalidDark: Story = {
  render: () => (
    <ForceTheme name="dark">
      <Checkbox label="Attestation confirmed" aria-invalid="true" defaultChecked />
    </ForceTheme>
  ),
  play: CheckedInvalidPlay,
};

export const CheckedInvalidLight: Story = {
  render: () => (
    <ForceTheme name="light">
      <Checkbox label="Attestation confirmed" aria-invalid="true" defaultChecked />
    </ForceTheme>
  ),
  play: CheckedInvalidPlay,
};

// The box stays 18px; the 24px (44px coarse / narrow) hit area is the label row.
export const BoxSizeAndTarget: Story = {
  args: { label: 'Sprinklered' },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    await expect(getComputedStyle(box).width).toBe('18px');
    const row = box.closest('label') as HTMLElement;
    await expect(row.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
  },
};

// Hover is a CSS :hover state, which synthetic userEvent cannot trigger; capture it with a real pointer.
export const Hover: Story = {
  args: { label: 'Hover me' },
};

export const Narrow375: Story = {
  args: { label: 'Sprinklered' },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

export const DisabledUsesTokensNotOpacity: Story = {
  args: { label: 'Unavailable option', disabled: true, defaultChecked: true },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox') as HTMLInputElement;
    await expect(getComputedStyle(box).opacity).toBe('1');
  },
};

/** AIN-558: a consent statement that wraps. Fixture is synthetic. */
const consentStatement =
  'I confirm the sum insured of USD 12,500,000 and the 30-day notice of cancellation have been explained to the insured, and that the attached statement of facts is complete and accurate to the best of my knowledge.';

export const AlignStartWrapped: Story = {
  args: { label: consentStatement, align: 'start' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox');
    const label = box.closest('label') as HTMLElement;
    const text = label.querySelector('span') as HTMLElement;
    const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
    expect(lineHeight).toBe(20);
    // The 18px box is centred on the first 20px line: its top is 1px below the label top.
    const boxTop = box.getBoundingClientRect().top - text.getBoundingClientRect().top;
    expect(Math.round(boxTop)).toBe(1);
    // The statement wraps, so the label is much taller than the box.
    expect(label.getBoundingClientRect().height).toBeGreaterThan(40);
  },
};

export const AlignCenterWrappedForComparison: Story = {
  args: { label: consentStatement },
  decorators: AlignStartWrapped.decorators,
};

export const AlignStartStates: Story = {
  decorators: AlignStartWrapped.decorators,
  render: () => (
    <div style={{ display: 'grid', gap: 12 }}>
      <Checkbox align="start" label="Short statement (1 line)" />
      <Checkbox align="start" label={consentStatement} defaultChecked />
      <Checkbox align="start" label={consentStatement} aria-invalid="true" />
      <Checkbox align="start" label={consentStatement} disabled defaultChecked />
    </div>
  ),
};

/** Deterministic 1/3/6-line labels make the first-line alignment measurable in every state. */
export const AlignStartLineMatrix: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 20 }}>
      {([1, 3, 6] as const).map((lines) => (
        <section key={lines} data-lines={lines} style={{ display: 'grid', gap: 12 }}>
          <h3>{lines}-line consent labels</h3>
          {(['rest', 'focus', 'checked', 'invalid', 'disabled'] as const).map((state) => (
            <div key={state} data-checkbox-state={state}>
              <Checkbox
                align="start"
                aria-label={`${lines} lines ${state}`}
                disabled={state === 'disabled'}
                defaultChecked={state === 'checked' || state === 'disabled'}
                aria-invalid={state === 'invalid' ? true : undefined}
                label={
                  <>
                    {Array.from({ length: lines }, (_, index) => (
                      <React.Fragment key={index}>
                        {index > 0 ? <br /> : null}
                        {index === 0
                          ? 'I reviewed the saved facts.'
                          : 'Synthetic consent statement.'}
                      </React.Fragment>
                    ))}
                  </>
                }
              />
            </div>
          ))}
        </section>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const lines of [1, 3, 6]) {
      for (const state of ['rest', 'focus', 'checked', 'invalid', 'disabled']) {
        const box = canvas.getByRole('checkbox', { name: `${lines} lines ${state}` });
        const label = box.closest('label') as HTMLElement;
        const text = label.querySelector('span') as HTMLElement;
        await expect(text.getBoundingClientRect().height).toBe(lines * 20);
        await expect(
          Math.round(box.getBoundingClientRect().top - text.getBoundingClientRect().top),
        ).toBe(1);
        const minimum = matchMedia('(pointer: coarse), (max-width: 480px)').matches ? 44 : 24;
        await expect(label.getBoundingClientRect().height).toBeGreaterThanOrEqual(minimum);
        if (state === 'rest') {
          await userEvent.click(text);
          await expect(box).toBeChecked();
          await userEvent.click(text);
          await expect(box).not.toBeChecked();
        } else if (state === 'disabled') {
          await userEvent.click(box);
          await expect(box).toBeDisabled();
          await expect(box).toBeChecked();
        } else if (state === 'invalid') {
          await expect(box).toHaveAttribute('aria-invalid', 'true');
        } else if (state === 'checked') {
          await expect(box).toBeChecked();
        }
      }
    }
    // A keyboard Tab reaches the focus specimen after the preceding rest checkbox.
    canvas.getByRole('checkbox', { name: '6 lines rest' }).focus();
    await userEvent.tab();
    const focus = canvas.getByRole('checkbox', { name: '6 lines focus' });
    await expect(focus).toHaveFocus();
    await expect(getComputedStyle(focus).outlineStyle).toBe('solid');
  },
};
