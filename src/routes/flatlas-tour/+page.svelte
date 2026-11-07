<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "The Flatlas tour I built, measured and removed — a short note";
  const description =
    "A scripted camera tour for Flatlas, how I logged where people quit it, and why the numbers made me stop offering it on first visit.";

  const stats = [
    { value: "99 → 4", label: "offered → taken, 60 days" },
    { value: "6 → 3 → 2 → 2 → 1", label: "visitors per step, first read" },
    { value: "5", label: "scripted camera steps" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/flatlas-tour" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/flatlas-tour" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>The tour I built, measured and removed</h1>
      <p class="subtitle">
        A short note on a guided camera tour for <a href="{base}/flatlas">Flatlas</a>,
        and what the telemetry said about it.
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
      <SectionHeader text="Why a tour" level={2} />
      <div class="prose">
        <p>
          I showed a friend the map. His first words were "what does this do?",
          and then he moved around it for about 30 seconds and found none of
          the interesting parts: the block view, the 3D floors, the nominal
          toggle, the lens row. Watching someone use it in silence told me
          more than any dashboard had.
        </p>
        <p>
          So I built a 30-second tour that moves the camera for you, instead
          of pointing arrows at buttons.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="How the camera is scripted" level={2} />
      <div class="prose">
        <p>
          The tour is a list of steps and one effect. Each step calls MapLibre's
          <code>flyTo</code> and sets the same React state a user's click would
          set. It doesn't touch the map's layers directly, so the existing
          behaviour (colour ramps, tilt at close zoom, tier fades) runs as if
          a person had done it. The five steps:
        </p>
        <ol>
          <li>Whole island at zoom 10.7: towns shaded by median price.</li>
          <li>Toa Payoh at zoom 13.2: towns break into individual blocks.</li>
          <li>
            Cantonment Road at zoom 16.3: blocks go 3D, with prices by floor
            band.
          </li>
          <li>Back to the island, in nominal dollars instead of real.</li>
          <li>Same view, coloured by gross rental yield.</li>
        </ol>
      </div>
      <pre class="diagram">{`  useEffect(() => {
    switch (i) {
      case 1:
        onMode("real");
        onMetric("total");
        m.flyTo({ center: TOA_PAYOH, zoom: 13.2,
                  duration: 1800, padding: tourPadding() });
        break;
      case 3:
        onMode("nominal");
        m.flyTo({ center: ISLAND, zoom: 10.7,
                  duration: 2000, padding: tourPadding() });
        break;
      …
    }
    track("tour_step", { p: { step: i } });
  }, [i, map]);`}</pre>
      <div class="prose">
        <p>
          Three details took more care than the flights. Every step re-asserts
          the mode its caption assumes, so pressing Back from the nominal step
          doesn't leave earlier captions describing the wrong dollars. The
          camera padding is measured from the live DOM (the side rail and the
          tour card), because flying to "the whole island" had put Jurong and
          Woodlands behind panels. And <code>flyTo</code> padding persists on
          the map, so an unmount effect resets it, along with real dollars and
          the price lens, however the tour ends. Escape exits at any step.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Offered once, and measured" level={2} />
      <div class="prose">
        <p>
          The first-visit offer was a small "New here?" toast, not a modal,
          so ignoring it cost nothing. "Once" meant one <code>localStorage</code>
          flag, set when the tour finished, was skipped or the toast was
          dismissed. If storage is blocked, the offer shows again.
        </p>
        <p>
          Each step logged a <code>tour_step</code> event with its index, and
          skipping logged the step it happened on. 
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What I got wrong first" level={2} />
      <div class="prose">
        <p>
          Two bugs hid each other. The tour card was positioned at the page's
          top-left corner, behind the map canvas, so clicking "Take the
          tour" made the toast vanish and flew the camera around with nothing
          on screen to explain it. Fixing that exposed the last step, which
          told people to drag a timeline back to June 1995 while the time
          slider was switched off in the build. I replaced it with the yield
          lens. 
        </p>
        <p>
          The data had a gap too. The first read had 10 declines and
          6 starts, but no count of how many people were shown the toast, since
          clicking a town hid it without logging anything. I added a
          <code>tour_offer_shown</code> event so a rate could be computed.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What the numbers said" level={2} />
      <div class="prose">
        <p>
          The first read showed 6 starts, with 6, 3, 2, 2 and 1 visitors
          reaching each step and one completion. Too few to find a bad step.
          By mid-October the toast had been offered in 45 visits and started
          in 3. I wrote down a bar for acting: at least 150 offers with the
          start rate still under 10%.
        </p>
        <p>
          I never reached 150. Over 60 days it was shown in 99 visits and
          taken 4 times. I acted anyway, because of a second number: 37 to
          50% of visits leave without touching anything, and the toast was
          sitting in the first-run slot at that moment. A "tap a block" hint
          now has that slot. The tour is unchanged and still starts from the
          About panel, and the flag and the toast are gone.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What I took from it" level={2} />
      <div class="prose">
        <p>
          The tour worked, but almost nobody chose to start it. The per-step quit log I built to improve it never got enough traffic to
          say anything, and the overall rate said more: asking at the start
          was the wrong moment. The people who needed teaching weren't
          going to stop for a toast, so the fix was to teach at the point of
          the first tap instead.
        </p>
        <p>
          I now add the denominator before the feature's own events: how many
          people were shown the thing. Without it, 10 declines and 6 starts
          told me nothing.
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
  .prose code {
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  .prose ol {
    display: grid;
    gap: 0.35rem;
    padding-left: 1.25rem;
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
