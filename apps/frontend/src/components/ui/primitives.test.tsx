import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  Button,
  ConfirmAction,
  ConfirmDialog,
  ErrorState,
  LoadingState,
  ToastProvider,
  useToast,
} from './index';

describe('Button primitive', () => {
  it('defaults to a primary button with type=button', () => {
    render(<Button>Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).toHaveClass('btn');
    expect(btn.className).not.toContain('secondary');
  });

  it('applies the variant class and a loading/busy disabled state', () => {
    render(
      <Button variant="danger" loading>
        Delete
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Delete' });
    expect(btn).toHaveClass('danger');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });
});

describe('LoadingState primitive', () => {
  it('exposes a polite status with the default localized label', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });
});

describe('ErrorState primitive', () => {
  it('shows a default message and triggers retry', () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong while loading. Please try again.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('ConfirmDialog primitive', () => {
  it('renders only when open and wires confirm/cancel', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        open={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
        title="Archive item?"
      />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <ConfirmDialog open onConfirm={onConfirm} onCancel={onCancel} title="Archive item?" />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Archive item?' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('ConfirmAction primitive', () => {
  it('confirms via the dialog, runs the action, and shows a success toast', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <ToastProvider>
        <ConfirmAction message="Remove it?" successToast="Removed." onConfirm={onConfirm}>
          Delete
        </ConfirmAction>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Removed.')).toBeInTheDocument();
  });

  it('does not run the action when cancelled', () => {
    const onConfirm = vi.fn();
    render(
      <ToastProvider>
        <ConfirmAction message="Remove it?" onConfirm={onConfirm}>
          Delete
        </ConfirmAction>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Toast primitive', () => {
  function Trigger() {
    const { notify } = useToast();
    return (
      <button type="button" onClick={() => notify('Saved', 'ok')}>
        go
      </button>
    );
  }

  it('shows a notification when notify is called', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
});
