<script lang="ts">

  const siteUrl = "https://dansonkang.com";
  const title = "Two minutes to under a second — a short note";
  const description =
    "How restructuring one CRM query to narrow its data before a join took an API from 1–2 minutes to under a second.";

  const stats = [
    { value: "1–2 min", label: "before" },
    { value: "<1 s", label: "after" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/crm-query" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/crm-query" />
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article>
    <header>
      <h1>Two minutes to under a second</h1>
      <p class="subtitle">
        A short note on one slow query in a CRM at DCS Card Center, and the
        rewrite that fixed it.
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
      <h2>The problem</h2>
      <div class="prose">
        <p>
          Several processes in our CRM depended on one API call that fetched
          data from the database. That call took one to two minutes. The
          query joined two tables in full and only narrowed the result down
          afterwards, so the database built a large intermediate result and
          then discarded most of it.
        </p>
      </div>
    </section>

    <section>
      <h2>The fix: narrow first, join second</h2>
      <div class="prose">
        <p>
          I rewrote the query so a CTE first selects only the rows the process
          actually needs. The join then runs against that small subset instead
          of the whole table.
        </p>
      </div>
      <pre>{`  before
  table A  (all rows) ─┐
                       ├─ JOIN ─▶ large result ─▶ narrow ─▶ few rows
  table B  (all rows) ─┘

  after
  table A ─▶ CTE: narrow ─▶ small subset ─┐
                                          ├─ JOIN ─▶ few rows
  table B ────────────────────────────────┘`}</pre>
      <div class="prose">
        <p>
          The work a join does grows with the number of rows going into it.
          Shrinking one side before the join cut that work, and the API went
          from one to two minutes to under a second.
        </p>
      </div>
    </section>

    <section>
      <h2>The lesson</h2>
      <div class="prose">
        <p>
          The win wasn't the <code>WITH</code> keyword itself. It was changing
          the order of the work. If the database had been narrowing the data
          before the join on its own, the original query would already have
          been fast. Restructuring the query made that order explicit. When a
          query is slow now, the first thing I check is how many rows reach
          each join.
        </p>
      </div>
    </section>
  </article>
</div>
