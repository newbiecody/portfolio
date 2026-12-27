<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "Testing two local coding models on 30 of my own commits — a test note";
  const description =
    "Two local AI models tried 30 of my past commits on a 24 GB Mac, scored by tests they never saw. One solved 29, the other 26, once I fixed an unfair setting.";

  const stats = [
    { value: "29 / 30", label: "tasks solved by Qwen4" },
    { value: "26 / 30", label: "solved by Dory, thinking on" },
    { value: "26 / 35", label: "Dory passes wrong, thinking off" },
  ];

  const solved: { model: string; runs: { label: string; n: number; note?: string }[] }[] = [
    {
      model: "Qwen4 35B",
      runs: [
        { label: "No thinking, run 1", n: 17 },
        { label: "No thinking, run 2", n: 17 },
        { label: "No thinking, run 3", n: 17 },
        { label: "Low thinking", n: 17 },
      ],
    },
    {
      model: "Dory 2.0 4B, thinking on",
      runs: [
        { label: "2 loops, 2 tries", n: 14 },
        { label: "4 loops, 2 tries", n: 15 },
      ],
    },
    {
      model: "Dory 2.0 4B, thinking off",
      runs: [
        { label: "1 loop, 2 tries", n: 1 },
        { label: "1 loop, 6 tries", n: 4 },
        { label: "1 loop, 6 fresh tries", n: 2 },
        { label: "4 loops, 6 tries", n: 2, note: "2 of 12, stopped" },
      ],
    },
  ];

  const passes = [
    { model: "Dory, thinking off", right: 9, wrong: 26 },
    { model: "Dory, thinking on", right: 40, wrong: 5 },
    { model: "Qwen4", right: 80, wrong: 4 },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/local-coding-models" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/local-coding-models" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>Testing two local coding models on 30 of my own commits</h1>
      <p class="subtitle">
        A note on whether a 24 GB Mac can take on real coding tasks, and how
        one setting nearly had me publish the wrong result.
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
      <SectionHeader text="Why I tried this" level={2} />
      <div class="prose">
        <p>
          I had two jobs in mind for a local model: researching my stock
          portfolio on its own, and taking simple coding tasks off my hands so
          I could keep costs low. Longer term, I'd like the benefits of AI
          while keeping control of my sensitive data.
        </p>
        <p>
          This note covers the coding half. I haven't tested the research half
          yet.
        </p>
        <p>
          So the question was narrow. Can a model running on my own laptop
          make small code changes that I would accept, without sending the
          code to a cloud service?
        </p>
        <p>
          I tested two. Qwen4 35B is the larger one, with about 24 GB of
          weights, part of which stays on the SSD. Dory 2.0 4B is much smaller
          and can loop over its own layers several times before it answers,
          trading speed for quality.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Using my own history as the test" level={2} />
      <div class="prose">
        <p>
          Public benchmarks don't look much like my code, so I used my commit
          history instead. For each task, the repo was rewound to just before
          a commit that changed both code and tests. The model got the files
          to change and a written description of the change.
        </p>
        <p>
          One of that commit's tests was available as a check. If the check
          failed, the model saw the error and could try again. The remaining
          tests were held back, and the model's answer only counted as solved
          if it passed those too.
        </p>
        <p>
          A commit only became a task if its tests failed before the real
          change and passed after it. Of 48 candidates, 45 qualified, and I
          kept the 30 smallest. They come from three private projects, 25 of
          them from one game.
        </p>
        <p>
          I used 18 tasks to compare settings. The other 12 stayed locked
          until I had chosen a setting, then ran once. I also set a cut-off
          part-way through, before most of the results were in: a model had to
          solve at least 6 of the 18, or I would drop it.
        </p>
        <p>
          I set the direction and made the calls on what to run, what to drop
          and when to stop. Claude built the test setup and wrote the task
          descriptions from the original commits.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Results" level={2} />
      <figure class="chart">
        {#each solved as g (g.model)}
          <div class="group">{g.model}</div>
          {#each g.runs as r (r.label)}
            <div class="row">
              <span class="row-label">{r.label}</span>
              <div class="track"><div class="bar" style:width="{(r.n / 18) * 100}%"></div></div>
              <span class="row-value">{r.note ?? `${r.n} of 18`}</span>
            </div>
          {/each}
        {/each}
        <figcaption>
          Tuning tasks solved in each run, judged by the held-back tests. Bars
          are drawn on a scale of 18.
        </figcaption>
      </figure>
      <div class="prose after-chart">
        <p>
          Qwen4 solved 17 of 18 in each of three runs without thinking,
          usually in about 15 seconds a task. Letting it think first gave the
          same score and took about one and a half times as long. On the 12
          locked tasks it solved all 12.
        </p>
        <p>
          Dory's best run solved 15 of 18, then 11 of the 12 locked tasks. It
          got there slowly, at about 10 minutes a task.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="The result I nearly published" level={2} />
      <div class="prose">
        <p>
          My first draft of this note said Dory had failed. Its best run had
          solved 4 of 18, below the cut-off, so I had dropped it.
        </p>
        <p>
          All four of those runs had its thinking mode switched off. NVIDIA's
          model page says reasoning is on by default, and thinking had also
          come out ahead in my own small warm-up test. I had skipped it on the
          real tasks to save time.
        </p>
        <p>
          Before publishing, I asked why Dory had done so badly, and that
          turned up the setting. With thinking on, the same model went from
          failing the cut-off to clearing it easily. The closest comparison is
          4 loops on the same 12 tasks: 2 solved without thinking, 9 with it,
          despite having fewer tries.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="A pass was not a pass" level={2} />
      <div class="prose before-chart">
        <p>
          This is the part I'd take to any AI coding setup. With thinking off,
          Dory produced 35 answers that passed the check it could see. The
          held-back tests failed 26 of them.
        </p>
      </div>
      <figure class="chart">
        <div class="legend">
          <span><i class="swatch bar"></i>Right</span>
          <span><i class="swatch bar wrong"></i>Wrong</span>
        </div>
        {#each passes as p (p.model)}
          <div class="row">
            <span class="row-label">{p.model}, {p.right + p.wrong} passes</span>
            <div class="track">
              <div class="bar" style:width="{(p.right / (p.right + p.wrong)) * 100}%"></div>
              <div class="bar wrong" style:width="{(p.wrong / (p.right + p.wrong)) * 100}%"></div>
            </div>
            <span class="row-value">{p.right} right, {p.wrong} wrong</span>
          </div>
        {/each}
        <figcaption>
          Answers that passed the visible check, across every run on real
          commits, split by whether the held-back tests agreed. Each bar is
          100% of that model's passes.
        </figcaption>
      </figure>
      <div class="prose after-chart">
        <p>
          Thinking cut that sharply, to 5 wrong out of 45, but didn't remove
          it. Qwen4 wasn't immune either. All of its misses, one in each
          18-task run, also passed the visible check. The three runs without
          thinking missed the same task in the same way: a label was meant to
          end in "(1 min)" and came out as "(1)". Dory got that one right in
          both runs with thinking on.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What it costs" level={2} />
      <div class="prose">
        <p>
          Qwen4 peaked at 16.3 GB on a 24 GB machine. With my usual apps open
          it failed to load twice, because the Mac kept swapping to disk. For
          these runs it loaded every time once Docker, my editor and the
          browser were closed, which are the things I have open when I'm
          writing code.
        </p>
        <p>
          So it fits in memory, but not beside my normal work. Dory is a much
          smaller model, and its cost is time: the 12 locked tasks took it
          about two hours, against about three minutes for Qwen4.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="What this doesn't show" level={2} />
      <div class="prose">
        <ul>
          <li>
            The tasks were small and clearly described. Larger or vaguer work
            could go very differently.
          </li>
          <li>
            Most came from one codebase, so the scores may not carry over to
            yours.
          </li>
          <li>
            The two models are very different sizes. This compares what I
            could run on one laptop, not which lab makes better models.
          </li>
          <li>
            Each Dory setting ran once on the real tasks, and repeat runs of
            the small warm-up test varied a lot. The one-task gap between 2
            and 4 loops could be chance.
          </li>
        </ul>
      </div>
    </section>

    <section>
      <SectionHeader text="Where I ended up" level={2} />
      <div class="prose">
        <p>
          I'd use Qwen4 for batches of small, well-described changes: queue
          them up, close everything else, let it run, then review each one.
          For everyday work with my usual tools open, I still use a cloud
          model.
        </p>
        <p>
          The habit I'm keeping has nothing to do with local models. When an
          AI writes code against tests it can see, I want some tests it can't.
          And when a model does surprisingly badly, I'll check my own settings
          first.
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
  .prose ul {
    display: grid;
    gap: 0.5rem;
    padding-left: 1.25rem;
    list-style: disc;
  }
  .chart {
    margin: 0;
    padding: 1.25rem;
    border: 1px solid var(--border);
    border-radius: 12px;
  }
  .chart figcaption {
    margin-top: 1rem;
    font-size: 0.8rem;
    line-height: 1.6;
    opacity: 0.65;
  }
  .before-chart {
    margin-bottom: 1.5rem;
  }
  .after-chart {
    margin-top: 1.5rem;
  }
  .group {
    font-weight: 600;
    font-size: 0.85rem;
    margin-top: 1rem;
  }
  .group:first-child {
    margin-top: 0;
  }
  .row {
    display: grid;
    grid-template-columns: 13rem 1fr 9.5rem;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.4rem;
    font-size: 0.8rem;
    line-height: 1.4;
  }
  .row-label {
    opacity: 0.75;
  }
  .row-value {
    font-variant-numeric: tabular-nums;
  }
  .track {
    display: flex;
    gap: 2px;
    height: 14px;
    border-left: 1px solid var(--border);
  }
  .bar {
    background: color-mix(in srgb, var(--fg) 55%, var(--bg));
  }
  .track .bar:last-child {
    border-radius: 0 4px 4px 0;
  }
  .bar.wrong {
    background: var(--accent);
  }
  .legend {
    display: flex;
    gap: 1.25rem;
    margin-bottom: 0.75rem;
    font-size: 0.8rem;
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 2px;
  }
  @media (max-width: 600px) {
    .row {
      grid-template-columns: 1fr auto;
      gap: 0.25rem 0.75rem;
      margin-top: 0.75rem;
    }
    .track {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
