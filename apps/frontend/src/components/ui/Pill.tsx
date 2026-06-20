import type { ReactNode } from 'react';
import type { Tone } from '../../lib/i18n/display';

/** Presentational coloured pill for an already-localized label. */
export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
