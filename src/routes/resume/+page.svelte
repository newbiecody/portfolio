<script lang="ts">
  import { experiences } from "../../constants";

  const siteUrl = "https://dansonkang.com";
  const title = "Danson Kang — Résumé";
  const description =
    "Résumé of Danson Kang, full-stack engineer in Singapore: experience, projects, skills and education.";

  const contacts = [
    { label: "dansonkang@gmail.com", href: "mailto:dansonkang@gmail.com" },
    { label: "dansonkang.com", href: siteUrl },
    { label: "github.com/newbiecody", href: "https://github.com/newbiecody" },
    {
      label: "linkedin.com/in/danson-kang-30829078",
      href: "https://www.linkedin.com/in/danson-kang-30829078/",
    },
  ];

  const projects = [
    {
      name: "Flatlas — Singapore HDB resale map",
      href: "https://flatlas.sg",
      stack: "Go · PostGIS · Martin · React · MapLibre GL · DuckDB · Docker",
      text: "Interactive map of every HDB resale since 1990, about a million sales across ten thousand blocks, with vector tiles served from PostGIS and a hedonic pricing model (test R² 0.94) that explains each block's price.",
    },
    {
      name: "Parking arrival prediction",
      href: "https://t.me/sgcarparkpredict_bot",
      stack: "TypeScript · Node · Postgres · grammY · Docker · GitHub Actions",
      text: "Telegram bot that logs every public carpark feed in Singapore every five minutes and predicts whether a lot will still be free on arrival; each carpark is backtested walk-forward before it may answer.",
    },
  ];

  const skills = [
    { group: "Frontend", items: "TypeScript, JavaScript, React, Next.js, Vue, Svelte" },
    { group: "Backend", items: "Node.js, Go, Java (Spring Boot), Python (FastAPI)" },
    { group: "Data", items: "PostgreSQL, PostGIS, MySQL, Redis, DuckDB" },
    { group: "Infra", items: "Docker, Caddy, GitHub Actions, Grafana, Prometheus" },
    { group: "AI tooling", items: "Amazon Bedrock, MCP, Claude Code" },
  ];

  const achievementText = (a: string | { text: string }) =>
    typeof a === "string" ? a : a.text;
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/resume" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/resume" />
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
</svelte:head>

<div class="page">
  <article class="resume">
    <header>
      <h1>Danson Kang</h1>
      <p class="role">Full-Stack Engineer · Singapore</p>
      <ul class="contacts">
        {#each contacts as c (c.href)}
          <li><a href={c.href}>{c.label}</a></li>
        {/each}
      </ul>
      <p class="summary">
        Full-stack engineer with 4+ years across TypeScript, Node.js, Go and
        Spring Boot. I care about query performance, security and verifying
        that things work in production, and I build with AI agents backed by
        test-driven development.
      </p>
      <button type="button" class="print-btn" onclick={() => window.print()}>
        Save as PDF
      </button>
    </header>

    <section>
      <h2>Experience</h2>
      {#each experiences as e (e.company + e.startDate)}
        <div class="entry">
          <div class="entry-head">
            <span class="entry-title">{e.title}, {e.company}</span>
            <span class="entry-date">{e.startDate} – {e.endDate ?? "Present"}</span>
          </div>
          <p class="entry-desc">{e.roleDesc}</p>
          {#if e.achievements?.length}
            <ul class="bullets">
              {#each e.achievements as a}
                <li>{achievementText(a)}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    </section>

    <section>
      <h2>Projects</h2>
      {#each projects as p (p.name)}
        <div class="entry">
          <div class="entry-head">
            <a class="entry-title" href={p.href}>{p.name}</a>
          </div>
          <p class="entry-stack">{p.stack}</p>
          <p class="entry-desc">{p.text}</p>
        </div>
      {/each}
    </section>

    <section>
      <h2>Skills</h2>
      <dl class="skills">
        {#each skills as s (s.group)}
          <dt>{s.group}</dt>
          <dd>{s.items}</dd>
        {/each}
      </dl>
    </section>

    <section>
      <h2>Education</h2>
      <div class="entry">
        <div class="entry-head">
          <span class="entry-title">
            Nanyang Technological University — B.Eng. (Hons) Computer Science
          </span>
          <span class="entry-date">Aug 2018 – Jun 2022</span>
        </div>
      </div>
    </section>
  </article>
</div>

<style>
  .role {
    margin-top: 8px;
    font-size: 1.12em;
  }
  .contacts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 24px;
    margin-top: 16px;
    font-size: 0.88em;
  }
  .summary {
    max-width: 62ch;
    margin-top: 20px;
  }
  .print-btn {
    min-height: 44px;
    margin-top: 12px;
    font-size: 0.88em;
    text-decoration: underline 1px rgb(11 40 54 / 0.45);
    text-underline-offset: 0.28em;
  }
  .print-btn:hover {
    text-decoration-color: currentColor;
  }
  .resume section > .entry + .entry {
    margin-top: 36px;
  }
  .entry-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 16px;
  }
  .entry-title {
    font-size: 1.18em;
    font-weight: 500;
    line-height: 1.3;
  }
  .entry-date,
  .entry-stack {
    color: var(--soft);
    font-size: 0.88em;
  }
  .entry-stack,
  .entry-desc {
    margin-top: 0.35em;
  }
  .entry-desc,
  .bullets li {
    max-width: 68ch;
  }
  .bullets {
    display: grid;
    gap: 0.5em;
    margin-top: 0.7em;
    padding-left: 1.1em;
    list-style: disc;
  }
  .skills {
    display: grid;
    grid-template-columns: 8em 1fr;
    gap: 0.6em 1em;
  }
  .skills dt {
    font-weight: 600;
  }
  @media (max-width: 600px) {
    .skills {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .skills dd {
      margin-bottom: 0.6em;
    }
  }

  /* Print is the PDF: white paper, no site chrome, tight enough for two pages. */
  @media print {
    @page {
      margin: 14mm 16mm;
    }
    :global(body) {
      background: #fff;
      font-size: 10pt;
      line-height: 1.5;
    }
    .print-btn {
      display: none;
    }
    .summary,
    .entry-desc,
    .bullets li {
      max-width: none;
    }
    .resume,
    .resume header {
      padding: 0;
      background: none;
      clip-path: none;
    }
    .resume h1 {
      font-size: 24pt;
    }
    .resume section {
      display: block;
      margin: 14pt 0 0;
      padding: 10pt 0 0;
    }
    .resume section > h2 {
      margin-bottom: 8pt;
      font-size: 14pt;
      break-after: avoid;
    }
    .resume section > .entry + .entry {
      margin-top: 12pt;
    }
    .entry {
      break-inside: avoid;
    }
    .bullets {
      gap: 0.25em;
      margin-top: 0.35em;
    }
    .skills {
      grid-template-columns: 8em 1fr;
      gap: 0.3em 1em;
    }
    .skills dd {
      margin: 0;
    }
  }
</style>
