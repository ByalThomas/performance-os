import type { PageProps } from './context';

const EXPLORE = [
  { id: 'overview', title: 'Dashboard', text: 'Today’s brief, training adherence, skill progress and strength trends in one view.' },
  { id: 'achievements', title: 'Achievement Vault', text: 'Personal records with the value they beat, baselines and improvements — and why some rows are held for review.' },
  { id: 'block', title: 'Training block', text: 'A six-week plan compared with what was actually done — with recovery days scored fairly.' },
  { id: 'skills', title: 'Skills', text: 'Why a 75-second hold against a wall doesn’t count toward a freestanding goal.' },
  { id: 'sync', title: 'Sync Lab', text: 'Cause an outage, tamper with the configuration or interrupt a backfill, and watch it recover.' },
  { id: 'registry', title: 'Exercise registry', text: 'How one movement logged under several names becomes one trustworthy record.' },
  { id: 'architecture', title: 'Architecture', text: 'Data flow, database relationships, design decisions and testing.' },
];

const REAL_VS_DEMO: [string, string, string][] = [
  ['Workout data', 'Read on a schedule from the athlete’s workout app (Hevy)', 'Generated from a fixed seed; no real person'],
  ['Database', 'Related Notion databases', 'In-memory store in your browser'],
  ['Nightly sync, daily brief, weekly review', 'Scheduled Claude runs following written specifications', 'Deterministic rules that mirror the same logic'],
  ['Integrity checks', 'Run on every sync', 'Run on every simulated sync; you can trigger failures'],
  ['Safe mode, block adherence, resumable backfill', 'Built and tested; awaiting deployment', 'Fully working here; try them in the Sync Lab and Block pages'],
  ['Exercise registry', 'Every logged movement, with tracking types and aliases', '24 synthetic rows'],
  ['Achievements, plateau states, record context', 'Scheduled Claude runs following written rules; deployed December 2026', 'Deterministic code implementing the same rules on synthetic data'],
];

export function Start({ go, startTour }: PageProps) {
  return (
    <section aria-labelledby="start-h">
      <div className="hero">
        <p className="eyebrow">Portfolio project · AI-assisted systems design</p>
        <h1 id="start-h">Performance OS</h1>
        <p className="lede">
          A system I designed and built with AI that turns messy workout logs into data a coach can trust: it syncs training records every
          night, checks them for errors, tracks progress toward goals and writes a daily plan.
        </p>
        <div className="cta">
          <button className="btn primary large" onClick={startTour}>
            Take the 60-second tour
          </button>
          <button className="btn large" onClick={() => go('overview')}>
            Open the dashboard
          </button>
          <button className="btn large" onClick={() => go('sync')}>
            Break the sync
          </button>
        </div>
      </div>

      <div className="grid cols-3" style={{ marginTop: 16 }}>
        <div className="card">
          <h2>The problem</h2>
          <p className="small">
            Workout apps record what you did, but not whether the record is correct, whether you are on track or what to do next. Data drifts:
            one exercise ends up under three names, units get mixed, and a good-looking number may have been done with assistance.
          </p>
        </div>
        <div className="card">
          <h2>What I built</h2>
          <p className="small">
            An automated pipeline between a workout app, a database and an AI assistant. It imports and validates every set, keeps one identity
            per exercise, separates verified results from unverified ones, and produces a daily brief and a weekly review.
          </p>
        </div>
        <div className="card">
          <h2>Why it matters</h2>
          <p className="small">
            The same problems appear in any business that relies on data from other tools: duplicates, unclear identities, silent errors and
            reports that can’t be trusted. This project is how I approach them: define the rules, automate them, and prove they hold.
          </p>
        </div>
      </div>

      <h2 style={{ marginTop: 24 }}>Explore</h2>
      <div className="grid cols-3">
        {EXPLORE.map((e) => (
          <button key={e.id} className="card explore" onClick={() => go(e.id)}>
            <strong>{e.title} →</strong>
            <span className="small muted">{e.text}</span>
          </button>
        ))}
      </div>

      <div className="grid cols-2" style={{ marginTop: 24 }}>
        <div className="card table-wrap">
          <h2>What’s real and what’s simulated</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">In production (private)</th>
                <th scope="col">In this demo</th>
              </tr>
            </thead>
            <tbody>
              {REAL_VS_DEMO.map(([cap, prod, demo]) => (
                <tr key={cap}>
                  <th scope="row">{cap}</th>
                  <td>{prod}</td>
                  <td>{demo}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small" style={{ marginTop: 8 }}>
            The production system is private. This demo re-implements its core ideas so they can be explored safely.
          </p>
        </div>
        <div className="card">
          <h2>Who did what</h2>
          <ul className="plain small">
            <li>
              <strong>Me (Byal Thomas):</strong> defined the problem and requirements, designed the data model, workflows and rules, made the
              product decisions, reviewed and validated every change, and ran the system in daily use.
            </li>
            <li>
              <strong>Claude (Anthropic’s AI):</strong> wrote most of the code, prompts, tests and documentation under my direction, and ran the
              audits and checks I specified.
            </li>
          </ul>
          <p className="small muted" style={{ marginTop: 8 }}>
            Details: <a href="#architecture" onClick={(e) => (e.preventDefault(), go('architecture'))}>Architecture</a> and the case study in
            the repository.
          </p>
        </div>
      </div>
    </section>
  );
}
