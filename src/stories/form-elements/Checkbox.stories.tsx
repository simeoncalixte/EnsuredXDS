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
