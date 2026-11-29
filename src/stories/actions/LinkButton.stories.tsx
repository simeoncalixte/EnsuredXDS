import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within, fn } from '@storybook/test';
import { Link as RouterLink, useLocation } from 'react-router';
import { reactRouterParameters } from 'storybook-addon-remix-react-router';
import LinkButton from '../../components/LinkButton.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';
const clicked = fn();
const meta = {
  title: 'Actions/LinkButton',
  id: 'xds-link-button',
  component: LinkButton,
  parameters: { viewport: { viewports: storyViewports } },
  args: { href: '#example-destination', children: 'Read the example', onClick: clicked },
  render: (args) => (
    <>
      <LinkButton {...args} />
      <h2 id="example-destination">Example destination</h2>
    </>
  ),
} satisfies Meta<typeof LinkButton>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Primary: Story = {
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Read the example' });
    await expect(link).toHaveAttribute('href', '#example-destination');
    await expect(link).not.toHaveAttribute('variant');
    link.focus();
    await userEvent.keyboard('{Enter}');
    await expect(clicked).toHaveBeenCalledTimes(1);
    await expect(window.location.hash).toBe('#example-destination');
  },
};
export const Text: Story = { args: { variant: 'text' }, play: Primary.play };

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>{children}</div>
);

/** Every Button variant and tone, rendered as links. */
export const Variants: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <Row>
        <LinkButton href="#bound">View bound contract</LinkButton>
        <LinkButton href="#bound" variant="secondary">
          View bound contract
        </LinkButton>
        <LinkButton href="#bound" variant="outline">
          View bound contract
        </LinkButton>
        <LinkButton href="#bound" variant="ghost">
          View bound contract
        </LinkButton>
        <LinkButton href="#bound" variant="text">
          View bound contract
        </LinkButton>
      </Row>
      <Row>
        <LinkButton href="#referral" tone="warning" variant="outline">
          Open referral
        </LinkButton>
        <LinkButton href="#cancel" tone="danger" variant="outline">
          Review cancellation
        </LinkButton>
        <LinkButton href="#bound" size="sm" variant="secondary">
          Small link
        </LinkButton>
      </Row>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const links = within(canvasElement).getAllByRole('link');
    await expect(links).toHaveLength(8);
    for (const link of links) {
      await expect(link.tagName).toBe('A');
      await expect(link).not.toHaveAttribute('role');
    }
  },
};

/** Keyboard focus shows the same 2 px primary outline as Button. */
export const FocusVisible: Story = {
  render: () => (
    <Row>
      <button type="button">Before</button>
      <LinkButton href="#submissions">Go to submissions</LinkButton>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: 'Before' }).focus();
    await userEvent.tab();
    const link = canvas.getByRole('link', { name: 'Go to submissions' });
    await expect(link).toHaveFocus();
    const style = getComputedStyle(link);
    await expect(style.outlineStyle).toBe('solid');
    await expect(style.outlineWidth).toBe('2px');
  },
};

const disabledClick = fn();
/**
 * Disabled: still a link (never role="button"), with aria-disabled and no href,
 * so nothing navigates. It is skipped by Tab and never takes the hover style.
 */
export const Disabled: Story = {
  render: () => (
    <Row>
      <button type="button">Before</button>
      <LinkButton href="#bind" disabled onClick={disabledClick}>
        Bind contract
      </LinkButton>
      <button type="button">After</button>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: 'Bind contract' });
    await expect(link.tagName).toBe('A');
    await expect(link).toHaveAttribute('aria-disabled', 'true');
    await expect(link).not.toHaveAttribute('href');
    await expect(getComputedStyle(link).opacity).toBe('0.6');
    await expect(getComputedStyle(link).pointerEvents).toBe('none');
    canvas.getByRole('button', { name: 'Before' }).focus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'After' })).toHaveFocus();
    link.click();
    await expect(disabledClick).not.toHaveBeenCalled();
  },
};

/** Opens in a new tab like any native link; the caller supplies target and rel. */
export const NewTab: Story = {
  render: () => (
    <LinkButton
      href="https://example.com/policy-wording.pdf"
      target="_blank"
      rel="noopener noreferrer"
      variant="outline"
    >
      Policy wording (opens in a new tab)
    </LinkButton>
  ),
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: /Policy wording/ });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  },
};

const CurrentPath: React.FC = () => {
  const { pathname } = useLocation();
  return <p data-testid="current-path">{pathname}</p>;
};

/**
 * `as={RouterLink} to=…` renders the router's anchor with the Button look.
 * Storybook's global router decorator provides the router; the story route
 * matches every path so the click can be observed.
 */
export const RouterLinkMode: Story = {
  name: 'Router link (as)',
  parameters: {
    reactRouter: reactRouterParameters({
      location: { path: '/insurer/coverage-active' },
      routing: { path: '*' },
    }),
  },
  render: () => (
    <>
      <LinkButton as={RouterLink} to="/insurer/submissions" variant="secondary">
        Go to submissions
      </LinkButton>
      <CurrentPath />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: 'Go to submissions' });
    await expect(link).toHaveAttribute('href', '/insurer/submissions');
    await expect(link).not.toHaveAttribute('to');
    await expect(canvas.getByTestId('current-path')).toHaveTextContent('/insurer/coverage-active');
    await userEvent.click(link);
    await expect(canvas.getByTestId('current-path')).toHaveTextContent('/insurer/submissions');
  },
};

/** At 375 px every link, including size="sm", keeps a 44 px target. */
export const Narrow375: Story = {
  name: 'Narrow · 375 px',
  parameters: storyViewport(375),
  render: () => (
    <Row>
      <LinkButton href="#bound">View bound contract</LinkButton>
      <LinkButton href="#bound" size="sm" variant="text">
        Small link
      </LinkButton>
      <LinkButton href="#bound" disabled>
        Bind contract
      </LinkButton>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    for (const link of within(canvasElement).getAllByRole('link')) {
      await expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};
