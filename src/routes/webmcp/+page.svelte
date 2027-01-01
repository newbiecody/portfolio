<script lang="ts">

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
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article>
    <header>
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
      <h2>The requirement</h2>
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
      <h2>What WebMCP is</h2>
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
      <pre>{imperative}</pre>
      <div class="prose">
        <p>
          The declarative one annotates an HTML form, and the browser
          builds the tool schema from the form's fields:
        </p>
      </div>
      <pre>{declarative}</pre>
      <div class="prose">
        <p>
          By default a user still has to click Submit on a declarative tool.
          A form can opt into agent submission with
          <code>toolautosubmit</code>.
        </p>
      </div>
    </section>

    <section>
      <h2>Why it failed the requirement</h2>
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
      <h2>What Playwright gives instead</h2>
      <div class="prose">
        <p>
          Playwright drives the page from outside, runs headless by
          default, and needs nothing from the app. An accessibility-tree
          snapshot gives the structure, and computed styles give the
          values to compare with exported Figma tokens.
        </p>
      </div>
      <pre>{playwright}</pre>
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
      <h2>Where it does fit</h2>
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
      <h2>What I do now</h2>
      <div class="prose">
        <p>
          I now write down the requirement before I look at the tool. Here it was a check that runs unattended, gives the same result every run, and needs nothing from the app under test. WebMCP failed the first and the last. Playwright meets all three.
        </p>
      </div>
    </section>
  </article>
</div>
