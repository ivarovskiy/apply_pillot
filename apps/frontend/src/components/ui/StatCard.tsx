import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

export function StatCard({
  id,
  icon,
  title,
  value,
  hint,
  to,
  cta,
  badge,
}: {
  id: string;
  icon: IconName;
  title: string;
  value: string;
  hint?: ReactNode;
  to: string;
  cta: string;
  badge?: ReactNode;
}) {
  return (
    <article className="stat-card" data-testid={`card-${id}`}>
      <div className="stat-card-head">
        <span className="stat-icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <h3>{title}</h3>
        {badge}
      </div>
      <p className="stat-value">{value}</p>
      {hint && <p className="stat-hint">{hint}</p>}
      <Link to={to} className="stat-cta">
        {cta} <Icon name="arrow" size={15} />
      </Link>
    </article>
  );
}
