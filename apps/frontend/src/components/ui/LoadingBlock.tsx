export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="loading-block">
      {label}
    </p>
  );
}
