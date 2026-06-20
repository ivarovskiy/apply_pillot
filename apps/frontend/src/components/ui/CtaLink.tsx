import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function CtaLink({
  to,
  children,
  variant = 'primary',
}: {
  to: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <Link to={to} className={`cta cta-${variant}`}>
      {children}
    </Link>
  );
}
