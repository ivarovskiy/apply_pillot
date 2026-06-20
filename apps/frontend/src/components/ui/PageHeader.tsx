export function PageHeader({
  title,
  description,
  id,
}: {
  title: string;
  description?: string;
  id?: string;
}) {
  return (
    <div className="page-header">
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
