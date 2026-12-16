import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import Account from './Account';

const configured = { configured: true, google: true, email: true, storageReady: false };
const signedOut = () => Promise.reject(new Error('signed_out'));
describe('isolated account access', () => {
  it('shows explicit disabled state without loading a session', async () => {
    const api = { config: vi.fn(async () => ({ configured: false })), session: vi.fn() };
    render(<Account api={api} />);
    expect(await screen.findByText(/not configured/)).toBeTruthy();
    expect(api.session).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Google/ })).toBeNull();
  });
  it('requests and verifies an email code, keeps storage locked, then signs out', async () => {
    const api = { config: async () => configured, session: signedOut,
      email: vi.fn(async () => ({})), verify: vi.fn(async () => ({ verified: true })),
      signOut: vi.fn(async () => ({ signedOut: true, revoked: true })) };
    render(<Account api={api} />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Email address/), 'test@example.invalid');
    await user.click(screen.getByRole('button', { name: 'Send sign-in code' }));
    await user.type(await screen.findByLabelText(/Sign-in code/), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify code' }));
    expect(await screen.findByText('Your account has been verified.')).toBeTruthy();
    expect(screen.getByText(/workspace is not ready/)).toBeTruthy();
    expect(api.email).toHaveBeenCalledWith('test@example.invalid');
    expect(api.verify).toHaveBeenCalledWith('123456');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('Signed out.')).toBeTruthy();
  });
  it('signs in with a password without requesting email delivery', async () => {
    const api = { config: async () => ({ configured: true, password: true, email: false, google: false }),
      session: signedOut, password: vi.fn(async () => ({ verified: true })), email: vi.fn() };
    render(<Account api={api} />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Email address/), 'test@example.invalid');
    await user.type(screen.getByLabelText(/Password/), 'fixture-password');
    await user.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    expect(await screen.findByText('Your account has been verified.')).toBeTruthy();
    expect(api.password).toHaveBeenCalledWith('test@example.invalid', 'fixture-password');
    expect(api.email).not.toHaveBeenCalled();
  });
  it('restores only a server-verified session and fails closed on unavailable verification', async () => {
    const api = { config: async () => configured, session: async () => ({ verified: true }) };
    const { unmount } = render(<Account api={api} />);
    expect(await screen.findByText('Your account has been verified.')).toBeTruthy();
    unmount();
    render(<Account api={{ config: async () => configured, session: async () => { throw new Error('unavailable'); } }} />);
    expect(await screen.findByText(/Private features remain locked/)).toBeTruthy();
    expect(screen.queryByText('Your account has been verified.')).toBeNull();
  });
});

it('registration requests email verification and never requires broker setup',async()=>{
  const api={config:async()=>({configured:true,email:true,registration:true}),session:signedOut,register:vi.fn(async()=>({})),verify:vi.fn(async()=>({verified:true}))};
  render(<Account api={api}/>);
  const user=userEvent.setup();
  await user.click(await screen.findByRole('button',{name:'Create account with email'}));
  const emailInput = screen.getByRole('textbox', { name: /^Email address\s*\*?$/ });
  expect(emailInput.required).toBe(true);
  await user.type(emailInput, 'test@example.invalid');
  await user.click(screen.getByRole('button',{name:'Send verification code'}));
  expect(api.register).toHaveBeenCalledWith('test@example.invalid');
  await user.type(await screen.findByLabelText(/Sign-in code/),'123456');
  await user.click(screen.getByRole('button',{name:'Verify code'}));
  expect(await screen.findByText('Your account has been verified.')).toBeTruthy();
});


it('delegates verified sign-in to the canonical entry controller instead of mounting Workspace', async () => {
  const api = { config: async () => ({ configured: true, password: true }), session: signedOut,
    password: vi.fn(async () => ({ verified: true, storageReady: true, workspaceSession: 'fixture-view' })) };
  const onVerified = vi.fn(async () => {});
  render(<Account api={api} onVerified={onVerified} />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(/Email address/), 'test@example.invalid');
  await user.type(screen.getByLabelText(/Password/), 'fixture-password');
  await user.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
  expect(await screen.findByText('Your account has been verified.')).toBeTruthy();
  expect(onVerified).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText('Watchlist symbol')).toBeNull();
});
