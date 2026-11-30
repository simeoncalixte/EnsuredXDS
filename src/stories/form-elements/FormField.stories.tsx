import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import { FormField } from '../../components/FormField.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';

const meta: Meta<typeof FormField> = {
  id: 'xds-formfield',
  title: 'Form Elements/FormField',
  component: FormField,
  argTypes: {
    label: { control: 'text' },
    error: { control: 'text' },
    placeholder: { control: 'text' },
    type: { control: 'text' },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof FormField>;

export const Default: Story = {
  args: {
    label: 'Legal Entity Name',
    placeholder: 'e.g. Sovereign Asset Management Ltd',
  },
};

export const WithValue: Story = {
  args: {
    label: 'Annual GWP (USD)',
    defaultValue: '50,000,000.00',
    inputMode: 'decimal',
  },
};

export const WithError: Story = {
  args: {
    label: 'Cluster URL',
    placeholder: 'Enter endpoint…',
    error: 'A valid endpoint is required',
  },
};

export const NoLabel: Story = {
  args: {
    placeholder: 'Unlabeled field',
  },
};

// Interaction test: label is associated with the input via htmlFor/id,
// and typing into the field updates the controlled value.
export const TypeInteraction: Story = {
  render: function Render() {
    const [value, setValue] = React.useState('');
    return (
      <FormField
        label="Virtual Host"
        placeholder="Type a value…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // getByLabelText only resolves if the <label htmlFor> matches the input id.
    const input = canvas.getByLabelText('Virtual Host') as HTMLInputElement;
    await expect(input).toBeInTheDocument();

    // The label's htmlFor must equal the input's id.
    const label = canvasElement.querySelector('label') as HTMLLabelElement;
    await expect(label.htmlFor).toBe(input.id);
    await expect(input.id).toBeTruthy();

    await userEvent.type(input, 'production');
    await expect(input.value).toBe('production');
  },
};

// Interaction test: error wires up aria-invalid and aria-describedby to the message.
export const ErrorAriaInteraction: Story = {
  args: {
    label: 'Port',
    error: 'Port must be a number',
    defaultValue: 'abc',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Port') as HTMLInputElement;

    await expect(input).toHaveAttribute('aria-invalid', 'true');
    const describedBy = input.getAttribute('aria-describedby');
    await expect(describedBy).toBeTruthy();

    const message = canvasElement.querySelector(`#${describedBy}`);
    await expect(message).toHaveTextContent('Port must be a number');
  },
};

// AIN-414: the label must reach WCAG 2.2 AA (4.5:1) on every surface level it
// can sit on, in both themes. Each tile below renders FormField on one surface
// token inside a themed frame; the play reads the computed label colour and the
// tile background and fails if any pair is below 4.5:1.
const SURFACE_LEVELS = [
  'background',
  'surface',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
  'surfaceRaised',
] as const;

const parseRgb = (value: string): [number, number, number] => {
  const match = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (!match) throw new Error(`Unparseable colour: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

const luminance = ([r, g, b]: [number, number, number]) => {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const contrastRatio = (fg: string, bg: string) => {
  const a = luminance(parseRgb(fg));
  const b = luminance(parseRgb(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

function SurfaceMatrix({ theme }: { theme: XdsThemeName }) {
  const palette = xdsThemes[theme];
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(palette) as React.CSSProperties),
        background: palette.colors.background,
        padding: 16,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 12,
      }}
    >
      {SURFACE_LEVELS.map((level) => (
        <section
          key={level}
          data-surface={level}
          aria-label={`${theme} ${level}`}
          style={{ background: palette.colors[level], padding: 16 }}
        >
          <FormField
            id={`ain414-${theme}-${level}`}
            label="Deductible per occurrence (USD)"
            placeholder="e.g. 25,000.00"
            inputMode="decimal"
          />
        </section>
      ))}
    </div>
  );
}

export const LabelContrastOnSurfaces: Story = {
  name: 'Label contrast on every surface (light + dark)',
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <SurfaceMatrix theme="light" />
      <SurfaceMatrix theme="dark" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const tiles = Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-surface]'));
    await expect(tiles).toHaveLength(SURFACE_LEVELS.length * 2);
    const failures: string[] = [];
    for (const tile of tiles) {
      const label = tile.querySelector('label');
      if (!label) throw new Error(`No label in ${tile.getAttribute('aria-label')}`);
      const ratio = contrastRatio(
        getComputedStyle(label).color,
        getComputedStyle(tile).backgroundColor,
      );
      tile.dataset.labelContrast = ratio.toFixed(2);
      if (ratio < 4.5) failures.push(`${tile.getAttribute('aria-label')}: ${ratio.toFixed(2)}:1`);
    }
    await expect(failures).toEqual([]);
  },
};
