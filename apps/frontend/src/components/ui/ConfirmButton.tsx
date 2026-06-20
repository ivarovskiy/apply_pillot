import type { ReactNode } from 'react';

/**
 * A destructive action button that asks for confirmation before running. Uses a
 * native confirm so every delete/archive has an explicit, accessible prompt.
 */
export function ConfirmButton({
  confirm,
  onConfirm,
  children,
  className = 'ghost danger',
  ariaLabel,
}: {
  confirm: string;
  onConfirm: () => void | Promise<void>;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel}
      onClick={() => {
        if (typeof window !== 'undefined' && window.confirm(confirm)) void onConfirm();
      }}
    >
      {children}
    </button>
  );
}
