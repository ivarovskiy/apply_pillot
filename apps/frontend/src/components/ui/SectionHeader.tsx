import type { ReactNode } from 'react';

export function SectionHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="section-header">
      <h3>{title}</h3>
      {children}
    </div>
  );
}
