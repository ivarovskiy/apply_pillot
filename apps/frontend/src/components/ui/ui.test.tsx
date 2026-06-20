import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CtaLink, EmptyState, ErrorBanner, LoadingBlock, PageHeader, StatusBadge } from './index';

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

  it('ErrorBanner renders the message as an alert', () => {
    render(<ErrorBanner message="Boom failed" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Boom failed');
  });

  it('LoadingBlock renders a status with default and custom labels', () => {
    const { rerender } = render(<LoadingBlock />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    rerender(<LoadingBlock label="Loading resumes…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading resumes…');
  });

  it('PageHeader renders the title and optional description', () => {
    render(<PageHeader title="Overview" description="Signed in" />);
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText('Signed in')).toBeInTheDocument();
  });
});
