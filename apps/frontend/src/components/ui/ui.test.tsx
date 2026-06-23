import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CtaLink, EmptyState, LoadingBlock, StatusBadge, WorkspaceHeader } from './index';

describe('shared UI components', () => {
  it('StatusBadge renders a localized enum label, not the raw enum', () => {
    render(<StatusBadge kind="resumeStatus" value="PARSED" />);
    const badge = screen.getByTestId('status-badge');
    expect(badge).toHaveTextContent('Parsed');
    expect(badge).not.toHaveTextContent('PARSED');
  });

  it('EmptyState renders the title and an action', () => {
    render(
      <MemoryRouter>
        <EmptyState title="Nothing here">
          <CtaLink to="/app/profile">Go</CtaLink>
        </EmptyState>
      </MemoryRouter>,
    );
    const empty = within(screen.getByTestId('empty-state'));
    expect(empty.getByText('Nothing here')).toBeInTheDocument();
    expect(empty.getByRole('link', { name: 'Go' })).toHaveAttribute('href', '/app/profile');
  });

  it('LoadingBlock renders a status with default and custom labels', () => {
    const { rerender } = render(<LoadingBlock />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    rerender(<LoadingBlock label="Loading resumes…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading resumes…');
  });

  it('WorkspaceHeader renders the page title as an h1 with an optional subtitle', () => {
    render(<WorkspaceHeader title="Overview" subtitle="Signed in" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText('Signed in')).toBeInTheDocument();
  });
});
