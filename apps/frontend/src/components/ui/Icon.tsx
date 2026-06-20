export type IconName =
  | 'overview'
  | 'profile'
  | 'resumes'
  | 'vacancies'
  | 'matches'
  | 'documents'
  | 'applications'
  | 'check'
  | 'arrow'
  | 'dot';

const PATHS: Record<IconName, string> = {
  overview: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  resumes: 'M7 3h7l5 5v13H7V3Zm7 0v5h5M9 13h6M9 17h6',
  vacancies: 'M4 7h16v13H4V7Zm5 0V4h6v3M4 12h16',
  matches: 'M4 12h4l2 6 4-14 2 6h4',
  documents: 'M7 3h7l5 5v13H7V3Zm0 9h10M7 16h10',
  applications: 'M5 4h14v16l-7-3-7 3V4Z',
  check: 'M5 13l4 4L19 7',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  dot: 'M12 12h.01',
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
