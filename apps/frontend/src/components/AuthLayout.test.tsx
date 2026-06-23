import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthLayout } from './AuthLayout';

describe('AuthLayout', () => {
  it('renders the value-proposition heading, trust statement, and form heading + child', () => {
    render(
      <AuthLayout title="Sign in">
        <button type="submit">submit</button>
      </AuthLayout>,
    );

    // Value-proposition headline (aside) is a level-1 heading; the form title is
    // the level-2 heading. Asserted by role/level, not by locale-specific copy.
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sign in' })).toBeInTheDocument();

    // The anti-fabrication trust statement renders (language-agnostic hook).
    expect(screen.getByTestId('auth-trust')).toBeInTheDocument();

    // The child form content renders.
    expect(screen.getByRole('button', { name: 'submit' })).toBeInTheDocument();
  });
});
