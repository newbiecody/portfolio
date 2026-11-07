<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "Evaluating WebMCP for design QA — a short note";
  const description =
    "I looked at WebMCP as the way an agent could read a rendered UI and diff it against a Figma handoff in CI. It didn't fit that requirement, and this note covers why and where it does fit.";

  const stats = [
    { value: "Chrome 149–156", label: "origin trial window" },
    { value: "2", label: "APIs: imperative, declarative" },
    { value: "Human in the loop", label: "primary design goal" },
  ];

  const rows = [
    {
      axis: "Where it runs",
      webmcp: "In the page, in a browser the user has open",
      playwright: "Driven from outside; headless by default",
    },
    {
      axis: "What the page chooses to expose",
      webmcp: "Only the tools the site registers",
      playwright: "Whatever is in the DOM and computed styles",
    },
    {
      axis: "Needs the app's cooperation",
      webmcp: "Yes, someone has to write the tools",
      playwright: "No",
    },
    {
      axis: "Fits a CI pipeline",
      webmcp: "Not what it is designed for",
      playwright: "Yes",
    },
    {
      axis: "Best at",
      webmcp: "An agent acting on the page alongside a user",
      playwright: "Repeatable, unattended checks",
    },
  ];

  const imperative = `// Imperative API: register a JS function as a tool
await document.modelContext.registerTool({
  name: "get-button-styles",
  description: "Return computed styles for the primary button",
  inputSchema: { type: "object", properties: {} },
  async execute() {
    const el = document.querySelector("[data-testid=primary-button]");
    const s = getComputedStyle(el);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          backgroundColor: s.backgroundColor,
          borderRadius: s.borderRadius,
          fontSize: s.fontSize,
        }),
      }],
    };
  },
});`;

  const declarative = `<!-- Declarative API: annotate an existing form -->
<form toolname="search_tool"
      tooldescription="Search the catalogue"
      action="/search">
  <input type="text" name="query" />
</form>`;

  const playwright = `// Playwright: read the page from outside, no cooperation needed
const tree = await page.locator("main").ariaSnapshot();

const styles = await page.getByTestId("primary-button").evaluate((el) => {
  const s = getComputedStyle(el);
  return { backgroundColor: s.backgroundColor, borderRadius: s.borderRadius };
});
// then compare \`styles\` against values exported from the Figma tokens`;
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/webmcp" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/webmcp" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>Evaluating WebMCP for design QA</h1>
      <p class="subtitle">
        A short note on why a new browser standard didn't fit an
        internal QA tool at Vistra, and where I think it does.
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
      <SectionHeader text="The requirement" level={2} />
      <div class="prose">
        <p>
          I wanted design-versus-implementation QA that runs without a
          person watching. An agent would read the rendered UI as
          structured data, compare it with the Figma handoff, and report
          the differences, with the whole thing running in CI.
        </p>
        <p>
          WebMCP looked promising because it turns a page into structured
          data an agent can call. I did the evaluation as research and
          reading. The code on this page is illustrative and I haven't run
          it as a working QA tool.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What WebMCP is" level={2} />
      <div class="prose">
        <p>
          WebMCP is a proposal from the W3C Web Machine Learning Community
          Group. A page declares tools that a browser-based agent can
          discover and call. The mental model is an MCP server that lives
          in the browser tab and can reach the page's own state. Chrome
          runs an origin trial from version 149 through 156.
        </p>
        <p>
          There are two APIs. The imperative one registers a JavaScript
          function with a name, description, JSON Schema for its input, and
          an <code>execute</code> function:
        </p>
      </div>
      <pre class="diagram">{imperative}</pre>
      <div class="prose">
        <p>
          The declarative one annotates an HTML form, and the browser
          builds the tool schema from the form's fields:
        </p>
      </div>
      <pre class="diagram">{declarative}</pre>
      <div class="prose">
        <p>
          By default a user still has to click Submit on a declarative tool.
          A form can opt into agent submission with
          <code>toolautosubmit</code>.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Why it failed the requirement" level={2} />
      <div class="prose">
        <p>
          Chrome's documentation says the API is primarily designed for
          local browser workflows with a human in the loop. It adds that
          running tools in headless environments may be possible, so I
          wouldn't call headless impossible. But a CI job is the opposite
          of what the API is for.
        </p>
        <p>
          There is a second problem that matters more for QA. WebMCP only
          exposes what the site registers. To diff a UI against Figma I
          would first have to write tools in the app under test that return
          its styles and structure. That makes the check depend on the code
          it is checking.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What Playwright gives instead" level={2} />
      <div class="prose">
        <p>
          Playwright drives the page from outside, runs headless by
          default, and needs nothing from the app. An accessibility-tree
          snapshot gives the structure, and computed styles give the
          values to compare with exported Figma tokens.
        </p>
      </div>
      <pre class="diagram">{playwright}</pre>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>WebMCP</th>
              <th>Playwright</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as r (r.axis)}
              <tr>
                <th scope="row">{r.axis}</th>
                <td>{r.webmcp}</td>
                <td>{r.playwright}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <SectionHeader text="Where it does fit" level={2} />
      <div class="prose">
        <p>
          WebMCP suits the part of the work where a person and an agent
          share one page: an assistant filling a form or running a search
          while the user watches and can take over. The site owner decides
          what the agent can do, and calls run against the real page state
          instead of a scraped copy. For autonomous agents with no one
          watching, a server-side MCP server is the more natural home.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What I do now" level={2} />
      <div class="prose">
        <p>
          I now write down the requirement before I look at the tool. Here it was a check that runs unattended, gives the same result every run, and needs nothing from the app under test. WebMCP failed the first and the last. Playwright meets all three.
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
    font-size: 1.25rem;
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
    margin: 1rem 0;
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 12px;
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
    vertical-align: top;
    padding: 0.6rem 0.75rem;
    border-bottom: 1px solid var(--border);
  }
  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: none;
  }
  thead th {
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.55;
  }
  tbody th {
    font-weight: 600;
  }
  td {
    opacity: 0.75;
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
