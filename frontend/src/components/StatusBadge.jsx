export default function StatusBadge({ status }) {
  const safe = (status || 'unknown').toLowerCase();
  const label = safe.replace(/_/g, ' ');
  return <span className={`badge badge-${safe}`}>{label}</span>;
}
