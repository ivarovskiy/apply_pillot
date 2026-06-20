import type { ReactNode } from 'react';

export function WorkspaceHeader({
  title,
  subtitle,
  actions,
  id,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  id?: string;
}) {
  return (
    <header className="workspace-header">
      <div>
        <h2 id={id}>{title}</h2>
        {subtitle && <p className="workspace-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="workspace-actions">{actions}</div>}
    </header>
  );
}
