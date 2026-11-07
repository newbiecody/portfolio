<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "Price model v3: every change had to prove itself — a short note";
  const description =
    "How Flatlas's hedonic price model went from 6.3% to 5.6% average error: month fixed effects, spline terms, the changes that were cut, and how the accuracy figure reaches the screen.";

  const stats = [
    { value: "6.27 → 5.62%", label: "mean abs. error, v2 → v3" },
    { value: "80 → 84%", label: "within 10% of sale price" },
    { value: "0.930 → 0.942", label: "test R²" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/price-model-v3" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/price-model-v3" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>Price model v3: every change had to prove itself</h1>
      <p class="subtitle">
        A short note on the hedonic model behind <a href="{base}/flatlas">Flatlas</a>'s
        "why this price" panel: what changed in v3, what was cut, and what the accuracy figure means.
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
      <SectionHeader text="What the model is for" level={2} />
      <div class="prose">
        <p>
          A hedonic regression prices a flat as the sum of its attributes:
          size, floor, remaining lease, how far it is from a station, which
          town it's in. I chose it over a black-box model because the panel has to explain the price as well as quote it. Each attribute becomes
          a bar that says how much it adds or subtracts, and that only works
          if the model is additive in the log of the price.
        </p>
        <p>
          The model is fitted on roughly the last five years of resale sales
          (since 2021), with prices adjusted to today's dollars. v3 is the
          version where I stopped adding features and started auditing the
          terms I already had.
        </p>
      </div>
      <pre class="diagram">{`  log(real_price) ~ ln(area)
                  + bs(storey, df=4) + bs(lease_yr, df=4) + bs(dist_mrt, df=4)
                  + dist_cbd + gpr + near_commercial + near_industrial
                  + flat_type + flat_model + sale_month + town`}</pre>
    </section>

    <section>
      <SectionHeader text="Month effects instead of a trend" level={2} />
      <div class="prose">
        <p>
          v2 had one dummy per sale year. In a market that moves quickly, a
          year dummy averages twelve different months into one number, so a
          flat sold in a hot month was compared against a blurred baseline.
          v3 gives every calendar month its own effect.
        </p>
        <p>
          I preferred that to a fitted trend line because the market doesn't
          move in a line, and I didn't want to decide its shape in advance.
           Month effects also give the
          API a single number for "the market right now": it quotes a flat at
          the latest complete month. On its own, the switch from year to month
          effects took the average error from 6.27% to 5.92%, the biggest
          single gain after the town effect.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Splines where the shape isn't a line" level={2} />
      <div class="prose">
        <p>
          A coefficient says each extra year of lease adds the same amount.
          Lease doesn't work like that: the linear form overpriced flats with 40
          to 50 years left by about 4%. The relationship is curved, along the
          lines of Bala's curve, and a spline lets the data draw that curve.
        </p>
        <p>
          Distance to the nearest MRT is the other clear case: the premium for
          being on the doorstep is concave, not linear. Storey got a spline too. Each uses four degrees of freedom, with
          inputs clipped to the 1st to 99th percentile so the knots sit where
          the data is.
        </p>
        <p>
          Splines are awkward to explain in a bar chart, so the model ships
          each curve as 41 sampled points. The Go API interpolates between
          them, which keeps the per-term bars exact without needing the
          Python formula library at serving time. 
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What got cut" level={2} />
      <div class="prose">
        <p>
          A change stayed only if it improves accuracy on
          held-out sales, across three splits. Several plausible ones didn't,
          and the fitting script records them so I don't re-test them later.
        </p>
        <p>
          Relative floor height (storey over the building's top floor), a log
          or spline form of distance to the CBD, a spline on plot ratio, a
          town-by-year interaction (month effects already cover it), a
          quadratic lease term, and a separate size slope per flat type all
          gave no out-of-sample gain.
        </p>
        <p>
          Real transit routing to the CBD, in place of straight-line distance,
          made the model worse: average error went from 5.97% to 6.40% and
          the within-10% share from 82.3% to 80.0%. It was reverted the same
          morning. Block facing, derived from building footprints, was tested
          later: east- and west-facing slabs came out 0.1% from north- and
          south-facing ones, with a confidence interval that spans zero.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Random split vs forward backtest" level={2} />
      <div class="prose">
        <p>
          The v3 figures come from an 80/20 random split. That is a fair test
          of whether the model fits the sales it hasn't seen, but those test
          sales sit in the same months as the training sales and share their
          month effects. Someone pricing a flat today meets the model
          differently: the month effects stop at the latest data, and the flat
          sells a month or three later.
        </p>
        <p>
          So I added a forward backtest in October. For each of the last 12
          months, it refits the model on data up to that month and prices the
          next sales at that month's effect. On the v3 model, the first run
          gave 5.96% average error one month ahead, against 5.6% on the random
          split. The gap is small, and it shows the random split flatters the model slightly. The same backtest scored a 6-month
          town and flat-type median at 12.2%. One known bias: the backtest uses today's MRT and land-use features, not the ones that existed at each cutoff.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="The accuracy sits next to the estimate" level={2} />
      <div class="prose">
        <p>
          The fit stores its R² and average error in the model record, and the
          API returns them with every estimate. In the block panel, the
          verdict strip shows the likely valuation as the model price times
          (1 ± the average error), then a line underneath: how much of resale
          price variation the model explains, and its typical error. A listing
          reads as over or under priced only when it lands outside that band.
        </p>
        <p>
          I added that line after noticing the verdict strip made a fair-value
          claim with no stated accuracy, because the numbers sat inside a
          collapsed section. One caveat: the band is the average error, not a
          coverage interval. About one estimate in six is off by more than 10%, and the backtest's measured 80% range was wider than the band.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Which vintage these numbers are" level={2} />
      <div class="prose">
        <p>
          Every figure above refers to v3 as committed in July 2026. The model
          has moved since. In October I added a per-block offset: each block's
          average residual over its last 24 months, shrunk towards zero so a
          thinly traded block stays near the model. On the forward backtest
          that took one-month-ahead error from 5.96% to 4.36% and the
          within-10% share from 83% to 92%. Because it leans on a block's own sales, it is a different model, and the case study's 0.94 R² predates it.
        </p>
        <p>
          The same offset also drives the map's Premium lens, which shows how
          far each block's price sits above what its features predict. The
          wider project is in <a href="{base}/flatlas">the Flatlas case
          study</a>.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What I do now" level={2} />
      <div class="prose">
        <p>
          Most of v3's gain came from replacing terms, not adding them: month effects for year effects, splines for straight lines. I now judge each change on held-out sales, and I test it on sales after the training data ends, because that is how someone pricing a flat today uses it.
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
  .subtitle a,
  .prose a {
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
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
