<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "Do HDB towns beat their 1990s peaks in real terms? — a data note";
  const description =
    "How Flatlas computes real $/sqm per town, how I defined a 1996–99 peak and a town that existed then, and what the numbers say once flat type and lease age are on the table.";

  const stats = [
    { value: "0 / 22", label: "towns below 1996–99 peak" },
    { value: "+5.8%", label: "Pasir Ris, real $/sqm" },
    { value: "+118%", label: "Queenstown, real $/sqm" },
  ];

  // Peak = best annual median real $/sqm in 1996-99; now = median of the 12
  // complete months to Sep 2026. Real = constant 2024 dollars. All flat types
  // vs 4 ROOM only (4 ROOM only holds flat type fixed).
  const rows: [string, number, number, number, number, number][] = [
    ["Pasir Ris", 1997, 5693, 6023, 5.8, 14.2],
    ["Choa Chu Kang", 1997, 4891, 5546, 13.4, 16.0],
    ["Marine Parade", 1997, 6432, 7415, 15.3, 13.6],
    ["Bishan", 1996, 6465, 8000, 23.7, 25.2],
    ["Bedok", 1997, 5014, 6310, 25.8, 24.4],
    ["Tampines", 1997, 5302, 6690, 26.2, 23.7],
    ["Ang Mo Kio", 1997, 4961, 6270, 26.4, 21.7],
    ["Jurong East", 1997, 4643, 5890, 26.8, 23.6],
    ["Jurong West", 1997, 4284, 5543, 29.4, 25.2],
    ["Yishun", 1997, 4667, 6095, 30.6, 26.8],
    ["Serangoon", 1997, 5382, 7031, 30.6, 31.8],
    ["Hougang", 1997, 4995, 6529, 30.7, 29.3],
    ["Clementi", 1997, 5067, 6813, 34.5, 62.2],
    ["Geylang", 1997, 5007, 6767, 35.1, 39.6],
    ["Woodlands", 1997, 4151, 5650, 36.1, 30.2],
    ["Bukit Panjang", 1997, 4229, 6125, 44.8, 45.1],
    ["Bukit Batok", 1997, 4421, 6677, 51.0, 41.2],
    ["Kallang/Whampoa", 1997, 5049, 7784, 54.2, 72.8],
    ["Toa Payoh", 1997, 5050, 7927, 57.0, 100.6],
    ["Central Area", 1997, 5584, 8797, 57.5, 62.2],
    ["Bukit Merah", 1997, 5275, 8572, 62.5, 67.8],
    ["Queenstown", 1997, 4846, 10579, 118.3, 89.4],
  ];

  const fmtPct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;

  // Annual median real $/sqm, 1994-2026 (2026 = year to date, Oct).
  const firstYear = 1994;
  const series = [
    {
      name: "Queenstown",
      cls: "s-accent",
      v: [2350, 2997, 4184, 4846, 3839, 3494, 3933, 3547, 3662, 4034, 4269, 4231, 4204, 4832, 5965, 6292, 6883, 7264, 7655, 7841, 7580, 7333, 7793, 7714, 7835, 7589, 8327, 8799, 8433, 8377, 7939, 9842, 10797],
    },
    {
      name: "Bishan",
      cls: "s-solid",
      v: [4236, 5194, 6465, 6320, 5403, 5057, 5228, 4805, 4800, 4652, 4491, 4303, 4330, 4777, 5539, 5709, 6151, 6383, 6577, 6856, 6584, 6653, 6992, 7094, 6918, 6697, 6617, 6915, 7174, 7428, 7872, 8139, 7919],
    },
    {
      name: "Pasir Ris",
      cls: "s-dash",
      v: [3508, 4086, 5531, 5693, 4745, 4517, 4638, 4246, 4011, 3921, 3734, 3536, 3467, 3573, 4118, 4316, 4626, 4983, 5133, 5134, 4798, 4571, 4593, 4539, 4598, 4607, 4820, 5195, 5364, 5455, 5734, 5972, 6022],
    },
  ];

  const W = 640;
  const H = 300;
  const m = { l: 44, r: 84, t: 12, b: 28 };
  const yMax = 12000;
  const lastYear = firstYear + series[0].v.length - 1;
  const x = (yr: number) =>
    m.l + ((yr - firstYear) / (lastYear - firstYear)) * (W - m.l - m.r);
  const y = (v: number) => H - m.b - (v / yMax) * (H - m.t - m.b);
  const path = (v: number[]) =>
    v.map((val, i) => `${i ? "L" : "M"}${x(firstYear + i).toFixed(1)},${y(val).toFixed(1)}`).join(" ");
  const yTicks = [0, 3000, 6000, 9000, 12000];
  const xTicks = [1995, 2000, 2005, 2010, 2015, 2020, 2025];

  const sql = `-- real $/sqm per town per year (core.transactions x core.blocks)
SELECT b.town,
       EXTRACT(year FROM t.sale_month)::int AS yr,
       percentile_cont(0.5) WITHIN GROUP (
         ORDER BY t.resale_price_real / NULLIF(t.floor_area_sqm, 0)
       ) AS median_psm_real,
       count(*) AS n
FROM core.transactions t
JOIN core.blocks b USING (block_id)
GROUP BY b.town, yr;

-- the deflator, db/migrations/011_cpi_deflator.sql
resale_price_real = resale_price * (CPI_2024 / CPI_of_sale_year)`;

  const peakSql = `-- peak: best annual median in 1996-99
SELECT DISTINCT ON (town) town, yr, med
FROM annual WHERE yr BETWEEN 1996 AND 1999
ORDER BY town, med DESC;

-- "existed": at least 100 sales in each of 1996, 97, 98, 99
SELECT town FROM sales_per_year
WHERE yr BETWEEN 1996 AND 1999
GROUP BY town HAVING count(*) = 4 AND min(c) >= 100;`;
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/real-price-peaks" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/real-price-peaks" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<!--
  TODO verify: the LinkedIn post quoted Pasir Ris ~24% below its 1998 peak,
  Bishan ~16% below its 1995 peak, Queenstown ~60% above its 1997 level, and
  "14 of 22 towns still below their 1996-99 peaks". None of those reproduce
  from the Flatlas database (queried read-only, Nov 2026). Annual medians,
  monthly medians, per-flat-type medians and 4 ROOM-only all put Pasir Ris,
  Bishan and Queenstown above their 1990s peaks, and 0 of 22 towns below.
  The figures in this page are the ones the query returns. Reconcile with the
  post before publishing.
-->

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>Do HDB towns beat their 1990s peaks in real terms?</h1>
      <p class="subtitle">
        A data note on how <a href="{base}/flatlas">Flatlas</a> computes real
        $/sqm per town, and what changes when I look for a 1996–99 peak.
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
      <SectionHeader text="The question" level={2} />
      <div class="prose">
        <p>
          Flatlas has a time slider and a nominal / real toggle. Real prices
          make a sharper claim than nominal ones: in constant dollars, did a
          town ever climb past where it stood in the late 1990s? I wanted to
          answer that with a query I could read end to end, and to be clear
          about what the answer depends on.
        </p>
        <p>
          The <a href="{base}/flatlas">case study</a> covers why I deflate by
          CPI All Items. This note is about the step after that.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="How real $/sqm is computed" level={2} />
      <div class="prose">
        <p>
          Every resale transaction carries a price and a floor area. The ETL
          stores a second price, <code>resale_price_real</code>, which is the
          paid price scaled by the CPI of the sale year into 2024 dollars.
          Dividing by floor area gives real $/sqm for that sale.
        </p>
        <p>
          A town's figure is the <strong>median</strong> of those per-sale
          values, so a handful of large or unusual flats doesn't pull it.
          The map's monthly series is the same median per town per month.
          Per year, I pool every sale in the calendar year, which gives the
          town hundreds or thousands of sales instead of the few dozen a small
          town sees in a single month.
        </p>
      </div>
      <pre class="diagram">{sql}</pre>
      <div class="prose">
        <p>
          Two details of the deflator matter. CPI is annual and matched on the
          calendar year of the sale, and the latest CPI year in the table is
          2024. Sales in 2025 and 2026 are forward-filled at a factor of 1.0,
          so today's real figure is really today's nominal figure. If inflation
          since 2024 were counted, the current numbers below would be a little
          lower.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Defining the peak, and the towns" level={2} />
      <div class="prose">
        <p>
          A <strong>peak</strong> is a town's highest annual median real
          $/sqm in 1996–99. I chose annual medians over monthly ones because
          the maximum of a noisy monthly series is biased upward, which would
          make every town look further below its peak than it is. The
          <strong>current</strong> value is the median of every resale in the
          12 complete months to September 2026.
        </p>
        <p>
          A town <strong>existed in the late 90s</strong> if it had at least
          100 sales in each of those four years. That is my rule, and it gives
          22 towns. Of the 26 towns with any sales in the window, Sembawang,
          Sengkang and Lim Chu Kang had a handful a year, and Bukit Timah had
          73 sales in 1997. A lower cut-off of 50 would let Bukit Timah in and
          make it 23. The count of 22 depends on that threshold.
        </p>
      </div>
      <pre class="diagram">{peakSql}</pre>
    </section>

    <section>
      <SectionHeader text="The result" level={2} />
      <div class="prose">
        <p>
          On this definition, none of the 22 towns is below its 1996–99 peak.
          Pasir Ris is the closest, at +5.8%. Queenstown is more than double,
          at +118%. Most towns land between +25% and +60%.
        </p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Town</th>
              <th>Peak yr</th>
              <th>Peak $/sqm</th>
              <th>Now $/sqm</th>
              <th>vs peak</th>
              <th>vs peak, 4 ROOM</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as r (r[0])}
              <tr>
                <th>{r[0]}</th>
                <td>{r[1]}</td>
                <td>{r[2].toLocaleString("en-SG")}</td>
                <td>{r[3].toLocaleString("en-SG")}</td>
                <td>{fmtPct(r[4])}</td>
                <td>{fmtPct(r[5])}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div class="prose">
        <p>
          Real $/sqm in constant 2024 dollars. The last column repeats the
          calculation for 4-room flats only.
        </p>
      </div>

      <figure class="chart">
        <svg viewBox="0 0 {W} {H}" role="img" aria-label="Annual median real price per square metre, 1994 to 2026, for Queenstown, Bishan and Pasir Ris">
          {#each yTicks as t (t)}
            <line class="grid" x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} />
            <text class="tick" x={m.l - 6} y={y(t) + 3} text-anchor="end">{t.toLocaleString("en-SG")}</text>
          {/each}
          {#each xTicks as t (t)}
            <text class="tick" x={x(t)} y={H - 8} text-anchor="middle">{t}</text>
          {/each}
          {#each series as s (s.name)}
            <path class="line {s.cls}" d={path(s.v)} />
            <text
              class="label"
              x={x(lastYear) + 6}
              y={y(s.v[s.v.length - 1]) + 3}>{s.name}</text>
          {/each}
        </svg>
        <figcaption>
          Annual median real $/sqm, constant 2024 dollars. 2026 is the year to
          date. Pasir Ris and Bishan peak in 1996–97 and spend a decade below
          it, but both finish above.
        </figcaption>
      </figure>
    </section>

    <section>
      <SectionHeader text="What the number doesn't control for" level={2} />
      <div class="prose">
        <p>
          A town median is not a like-for-like price. The set of flats sold
          changes in two ways, and the all-flat-types column doesn't hold
          either one constant.
        </p>
        <p>
          <strong>Flat-type mix.</strong> Real $/sqm differs by flat type, so a
          town whose sales shifted between 3-room and 5-room flats moves for
          that reason alone. The 4-room
          column holds flat type fixed. It moves individual towns a lot
          (Toa Payoh goes from +57.0% to +100.6%, Pasir Ris from +5.8% to
          +14.2%), but no town crosses below zero.
        </p>
        <p>
          <strong>Lease decay.</strong> This one biases the comparison
          against the recent price, and I haven't corrected for it. A flat
          sold in 1997 was young. A flat sold now is old, with fewer years of
          lease left, and a shorter lease sells for less per sqm. The average
          age of flats sold in Pasir Ris went from 6.0 years at its 1997 peak
          to 30.2 years in the latest 12 months. In Bishan it went from 7.1
          to 36.6, and in Marine Parade from 21.6 to 50.5. Queenstown barely
          moved, from 24.1 to 26.5. So a like-for-like flat
          would show a higher real return than my table does, and the gap is
          larger in towns whose stock has aged most.
        </p>
        <p>
          A hedonic comparison, which regresses price on size, storey, flat
          model and remaining lease, is the right way to separate these
          effects. This note doesn't do that. It reports the plain median of what sold.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Other caveats" level={2} />
      <div class="prose">
        <ul>
          <li>
            Before March 2012, HDB recorded prices at approval. After that
            they record registration. The two dates are weeks to months
            apart, and I haven't adjusted for the switch.
          </li>
          <li>
            The peak is chosen from four annual values and the comparison is
            against the current year. Picking the maximum of a window makes
            the hurdle higher than a typical year. A 1996–99 average would
            give every town a lower bar.
          </li>
          <li>
            Monthly medians don't change the picture. Pasir Ris's best month
            in 1996–99 (Feb 1997, 5,940) is within 1.4% of today's figure.
          </li>
          <li>
            CPI All Items is a household basket, so this measures purchasing power. Comparing housing against other housing would need a different index.
          </li>
        </ul>
      </div>
    </section>

    <section>
      <SectionHeader text="What I take from it" level={2} />
      <div class="prose">
        <p>
          In real terms the late-90s peak was a high point, and several towns spent a decade or more below it. In the latest 12 months all 22 towns are above it, by anywhere from a few percent to more than double. Older flats make up more of today's sales than they did then, which hides part of the gain.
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
  .prose code {
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  .prose ul {
    display: grid;
    gap: 0.5rem;
    padding-left: 1.25rem;
    list-style: disc;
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
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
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
  .chart {
    margin: 1.5rem 0 0;
    padding: 1rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .chart svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .chart figcaption {
    margin-top: 0.75rem;
    padding: 0 0.75rem;
    font-size: 0.8rem;
    line-height: 1.6;
    opacity: 0.65;
  }
  .grid {
    stroke: var(--border);
    stroke-width: 1;
  }
  .tick,
  .label {
    font-family: var(--font-mono);
    font-size: 10.5px;
    fill: var(--fg);
    fill-opacity: 0.6;
  }
  .label {
    fill-opacity: 0.85;
  }
  .line {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .s-accent {
    stroke: var(--accent);
  }
  .s-solid {
    stroke: var(--fg);
    stroke-opacity: 0.8;
  }
  .s-dash {
    stroke: var(--fg);
    stroke-opacity: 0.8;
    stroke-dasharray: 5 4;
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
