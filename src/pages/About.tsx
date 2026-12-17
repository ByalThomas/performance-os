import type { PageProps } from './context';

export function About({ go }: PageProps) {
  return (
    <section aria-labelledby="about-h" className="card">
      <h1 id="about-h">About this demo</h1>
      <p>
        Performance OS is a production system that integrates Hevy (workout tracking), Notion (structured data) and Claude (scheduled AI
        automations). It syncs training data nightly, checks its own integrity and writes a daily brief and a weekly review. I use it every day
        for my own training.
      </p>
      <p>
        This site is a <strong>public showcase</strong>. It re-implements the core ideas in a simplified form so they can be explored safely:
      </p>
      <ul>
        <li>All data is synthetic, generated from a fixed seed. No real person&apos;s training history or health information is included.</li>
        <li>Integrations are mocks. Nothing connects to a workout app, a database workspace or an AI service, and there are no credentials.</li>
        <li>The daily brief and weekly review are rule-generated and labelled as simulated.</li>
        <li>The production prompts, schemas, identifiers and business rules are private and are not part of this repository.</li>
        <li>Everything resets when you reload the page.</li>
      </ul>
      <h2>Who did what</h2>
      <p>
        I defined the problem and requirements, designed the data model, workflows and rules, made the product decisions, and reviewed and
        validated the work. Claude (Anthropic) wrote most of the code, tests and documentation under my direction. The{' '}
        <a href="#architecture" onClick={(e) => (e.preventDefault(), go('architecture'))}>
          Architecture
        </a>{' '}
        page and the{' '}
        <a href="https://github.com/ByalThomas/performance-os" rel="noopener noreferrer">
          repository
        </a>{' '}
        explain the design, the decisions and the AI-assisted process in detail.
      </p>
      <p className="small muted">© Byal Thomas · All rights reserved. Built with React, TypeScript and Vite.</p>
    </section>
  );
}
