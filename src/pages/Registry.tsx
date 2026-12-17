import { useMemo, useState } from 'react';
import { Badge, Empty, Stat, type Tone } from '../components/Stat';
import { registryCounts, resolveTemplate, validateRegistry, type IdentityStatus, type Resolution } from '../registry/registry';
import type { PageProps } from './context';

const STATUS_TONE: Record<IdentityStatus, Tone> = { canonical: 'good', alias: 'info', unverified: 'warn' };
const TRACKING: Record<string, string> = { weight_reps: 'weight × reps', bodyweight_reps: 'bodyweight reps', duration: 'seconds held' };

export function Registry({ state, version, refresh }: PageProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | IdentityStatus>('all');
  const [lookup, setLookup] = useState('TPL-902');
  const [result, setResult] = useState<Resolution | null>(null);
  const entries = useMemo(() => [...state.registry.values()], [state, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = registryCounts(entries);
  const issues = validateRegistry(entries);
  const q = query.trim().toLowerCase();
  const rows = entries.filter(
    (e) => (status === 'all' || e.status === status) && (!q || e.name.toLowerCase().includes(q) || e.templateId.toLowerCase().includes(q)),
  );

  function resolve(e: React.FormEvent) {
    e.preventDefault();
    const id = lookup.trim();
    if (!id) return;
    setResult(resolveTemplate(state.registry, id, `New exercise ${id}`));
    refresh();
  }

  return (
    <section aria-labelledby="registry-h">
      <h1 id="registry-h">Exercise registry</h1>
      <p className="muted">
        A workout app identifies each exercise by a template. Over time one movement collects several templates (renamed, duplicated,
        imported), and similar-sounding movements differ in ways that matter. The registry gives every movement one identity and records how
        it is measured.
      </p>

      <div className="grid cols-4">
        <Stat label="Templates" value={String(counts.total)} note={`${counts.canonical} canonical · ${counts.alias} aliases · ${counts.unverified} unverified`} />
        <Stat label="Measured in seconds" value={String(counts.duration)} note="holds: handstands, levers, L-sits" />
        <Stat label="Measured in reps" value={String(counts.reps)} note="weighted and bodyweight" />
        <Stat label="Can count toward goals" value={String(counts.goalEligible)} note="never aliases, assisted or unverified rows" />
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>Try a lookup</h2>
          <p className="small muted">
            Enter a template ID. Try <code>TPL-902</code> (an alias), <code>TPL-202</code> (an assisted variant) or an unknown ID such as{' '}
            <code>TPL-500</code>.
          </p>
          <form className="controls" onSubmit={resolve} style={{ marginBottom: 8 }}>
            <label>
              Template ID
              <input value={lookup} onChange={(e) => setLookup(e.target.value)} />
            </label>
            <button className="btn primary" type="submit">
              Resolve
            </button>
          </form>
          <div aria-live="polite">
            {result && (
              <div className="result">
                <p className="small" style={{ margin: 0 }}>
                  <code>{result.path.join(' → ')}</code>
                </p>
                <p className="small" style={{ margin: '4px 0 0' }}>
                  {result.created ? (
                    <>
                      Unknown template: added as <strong>unverified</strong>. It is kept, never guessed or merged by name, and cannot count toward a
                      goal until someone confirms it. Looking it up again reuses the same row.
                    </>
                  ) : result.entry.status === 'alias' ? (
                    <>
                      Alias: resolves to <strong>{result.canonical.name}</strong>. Its history counts as that exercise.
                    </>
                  ) : (
                    <>
                      <strong>{result.canonical.name}</strong> · {result.canonical.status} · {TRACKING[result.canonical.trackingType]}
                      {result.canonical.assistance !== 'none' ? ` · ${result.canonical.assistance}-assisted, so never goal-eligible` : ''}
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="card">
          <h2>Consistency checks</h2>
          {issues.length === 0 ? (
            <p className="small">
              <Badge tone="good">consistent</Badge> No duplicate templates, dangling or chained aliases, measurement mismatches, or ineligible rows
              marked as goal-eligible.
            </p>
          ) : (
            <ul className="plain small">
              {issues.map((i) => (
                <li key={i.templateId + i.code}>
                  <Badge tone="bad">{i.code}</Badge> {i.message}
                </li>
              ))}
            </ul>
          )}
          <p className="small muted">These checks run after every registry change; the tests also inject each kind of fault to prove they’re caught.</p>
        </div>
      </div>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <div className="controls" style={{ marginBottom: 8 }}>
          <label>
            Search
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="name or template ID" />
          </label>
          <label>
            Identity
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">all</option>
              <option value="canonical">canonical</option>
              <option value="alias">alias</option>
              <option value="unverified">unverified</option>
            </select>
          </label>
        </div>
        {rows.length === 0 ? (
          <Empty title="No exercises match.">Clear the search or choose another identity.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Template</th>
                <th scope="col">Name</th>
                <th scope="col">Identity</th>
                <th scope="col">Measured as</th>
                <th scope="col">Skill stage</th>
                <th scope="col">Equipment</th>
                <th scope="col">Goal-eligible</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.templateId}>
                  <td>
                    <code>{e.templateId}</code>
                  </td>
                  <td>
                    {e.name}
                    {e.canonicalOf && <div className="small muted">→ {state.registry.get(e.canonicalOf)?.name}</div>}
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[e.status]}>{e.status}</Badge>
                  </td>
                  <td>{TRACKING[e.trackingType]}</td>
                  <td>{e.family ? `${e.family} · ${e.stage}` : '—'}</td>
                  <td>
                    {e.equipment}
                    {e.assistance !== 'none' ? ` (${e.assistance}-assisted)` : ''}
                  </td>
                  <td>{e.goalEligible ? 'yes' : 'no'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
