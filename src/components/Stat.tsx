export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {note && <div className="muted small">{note}</div>}
    </div>
  );
}

export function StatusBadge({ ok, okText = 'Pass', badText = 'Needs review' }: { ok: boolean; okText?: string; badText?: string }) {
  return (
    <span className={`badge ${ok ? 'good' : 'warn'}`}>
      <span aria-hidden="true">{ok ? '✓' : '!'}</span>
      {ok ? okText : badText}
    </span>
  );
}
