<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "The crow beat the commuter — a short note";
  const description =
    "Swapping straight-line distances for real OneMap transit routes made Flatlas's pricing model worse. I re-ran the experiment to find out why.";

  const stats = [
    { value: "0.9342 → 0.9266", label: "test R², after the swap" },
    { value: "0.94", label: "routed vs straight-line CBD distance" },
    { value: "+0.0007", label: "R², routed features added on top" },
  ];

  const ablations = [
    { change: "Keep both, add routed km + transfers", delta: "+0.0007" },
    { change: "Replace CBD distance with routed km", delta: "−0.0014" },
    { change: "Replace CBD distance with routed km + transfers", delta: "−0.0007" },
    { change: "Replace both with routed km + transfers", delta: "−0.0081" },
    { change: "Drop MRT distance, change nothing else", delta: "−0.0142" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/transit-routing" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/transit-routing" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>The crow beat the commuter</h1>
      <p class="subtitle">
        A short note on replacing straight-line distances in
        <a href="{base}/flatlas">Flatlas</a>'s pricing model with real transit
        routes, and what the model did with them.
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
      <SectionHeader text="The experiment" level={2} />
      <div class="prose">
        <p>
          Flatlas prices a flat with a hedonic regression: log price against
          floor area, storey, remaining lease, flat type, month of sale, town
          and a handful of location terms. Two of those terms are the plainest
          in the model: straight-line distance to the CBD and to the nearest
          MRT station. Nobody commutes as the crow flies, so I tried to replace
          them with a real route.
        </p>
        <p>
          For each of about 10,000 blocks I asked OneMap's public-transport
          routing for a trip to Raffles Place at 08:00 on the next weekday. I
          kept two numbers from each route: the distance summed over its walk,
          bus and train legs, and the number of transfers. I didn't store travel time, so the feature was routed distance plus transfers. Routes came back for
          9,879 of 10,094 blocks, and the rest took the median.
        </p>
        <p>
          The test was a controlled swap. Same transactions, same 80/20 random
          split, the routed features in place of the two straight-line ones.
          The out-of-sample R² fell from 0.9342 to 0.9266, mean absolute
          percentage error rose from 5.97% to 6.40%, and the share of flats
          priced within 10% fell from 82.3% to 80%. I reverted the model the
          same day.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Checking why" level={2} />
      <div class="prose">
        <p>
          When I reverted it I had two guesses about why. I had the data to check both, so I re-ran the experiment on today's database: 154,330 resales from
          January 2021 to October 2026, five random splits instead of one.
        </p>
        <p>
          The drop reproduced. On the model as it was in July, the swap cost
          0.0081 R² on average (0.9319 to 0.9237, spread across seeds under
          0.001). On the model that ships now, with month effects, splines and
          per-block offsets, the cost is smaller, 0.0016, but it is still a
          loss every time.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Guess 1: feature overlap" level={2} />
      <div class="prose">
        <p>
          This one holds up. Across blocks, routed distance to the CBD
          correlates 0.94 with straight-line distance to the CBD, and a
          regression on straight-line distance alone explains 89% of its
          variance. Add the town and it is 96%. Routed distance is mostly straight-line distance, about 1.3 times longer at the median.
        </p>
        <p>
          The clearest test is to keep the straight-line features and add the
          routed ones. That gained 0.0007 R² on the July-era model and nothing
          measurable on the current one. So the routes don't hurt the fit. They add almost nothing the model didn't already have.
        </p>
        <p>
          The same runs show why the swap lost. I had replaced two features with two others that measured different things.
          The straight-line pair held distance to the CBD and distance to the
          nearest station. The routed pair held a commute to the CBD. Dropping
          the station distance did most of the damage:
        </p>
      </div>
      <table class="results">
        <thead>
          <tr><th>Change to the July-era model</th><th>Δ test R²</th></tr>
        </thead>
        <tbody>
          {#each ablations as a (a.change)}
            <tr><td>{a.change}</td><td>{a.delta}</td></tr>
          {/each}
        </tbody>
      </table>
      <div class="prose">
        <p>
          Mean of five seeds, against the straight-line baseline. Station
          distance is the within-town signal that the town effect can't supply,
          and the routed features recover only part of it, through the
          transfer count. Swapping only the CBD term still loses a little, so routed distance is slightly worse than straight-line distance even on its own. A
          follow-up in July that swapped only the station distance for a
          walking route was a wash.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Guess 2: the stable proxy" level={2} />
      <div class="prose">
        <p>
          The idea was that routes are measured today, so a flat sold years
          ago is priced against a transit network it didn't have. I looked for
          that in the errors. If it were true, the swap should hurt more on
          older sales.
        </p>
        <p>
          It doesn't. On the July-era model the swap raised mean absolute
          error by 0.36 to 0.49 percentage points in every year from 2021 to
          2026, with no trend and no larger penalty in 2021 than in 2026.
          Blocks within 1 km of a Thomson-East Coast line station, the line
          that has been opening in stages, were too few and too noisy to say
          anything: 2023 went the other way and the other years went the same
          way as everything else. A forward split, trained on 2021 to 2024 and
          scored on 2025 onward, looked the same as the random one: the swap
          scored 0.9576 against 0.9588 for the baseline, and adding the routes
          to the baseline scored 0.9589.
        </p>
        <p>
          That doesn't rule the idea out. The model only
          trains on sales from 2021, so I couldn't look at 2019, and the
          routes are a single snapshot from July 2026. I have no historical
          timetables to rebuild a network as it stood in 2021. What I can say
          is that anachronism isn't visible in the errors, and that overlap
          and the dropped station distance explain the loss without it.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Where the routing went" level={2} />
      <div class="prose">
        <p>
          The model went back to straight-line distances, but the routing stayed in the app. The API still reads the stored distance and transfers
          for a block and passes them through to the "why this price" panel as
          a plain line under the price drivers: kilometres to the CBD by
          public transport, and the number of transfers. It sits beside the
          model's terms and isn't one of them, and its tooltip says it isn't
          part of the estimate.
        </p>
        <p>
          A buyer cares about the commute, and straight-line distance can't tell them that. The monthly refresh still routes new blocks,
          and the on-disk cache means each block is only ever routed once.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What I do now" level={2} />
      <div class="prose">
        <p>
          A feature can be a better description of the world and a worse input
          to a model. The route said more about a commute than the ruler did,
          and the model still had no use for it, because the ruler plus the
          town effect had already caught nearly all of it. Since then I change
          one thing per test and run several splits, and I check which feature a swap removes as well as which one it adds. Here, the removed feature explained most of the loss.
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
  .subtitle a {
    text-decoration: underline;
    text-underline-offset: 3px;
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
  .results {
    width: 100%;
    margin: 1rem 0;
    border-collapse: collapse;
    font-size: 0.85rem;
    border: 1px solid var(--border);
  }
  .results th,
  .results td {
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
    text-align: left;
  }
  .results th:last-child,
  .results td:last-child {
    text-align: right;
    font-family: var(--font-mono);
    white-space: nowrap;
  }
  .results th {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
