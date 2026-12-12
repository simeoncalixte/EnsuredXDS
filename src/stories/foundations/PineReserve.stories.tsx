import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';
import { legacyRoleMap, pineReserve, type XdsRoleName } from '../../palette.js';

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) =>
  0.2126 * lin(channel(hex, 0)) + 0.7152 * lin(channel(hex, 1)) + 0.0722 * lin(channel(hex, 2));
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const FLAT_ROLES: XdsRoleName[] = [
  'bg',
  'surface1',
  'surface2',
  'surface3',
  'brandSubtle',
  'dangerSubtle',
  'warningSubtle',
  'successSubtle',
  'infoSubtle',
  'onFill',
  'scrim',
];
const TEXT_ROLES: XdsRoleName[] = ['textPrimary', 'textSecondary', 'textDisabled'];
const ROLE_ORDER = Object.keys(pineReserve.light) as XdsRoleName[];
const usedBy = (role: XdsRoleName) =>
  Object.entries(legacyRoleMap)
    .filter(([, target]) => target === role)
    .map(([legacy]) => legacy);

function Matrix({ theme }: { theme: 'light' | 'dark' }) {
  const roles = pineReserve[theme];
  return (
    <section
      aria-label={`Pine Reserve ${theme}`}
      style={{ background: roles.bg, color: roles.textPrimary, padding: 16, flex: '1 1 420px' }}
    >
      <h2 style={{ marginTop: 0 }}>Pine Reserve, {theme}</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ textAlign: 'left', color: roles.textSecondary }}>
            <th scope="col">Role</th>
            <th scope="col">Value</th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Contrast on surface1
            </th>
            <th scope="col">Legacy roles that resolve here</th>
          </tr>
        </thead>
        <tbody>
          {ROLE_ORDER.map((role) => {
            const ratio = contrast(roles[role], roles.surface1);
            const text = TEXT_ROLES.includes(role);
            return (
              <tr key={role} style={{ borderTop: `1px solid ${roles.border}` }}>
                <th scope="row" style={{ textAlign: 'left' }}>
                  <span
                    aria-hidden
                    style={{
                      display: 'inline-block',
                      width: 14,
                      height: 14,
                      marginRight: 8,
                      verticalAlign: 'middle',
                      background: roles[role],
                      border: `1px solid ${roles.border}`,
                    }}
                  />
                  {role}
                </th>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>{roles[role]}</td>
                <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {ratio.toFixed(2)}:1{' '}
                  {FLAT_ROLES.includes(role)
                    ? ''
                    : text && ratio >= 4.5
                      ? 'text AA'
                      : ratio >= 3
                        ? 'UI 3:1'
                        : ''}
                </td>
                <td style={{ color: roles.textSecondary }}>{usedBy(role).join(', ') || 'none'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p style={{ color: roles.textSecondary }}>
        Success and info are both blue in this palette. Wherever they appear together they carry
        distinct labels and icons; colour is never the only signal.
      </p>
    </section>
  );
}

const meta = {
  title: 'Foundations/Pine Reserve roles',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const RoleSetWithContrast: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap' }}>
      <Matrix theme="light" />
      <Matrix theme="dark" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('region', { name: 'Pine Reserve light' })).toBeInTheDocument();
    await expect(canvas.getByRole('region', { name: 'Pine Reserve dark' })).toBeInTheDocument();
    await expect(canvas.getAllByRole('row').length).toBe(2 * (ROLE_ORDER.length + 1));
  },
};
