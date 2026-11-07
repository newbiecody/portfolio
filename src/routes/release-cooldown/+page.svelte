<!-- TODO(Danson): apply this config to your repos before publishing -->
<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "A cooldown for new releases — a short note";
  const description =
    "Why a compromised publish pipeline can ship validly signed malware, how a release-age cooldown in pnpm, npm, Yarn and Bun narrows the window, and why editors have no equivalent.";

  const stats = [
    { value: "~6 min", label: "TanStack publish window" },
    { value: "84 / 42", label: "versions / packages" },
    { value: "7 days", label: "cooldown I recommend" },
  ];

  const managers = [
    { name: "pnpm", key: "minimumReleaseAge", since: "11 (default on)", unit: "minutes", def: "1440 (1 day)" },
    { name: "npm", key: "min-release-age", since: "11.10.0", unit: "days", def: "off" },
    { name: "Yarn", key: "npmMinimalAgeGate", since: "4.10.0", unit: "duration string", def: "1w per docs (verify)" },
    { name: "Bun", key: "install.minimumReleaseAge", since: "1.3", unit: "seconds", def: "off" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/release-cooldown" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/release-cooldown" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>A cooldown for new releases</h1>
      <p class="subtitle">
        A short note on the May 2026 TanStack and Nx Console compromises, and the setting that would have kept the npm one off my machine.
      </p>
    </header>

    <div class="stats">
      {#each stats as s (s.label)}
        <div class="stat">
          <div class="stat-value">{s.value}</div>
          <div class="stat-label">{s.label}</div>
        </div>
      {/each}
    </div>

    <section>
      <SectionHeader text="The threat model" level={2} />
      <div class="prose">
        <p>
          On May 11, 2026, an attacker published two malicious versions each of
          42 TanStack npm packages, 84 in total, inside a window of about six
          minutes. TanStack's release pipeline used trusted publishing, so the
          packages went out through the same path as a real release.
        </p>
        <p>
          According to TanStack's advisory, the attacker did not steal an npm
          token. They abused a <code>pull_request_target</code> workflow,
          poisoned the GitHub Actions cache, and pulled an OIDC token out of the
          runner. To the registry it was a normal publish from TanStack's real pipeline.
        </p>
        <p>
          Signing and provenance tell you where a package was built, not whether the build was clean. A compromised pipeline signs malware the same way it signs a real release.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Why a cooldown works" level={2} />
      <div class="prose">
        <p>
          Smash-and-grab attacks depend on speed. The malicious version has to
          be installed before anyone notices. A security researcher flagged the
          TanStack versions within about 20 minutes, and they were deprecated
          after that. A package manager that refuses to install anything
          younger than a few days never sees the bad version at all.
        </p>
        <p>
          The setting detects nothing. It gives other people time to notice, which is enough against this kind of attack.
        </p>
      </div>
      <pre class="diagram">{`  publish        detected       yanked
     │               │             │
     ▼               ▼             ▼
  ───●───────────────●─────────────●──────────────────▶ time
     │◀──── install here ────▶│
     │   (no cooldown: you    │
     │    get the malware)    │
                              │◀── cooldown window ──▶│
                                  (your install waits,
                                   version is gone
                                   before it is eligible)`}</pre>
    </section>

    <section>
      <SectionHeader text="Config, per package manager" level={2} />
      <div class="prose">
        <p>
          Units differ between tools, which is an easy way to get this wrong.
          pnpm counts minutes, npm counts days, Bun counts seconds.
        </p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tool</th>
              <th>Key</th>
              <th>Since</th>
              <th>Unit</th>
              <th>Default</th>
            </tr>
          </thead>
          <tbody>
            {#each managers as m (m.name)}
              <tr>
                <td>{m.name}</td>
                <td><code>{m.key}</code></td>
                <td>{m.since}</td>
                <td>{m.unit}</td>
                <td>{m.def}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div class="prose">
        <p>
          pnpm, in <code>pnpm-workspace.yaml</code>. Seven days is 10080
          minutes. <code>minimumReleaseAgeExclude</code> matches by package
          name and covers every version of it.
        </p>
      </div>
      <pre class="diagram">{`  # pnpm-workspace.yaml
  minimumReleaseAge: 10080
  minimumReleaseAgeExclude:
    - "some-package"`}</pre>
      <div class="prose">
        <p>npm, in <code>.npmrc</code>:</p>
      </div>
      <pre class="diagram">{`  # .npmrc
  min-release-age=7`}</pre>
      <div class="prose">
        <p>
          Yarn, in <code>.yarnrc.yml</code>. The exception list is
          <code>npmPreapprovedPackages</code>.
        </p>
      </div>
      <pre class="diagram">{`  # .yarnrc.yml
  npmMinimalAgeGate: "7d"
  npmPreapprovedPackages:
    - "some-package"`}</pre>
      <div class="prose">
        <p>Bun, in <code>bunfig.toml</code>. 604800 seconds is seven days.</p>
      </div>
      <pre class="diagram">{`  # bunfig.toml
  [install]
  minimumReleaseAge = 604800
  minimumReleaseAgeExcludes = ["some-package"]`}</pre>
      <div class="prose">
        <p>
          One thing that surprised me in Nx's postmortem: the contributor whose
          token was stolen resolved the malicious TanStack package during a
          <code>pnpm install</code>, and a <code>minimum-release-age</code>
          setting that would have blocked it was silently ignored by an
          outdated pnpm. A cooldown only works on a version of the tool that
          understands it, so the version is part of the config.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What it doesn't cover" level={2} />
      <div class="prose">
        <p>
          A cooldown closes one attack class. A payload that sits dormant until
          the cooldown has passed gets through. <code>event-stream</code> sat
          clean for months before it turned, and the XZ Utils backdoor took
          about two years to build.
        </p>
        <p>
          So I'm not protected. I'm harder to hit with the fast attacks, and that's all.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="The editor gap" level={2} />
      <div class="prose">
        <p>
          The same actor used credentials stolen in the TanStack compromise to
          publish a poisoned Nx Console, version 18.95.0, on May 18. Nx's
          postmortem puts the Marketplace copy live for about 11 minutes, with
          Nx's own telemetry showing roughly 6,000 activations. Reporting
          links the breach of GitHub's internal repositories to a developer
          who ran it.
        </p>
        <p>
          An extension is code that runs with your user's access, much like a
          dependency, but the Marketplace has no release-age gate. The
          closest thing in VS Code is the auto-update setting. Turning off
          <code>extensions.autoUpdate</code> and
          <code>extensions.autoCheckUpdates</code> stops the automatic
          pull, but it replaces a rule with manual discipline, which erodes.
          A frozen extension also keeps its known vulnerabilities.
        </p>
        <p>
          VS Code does document an <code>extensions.autoUpdateDelay</code>
          setting, in hours, that holds an update back after it is published.
          The docs give a default of 12. It helps, but twelve hours is much shorter than a week, and it
          only governs updates, not a fresh install.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="The trade-offs" level={2} />
      <div class="prose">
        <p>
          A cooldown delays security fixes too. If a CVE is published for a
          package I use, waiting a week for the patched release is the wrong
          call. That is what the exclude lists are for: I add the specific
          package, take the fix, and review it by hand.
        </p>
        <p>
          The other cost is friction. Automated update PRs open later, and
          pnpm 11's default has been reported to break Dependabot CI, because
          pnpm checks the age after resolving. A long window also means more
          exclude entries to maintain.
        </p>
        <p>
          I'd still set it. The cost is a week of lag on things I rarely need
          the same day, and the benefit is that I'm not the first person to
          install the next poisoned release.
        </p>
      </div>
    </section>
  </article>
</div>

<style>
  header h1 {
    font-family: var(--font-display);
    font-size: 2.5rem;
    font-weight: 700;
    margin-top: 1.25rem;
  }
  .backlink {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    text-decoration: none;
    color: inherit;
    opacity: 0.55;
    transition: opacity 0.2s ease;
  }
  .backlink:hover {
    opacity: 1;
  }
  .subtitle {
    margin-top: 0.75rem;
    opacity: 0.7;
    line-height: 1.6;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }
  @media (max-width: 600px) {
    .stats {
      grid-template-columns: 1fr;
    }
  }
  .stat {
    background: var(--bg);
    padding: 1rem 0.75rem;
    text-align: center;
  }
  .stat-value {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
  }
  .stat-label {
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.55;
    margin-top: 0.25rem;
  }
  .prose {
    display: grid;
    gap: 0.75rem;
    opacity: 0.75;
    line-height: 1.7;
    font-size: 0.925rem;
  }
  .prose code {
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  .diagram {
    width: fit-content;
    max-width: 100%;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    line-height: 1.35;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 1rem;
    margin: 1rem auto;
    overflow-x: auto;
    opacity: 0.85;
  }
  .table-wrap {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 12px;
    margin: 1rem 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
    line-height: 1.5;
  }
  th,
  td {
    text-align: left;
    padding: 0.6rem 0.75rem;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  th {
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.55;
    font-weight: 400;
  }
  td {
    opacity: 0.8;
  }
  td code {
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
