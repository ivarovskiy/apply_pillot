import type { ReactNode } from 'react';

export type CalloutTone = 'info' | 'warn' | 'ok' | 'neutral';

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: CalloutTone;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`callout callout-${tone}`} role="note">
      {title && <p className="callout-title">{title}</p>}
      {children && <div className="callout-body">{children}</div>}
    </div>
  );
}
