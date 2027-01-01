<script lang="ts">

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
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article>
    <header>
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
      <h2>Why I tried this</h2>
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
      <h2>Using my own history as the test</h2>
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
      <h2>Results</h2>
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
      <div class="prose">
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
      <h2>The result I nearly published</h2>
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
      <h2>A pass was not a pass</h2>
      <div class="prose">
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
      <div class="prose">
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
      <h2>What it costs</h2>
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
      <h2>What this doesn't show</h2>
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
      <h2>Where I ended up</h2>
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
  .group {
    margin-top: 24px;
    font-weight: 600;
  }
  .group:first-child {
    margin-top: 0;
  }
  .row {
    display: grid;
    grid-template-columns: 200px 1fr 130px;
    align-items: center;
    gap: 12px;
    margin-top: 6px;
    font-size: 15px;
    line-height: 1.4;
  }
  .row-value {
    font-variant-numeric: tabular-nums;
  }
  .track {
    display: flex;
    gap: 2px;
    height: 14px;
    border-left: 1px solid var(--ink);
  }
  .bar {
    background: #5f8296;
  }
  .bar.wrong {
    background: var(--mark);
  }
  .legend {
    display: flex;
    gap: 20px;
    margin-bottom: 12px;
    font-size: 15px;
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .swatch {
    width: 12px;
    height: 12px;
  }
  @media (max-width: 600px) {
    .row {
      grid-template-columns: 1fr auto;
      gap: 4px 12px;
      margin-top: 12px;
    }
    .track {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
</style>
