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

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral';

/** A text badge; the icon is decorative, the words carry the meaning. */
export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const icon = { good: '✓', warn: '!', bad: '✕', info: '•', neutral: '–' }[tone];
  return (
    <span className={`badge ${tone}`}>
      <span aria-hidden="true">{icon}</span>
      {children}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty" role="status">
      <strong>{title}</strong>
      {children && <span className="small muted">{children}</span>}
    </div>
  );
}

export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${value}%` }} />
    </div>
  );
}
