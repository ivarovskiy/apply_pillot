import type { HTMLAttributes, ReactNode } from 'react';

/** Lightweight surface container (`.card`). */
export function Card({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={['card', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}

/** Larger padded section container (`.panel`), optionally titled. */
export function Panel({
  title,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { title?: string; children: ReactNode }) {
  return (
    <section className={['panel', className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}
