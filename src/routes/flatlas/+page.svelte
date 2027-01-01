<script lang="ts">
  import { base } from "$app/paths";

  const siteUrl = "https://dansonkang.com";
  const title = "Flatlas — a case study";
  const description =
    "How Flatlas maps every Singapore HDB resale transaction since 1990: PostGIS vector tiles, a Go API, a pricing model, and the problems I had to solve along the way.";

  let embedLoaded = $state(false);

  const stats = [
    { value: "~1M", label: "resale transactions" },
    { value: "~10k", label: "blocks geocoded" },
    { value: "98.6%", label: "geocode match rate" },
    { value: "0.94", label: "price model test R²" },
    { value: "5.6%", label: "mean price error" },
    { value: "36 yrs", label: "of data, 1990–present" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/flatlas" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/flatlas" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article>
    <header>
      <h1>Flatlas</h1>
      <p class="subtitle">
        An interactive map of every resale of a Singapore public housing (HDB)
        flat since 1990, live at
        <a href="https://flatlas.sg" target="_blank" rel="noopener noreferrer"
          >flatlas.sg</a
        >. This page covers how it is built.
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
      <h2>What it is</h2>
      <div class="prose">
        <p>
          Singapore publishes every public housing (HDB) resale as open data,
          but as CSV files from five periods with different formats. Flatlas
          turns them into a map with three zoom levels: towns shaded by price,
          then a dot for each block, then 3D buildings drawn from their real
          footprints. Prices can be shown with or without inflation, and a
          pricing model explains <em>why</em> a block costs what it does.
        </p>
      </div>
    </section>

    <section>
      <h2>Try it</h2>
      <div class="embed">
        {#if embedLoaded}
          <iframe
            src="https://flatlas.sg"
            title="Flatlas — live map"
            loading="lazy"
            allow="fullscreen"
          ></iframe>
        {:else}
          <button class="embed-poster" onclick={() => (embedLoaded = true)}>
            <video
              src="{base}/images/flatlas.mp4"
              autoplay
              loop
              muted
              playsinline
              aria-hidden="true"
            ></video>
            <span class="embed-cta">▶ Load the live map</span>
          </button>
        {/if}
      </div>
    </section>

    <section>
      <h2>Architecture</h2>
      <div class="prose">
        <p>
          The main decision was to have one database with two separate ways out
          of it. Vector tiles are for <em>drawing</em> the map, and a JSON API
          is for <em>interacting</em> with it.
        </p>
      </div>
      <figure
        class="arch"
        role="img"
        aria-label="PostGIS is the source of truth. It feeds Martin with vector tiles for rendering, and the Go API with bounding-box SQL queries for interaction. Both serve the React and MapLibre GL client."
      >
        <svg class="arch-h" viewBox="0 0 960 280" aria-hidden="true">
          <defs>
            <marker id="arch-arrow-h" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path class="arrowhead" d="M0 0 10 5 0 10z" />
            </marker>
          </defs>
          <path class="edge" d="M250 105 C 320 105, 330 70, 392 70" marker-end="url(#arch-arrow-h)" />
          <path class="edge" d="M250 175 C 320 175, 330 210, 392 210" marker-end="url(#arch-arrow-h)" />
          <path class="edge" d="M610 70 C 670 70, 670 105, 722 105" marker-end="url(#arch-arrow-h)" />
          <path class="edge" d="M610 210 C 670 210, 670 175, 722 175" marker-end="url(#arch-arrow-h)" />
          <text class="edge-label" x="321" y="68" text-anchor="middle">MVT tiles</text>
          <text class="edge-label" x="321" y="228" text-anchor="middle">SQL · bbox</text>
          <text class="edge-label" x="666" y="68" text-anchor="middle">render</text>
          <text class="edge-label" x="666" y="228" text-anchor="middle">interact</text>

          <rect class="node node-source" x="20" y="50" width="230" height="180" rx="12" />
          <text class="tag" x="42" y="84">Source of truth</text>
          <text class="title" x="42" y="114">PostGIS</text>
          <text class="sub" x="42" y="150">transactions · blocks</text>
          <text class="sub" x="42" y="172">matviews · model coefs</text>

          <rect class="node" x="400" y="20" width="210" height="100" rx="12" />
          <text class="title" x="422" y="62">Martin</text>
          <text class="sub" x="422" y="90">vector tile server</text>

          <rect class="node" x="400" y="160" width="210" height="100" rx="12" />
          <text class="title" x="422" y="202">Go API</text>
          <text class="sub" x="422" y="230">transaction history</text>

          <rect class="node" x="730" y="50" width="210" height="180" rx="12" />
          <text class="tag" x="752" y="84">Browser · React</text>
          <text class="title" x="752" y="114">MapLibre GL</text>
          <text class="sub" x="752" y="150">3 zoom tiers</text>
          <text class="sub" x="752" y="172">1 price ramp</text>
        </svg>

        <svg class="arch-v" viewBox="0 0 360 510" aria-hidden="true">
          <defs>
            <marker id="arch-arrow-v" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path class="arrowhead" d="M0 0 10 5 0 10z" />
            </marker>
          </defs>
          <path class="edge" d="M110 120 C 110 165, 90 165, 90 202" marker-end="url(#arch-arrow-v)" />
          <path class="edge" d="M250 120 C 250 165, 270 165, 270 202" marker-end="url(#arch-arrow-v)" />
          <path class="edge" d="M90 300 C 90 345, 110 345, 110 382" marker-end="url(#arch-arrow-v)" />
          <path class="edge" d="M270 300 C 270 345, 250 345, 250 382" marker-end="url(#arch-arrow-v)" />
          <text class="edge-label" x="88" y="166" text-anchor="end">MVT tiles</text>
          <text class="edge-label" x="272" y="166">SQL · bbox</text>
          <text class="edge-label" x="88" y="346" text-anchor="end">render</text>
          <text class="edge-label" x="272" y="346">interact</text>

          <rect class="node node-source" x="30" y="10" width="300" height="110" rx="12" />
          <text class="tag" x="50" y="38">Source of truth</text>
          <text class="title" x="50" y="64">PostGIS</text>
          <text class="sub" x="50" y="88">transactions · blocks</text>
          <text class="sub" x="50" y="106">matviews · model coefs</text>

          <rect class="node" x="10" y="210" width="160" height="90" rx="12" />
          <text class="title" x="28" y="248">Martin</text>
          <text class="sub" x="28" y="272">vector tiles</text>

          <rect class="node" x="190" y="210" width="160" height="90" rx="12" />
          <text class="title" x="208" y="248">Go API</text>
          <text class="sub" x="208" y="272">txn history</text>

          <rect class="node" x="30" y="390" width="300" height="110" rx="12" />
          <text class="tag" x="50" y="418">Browser · React</text>
          <text class="title" x="50" y="444">MapLibre GL</text>
          <text class="sub" x="50" y="468">3 zoom tiers · 1 price ramp</text>
        </svg>
      </figure>
      <div class="prose">
        <p>
          Tiles come straight out of PostGIS through <code>ST_AsMVT</code>,
          served by Martin. When you click a block, its sales history and price
          explanation come from a small Go API. An earlier version of that API
          fetched the sales of every block in view, with a row cap ordered by
          date. In dense areas the cap silently dropped whole blocks. I wrote a
          <a href="{base}/viewport-limit">short note</a> on that bug.
        </p>
        <p>
          The database, tile server, API and data pipeline all run in Docker on
          a single small VM. Nothing here needs more than that.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 1: addresses without coordinates</h2>
      <div class="prose">
        <p>
          The data has addresses but no coordinates. Looking up a million rows
          would be wasteful, because they cover only about 10,000 blocks. So
          each block is looked up once and the result is kept. The harder
          problem is that Singapore's official address search also returns near
          matches. Search for "JALAN BATU" and you can get "JALAN JAMBU BATU".
          That puts a Kallang block eight kilometres away in Bukit Timah, with
          no error to catch.
        </p>
        <p>
          So every result is checked against the block number and road name
          before it is accepted. Blocks that can't be found are skipped and
          logged, not given a wrong position. A second pass finds any block more
          than 5&nbsp;km from the centre of its town and looks it up again,
          preferring the match nearest the centre. In the end 98.6% of blocks
          were matched. Most of the rest have been demolished.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 2: which inflation to use</h2>
      <div class="prose">
        <p>
          $180k in 1995 bought far more than $180k does in 2026, so the map
          shows inflation-adjusted prices by default. The question is
          <em>which</em> index to adjust by. The first version used HDB's own
          Resale Price Index, and the results made no sense. Adjusting housing
          prices by a housing price index removes the rise in housing prices, so
          1990s flats looked as expensive as today's. That index has risen
          roughly 8× since 1990, while consumer prices have risen about 1.9×.
        </p>
        <p>
          Flatlas now adjusts by the consumer price index (CPI, All Items). That
          answers the question people are asking: "what is that in today's
          money?" Both prices are worked out in advance and sent together, so
          switching between them is instant. The choice affects a million rows,
          so getting it right mattered more than any decision about how the map
          looks.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 3: explaining a price</h2>
      <div class="prose">
        <p>
          The "why this price" panel uses a hedonic regression, a model that
          prices a flat as the sum of its features. Those are the flat itself
          (area, storey, remaining lease), its location (distance to MRT and the
          city centre, plot ratio, nearby commercial or industrial land) and the
          month of sale. Where a straight line doesn't fit, such as remaining
          lease, the model uses a curve. On sales it hasn't seen, it has an R²
          of 0.94 and a mean error of 5.6%, and 84% of its predictions are
          within 10% of the price.
        </p>
        <p>
          A feature only goes in if it improves accuracy on sales the model
          hasn't seen. Several sensible ones didn't, including walking distance
          instead of straight-line distance, floor height relative to the
          building, and separate yearly trends per town. I record each rejection
          so I don't test it again.
        </p>
        <p>
          I also check that the live site calculates features the same way as
          the code that fits the model. One bug made every block's MRT distance
          zero. The SQL was valid, but a column name inside a subquery pointed
          to the wrong table. Every explanation was off by the full value of
          living next to a station. I found it by measuring the average error
          over random blocks, and I now repeat that check whenever a new model
          ships.
        </p>
      </div>
    </section>

    <section>
      <h2>Stack</h2>
      <div class="prose">
        <p>
          PostGIS · Martin · Go · DuckDB ETL · Python · React · TypeScript ·
          MapLibre GL · Caddy · Docker
        </p>
        <p>
          <a href="https://flatlas.sg" target="_blank" rel="noopener noreferrer"
            >Open Flatlas →</a
          >
        </p>
      </div>
    </section>
  </article>
</div>

<style>
  .embed {
    border: 1px solid var(--rule);
  }
  .embed iframe {
    display: block;
    width: 100%;
    height: clamp(420px, 78vh, 640px);
    border: 0;
  }
  .embed-poster {
    position: relative;
    display: block;
    width: 100%;
  }
  .embed-poster video {
    display: block;
    width: 100%;
  }
  .embed-cta {
    position: absolute;
    left: 0;
    bottom: 0;
    padding: 12px 20px;
    background: var(--panel);
    text-decoration: underline 1px rgb(11 40 54 / 0.45);
    text-underline-offset: 0.28em;
  }
  .embed-poster:hover .embed-cta {
    text-decoration-color: currentColor;
  }
</style>
