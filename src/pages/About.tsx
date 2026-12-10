export function About() {
  return (
    <section aria-labelledby="about-h" className="card">
      <h1 id="about-h">About this demo</h1>
      <p>
        Performance OS is a production system that integrates Hevy (workout tracking), Notion (structured data) and Claude (scheduled AI
        automations). It syncs training data nightly, checks its own integrity and writes daily and weekly coaching reviews.
      </p>
      <p>
        This page is a <strong>public showcase</strong>. It reimplements the core ideas in a simplified form so they can be explored safely:
      </p>
      <ul>
        <li>All data is synthetic, generated from a fixed seed. No real person&apos;s training history is included.</li>
        <li>Integrations are mocks. Nothing connects to a workout app, a database workspace or an AI service.</li>
        <li>The weekly review is rule-generated and labelled as simulated.</li>
        <li>The production prompts, schemas and business rules are private and are not part of this repository.</li>
      </ul>
      <p>
        Designed and directed by Byal Thomas; built with Claude (Anthropic) as the AI development partner. The{' '}
        <a href="https://github.com/ByalThomas/performance-os" rel="noopener noreferrer">
          source code and documentation
        </a>{' '}
        explain who did what, the architecture and the design decisions.
      </p>
    </section>
  );
}
