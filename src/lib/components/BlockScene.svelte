<script lang="ts">
  import { onMount } from "svelte";
  import { base } from "$app/paths";
  import Links from "./Links.svelte";
  import { BLOCKS, nextBlock, pickBlock, rememberBlock, type BlockId } from "$lib/scene/blocks";
  import { chapterAt, CHAPTER } from "$lib/scene/chapters";
  import { clockLabel, FREE_LOTS, FULL_AT, lotsLabel } from "$lib/scene/occupancy";
  import type { BlockScene } from "$lib/scene";
  import { PERIODS, pickPeriod, singaporeClock, type Period } from "$lib/scene/time";

  /**
   * `cover` is the page content that scrolls up over the scene.
   * `night` comes back true while the scene behind the text and menu is dark.
   */
  let { cover, night = $bindable(true) }: { cover?: HTMLElement; night?: boolean } = $props();

  const OPENED_KEY = "opened";
  const assets = `${base}/blocks`;

  let main: HTMLElement;
  let canvas: HTMLCanvasElement;
  let label: HTMLElement;
  let scene: BlockScene | undefined;

  // Chosen in the browser, so the prerendered page is the same for everyone.
  let id = $state<BlockId>();
  let time = $state<Period>();
  let clock = $state("");
  /** The scene is showing as code, which is dark. The prerendered page starts that way too. */
  let coded = $state(true);
  let position = $state(0);
  let slot = $state(FULL_AT);
  let visible = $state(false);
  let status = $state("");
  let busy = $state(true);

  // The text follows the scroll by itself, so it works even if the 3D scene can't start.
  const near = (chapter: number) => Math.abs(position - chapter) <= 0.3;

  // The scene turns back to daylight on the way to the map.
  const shown = $derived(position < 1.25 ? time : undefined);
  $effect(() => {
    night = shown === "night" || (coded && position < 1.25);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!night || !meta) return;
    const day = meta.content;
    meta.content = "#0a1a33";
    return () => (meta.content = day);
  });

  const SKIES: Record<Period, string> = {
    morning: "on a bright morning",
    afternoon: "on a sunny afternoon",
    evening: "in the evening under a peach sky",
    night: "at night",
  };

  const hint = $derived.by(() => {
    if (time === "afternoon") return "Point to bring a cloud over, tap for rain, then scroll.";
    if (time === "morning") return "Point or tap to call the birds over, then scroll.";
    const toDo = {
      evening: "call someone home",
      night: "switch on the lights",
    };
    return time && `Tap or point at the block to ${toDo[time]}, then scroll.`;
  });

  /** The long opening plays once per tab. */
  function isFirstVisit() {
    try {
      const first = !sessionStorage.getItem(OPENED_KEY);
      sessionStorage.setItem(OPENED_KEY, "1");
      return first;
    } catch {
      return true; // storage can be blocked
    }
  }

  function choose(period: Period) {
    time = period;
    scene?.setTime(period);
  }

  onMount(() => {
    const sections = [...main.querySelectorAll<HTMLElement>("section")];
    const onScroll = () => {
      position = chapterAt(sections.map((s) => s.offsetTop), scrollY);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);

    let gone = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    coded = !still && scrollY < innerHeight * 0.2;
    document.documentElement.classList.add("ready");
    id = pickBlock();
    rememberBlock(id);
    time = pickPeriod();
    start(id, time);
    const tick = () => (clock = singaporeClock(new Date()));
    tick();
    const ticking = setInterval(tick, 5000);

    async function start(first: BlockId, now: Period) {
      try {
        // three.js is only needed here, so it stays out of every other page.
        const { createScene } = await import("$lib/scene");
        const created = await createScene(
          {
            canvas,
            sections,
            label,
            cover: cover!,
            assets,
            onProgress: (text) => (status = text),
            onVisible: () => {
              visible = true;
              status = "";
            },
            onCode: (on) => (coded = on),
            firstVisit: isFirstVisit(),
            onHidden: () => (visible = false),
            onSlot: (s) => (slot = s),
          },
          first,
          now,
        );
        if (gone) return created.destroy();
        scene = created;
        created.setTime(time!); // it may have been changed while loading
        busy = false;
      } catch (error) {
        if (gone) return;
        console.error(error);
        coded = false;
        status = "The 3D scene couldn’t load. The rest of the page still works.";
      }
    }

    return () => {
      gone = true;
      clearInterval(ticking);
      scene?.destroy();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  });

  async function showAnother() {
    if (!scene || !id || busy) return;
    const next = nextBlock(id);
    busy = true;
    try {
      await scene.show(next);
      id = next;
      rememberBlock(next);
    } catch (error) {
      console.error(error);
      status = "That block couldn’t load. Try again.";
    }
    busy = false;
  }
</script>

<div class="backdrop on-sky" class:after-dark={night} class:coded={coded && night} class:carpark={near(CHAPTER.carpark)}>
  {#if id}
    <img
      src="{assets}/{id}/still.webp"
      alt=""
      class:evening={shown === "evening"}
      class:night={shown === "night"}
      class:coded
    />
  {/if}
  <canvas
    bind:this={canvas}
    class:visible
    aria-label="{id ? BLOCKS[id].name : 'A block'}, Singapore public housing, {shown
      ? SKIES[shown]
      : 'in daylight'}, with lawn and trees around it"
  ></canvas>
</div>

<main bind:this={main} class="on-sky" class:after-dark={night}>
  <section>
    <div class="text" class:off={!near(CHAPTER.block)}>
      <h1>I ship things, measure them, and delete what doesn’t work.</h1>
      <p>Full-stack engineer in Singapore, currently at Vistra.</p>
      <p class="hint">{hint}</p>
      <p class="which">
        {#if id}<b>{BLOCKS[id].name}</b> <span>{BLOCKS[id].fact}</span>{/if}
      </p>
      <div class="row">
        <button type="button" disabled={busy} onclick={showAnother}>Show another block</button>
        <p>{clock && `Now in Singapore: ${clock}`}</p>
      </div>
      <div class="when" role="group" aria-label="Time of day in the scene">
        {#each PERIODS as period (period)}
          <button type="button" aria-pressed={time === period} onclick={() => choose(period)}>
            {period[0].toUpperCase() + period.slice(1)}
          </button>
        {/each}
      </div>
    </div>
  </section>

  <section>
    <div class="text" class:off={!near(CHAPTER.tour)}>
      <h2 class="big">4 of 99</h2>
      <p>
        I offered a guided tour of my housing map on 99 visits. It was taken on only 4, so I
        stopped offering it.
      </p>
      <Links items={[{ text: "Read what I learned", href: "/flatlas-tour" }]} />
    </div>
  </section>

  <section>
    <div class="text" class:off={!near(CHAPTER.map)}>
      <h2>Flatlas</h2>
      <p>
        My map of about a million resales of Singapore public housing (HDB) flats since 1990. Taller
        stacks mean more flats sold in that town over the past year.
      </p>
      <p class="hint">Tap or point at a town to see its number.</p>
      <Links
        items={[
          { text: "Open Flatlas", href: "https://flatlas.sg" },
          { text: "Read the case study", href: "/flatlas" },
        ]}
      />
    </div>
  </section>

  <section class="tall">
    <div class="text" class:off={!near(CHAPTER.carpark)}>
      <h2>Will there be space when you get there?</h2>
      <p>
        My Telegram bot predicts this for Singapore carparks, 15 to 60 minutes ahead. This one on
        Bedok Reservoir Road has 99 lots. At 12.30 pm on 17 November, every one was taken.
      </p>
      <p class="reading">
        <b>{clockLabel(slot)}</b>
        <span class:full={FREE_LOTS[slot] === 0}>{lotsLabel(slot)}</span>
      </p>
      <input
        type="range"
        min="0"
        max={FREE_LOTS.length - 1}
        bind:value={slot}
        oninput={() => scene?.setSlot(slot)}
        aria-label="Time of day"
        aria-valuetext="{clockLabel(slot)}, {lotsLabel(slot)}"
      />
      <p class="hint">
        Drag to change the time. The counts are real, every half hour. The layout is simplified.
      </p>
      <Links
        items={[
          { text: "Try the bot", href: "https://t.me/sgcarparkpredict_bot" },
          { text: "Read the case study", href: "/carpark" },
        ]}
      />
    </div>
  </section>

  <section>
    <div class="text" class:off={!near(CHAPTER.model)}>
      <h2>Every change gets tested.</h2>
      <p>
        Flatlas’s price model only keeps a change if it does better on sales it hasn’t seen. That cut
        its average error from 6.27% to 5.62%.
      </p>
      <Links items={[{ text: "See every test", href: "/price-model-v3" }]} />
      <p class="hint">Keep scrolling for work, projects and notes.</p>
    </div>
  </section>
</main>

<div class="label" bind:this={label} aria-hidden="true"></div>
<div class="status on-sky" class:after-dark={night} role="status">{status}</div>

<style>
  .backdrop {
    background: var(--sky);
    transition: background-color 0.6s;
  }
  .backdrop.after-dark {
    background: #0a1a33;
  }
  .backdrop.coded {
    background: #010803;
  }
  /* Reduced motion skips the code, so the prerendered page must not start dark. */
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.ready)) .backdrop {
      background: var(--sky);
    }
  }
  .backdrop,
  .backdrop::after,
  img,
  canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  img {
    object-fit: cover;
    object-position: 72% 50%;
    transition: filter 0.6s;
  }
  /* The still is a morning picture. Tint it so there is no bright flash while the scene loads. */
  img.evening {
    filter: sepia(0.3) saturate(1.2) brightness(0.92) hue-rotate(-12deg);
  }
  img.night {
    filter: brightness(0.24) saturate(1.3) hue-rotate(18deg);
  }
  img.coded {
    filter: grayscale(1) brightness(0.16) sepia(1) hue-rotate(70deg) saturate(3);
  }
  canvas {
    display: block;
    opacity: 0;
    transition: opacity 0.6s;
  }
  canvas.visible {
    opacity: 1;
  }
  /* The carpark fills the frame, so its text needs some haze behind it. */
  .backdrop::after {
    content: "";
    z-index: 1;
    background: linear-gradient(
      90deg,
      rgb(232 245 252 / 0.8) 0,
      rgb(232 245 252 / 0.72) calc(4.5vw + 380px),
      rgb(232 245 252 / 0) calc(4.5vw + 600px)
    );
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.5s;
  }
  .backdrop.carpark::after {
    opacity: 1;
  }

  main {
    position: relative;
    z-index: 1;
  }
  /* Sections only provide scroll distance. Their text stays put and fades in place. */
  section {
    min-height: 190vh;
  }
  .tall {
    min-height: 280vh;
  }
  section:last-child {
    min-height: 165vh;
  }
  .text {
    position: fixed;
    top: 0;
    bottom: 0;
    left: var(--gutter);
    width: 430px;
    max-width: calc(100% - 2 * var(--gutter));
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-block: 80px 17vh;
    pointer-events: none;
    transition: opacity 0.35s;
  }
  .text > :global(*) {
    pointer-events: auto;
  }
  .text.off {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.35s,
      visibility 0s 0.35s;
  }
  p {
    margin: 20px 0 0;
  }
  .text .big {
    font-size: clamp(64px, 9vw, 128px);
    font-weight: 300;
    letter-spacing: -0.05em;
  }
  .hint {
    margin-top: 40px;
    font-size: 14px;
  }
  .which {
    min-height: 44px;
    margin-top: 14px;
    font-size: 14px;
  }
  .which b {
    display: block;
    font-weight: 600;
  }
  button {
    min-height: 44px;
    font-size: 14px;
    text-decoration: underline 1px var(--underline);
    text-underline-offset: 0.28em;
  }
  .row {
    display: flex;
    align-items: center;
    column-gap: 18px;
  }
  .row p {
    margin: 0;
    color: var(--soft);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  button:hover {
    text-decoration-color: currentColor;
  }
  button:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .when {
    display: flex;
    flex-wrap: wrap;
    column-gap: 18px;
    margin-top: -8px;
    font-size: 14px;
  }
  .when button {
    min-width: 44px;
    text-align: left;
    text-decoration-color: transparent;
  }
  .when button:hover {
    text-decoration-color: var(--underline);
  }
  /* A stroke thickens the word without changing its width, so the row never shifts. */
  .when button[aria-pressed="true"] {
    -webkit-text-stroke: 0.4px currentColor;
    text-decoration: underline 2px currentColor;
  }
  /* The first chapter holds the most, so it sits higher to stay clear of the trees. */
  section:first-child .text {
    padding-block: 72px max(44px, min(27vh, calc(100vh - 560px)));
  }
  section:first-child .text > p {
    margin-top: 14px;
  }
  section:first-child .hint {
    margin-top: 20px;
  }
  section:first-child .which {
    margin-top: 8px;
  }
  /* A soft halo, for where the row meets the tree tops. */
  .when {
    text-shadow:
      0 0 6px var(--haze),
      0 0 12px var(--haze);
  }
  .reading {
    display: flex;
    align-items: baseline;
    gap: 18px;
    font-size: 19px;
    font-variant-numeric: tabular-nums;
  }
  .reading b {
    min-width: 5.1em;
    font-size: 34px;
    font-weight: 300;
    letter-spacing: -0.03em;
  }
  .full {
    font-weight: 600;
  }
  input {
    width: 100%;
    max-width: 360px;
    height: 44px;
    margin-top: 2px;
    accent-color: var(--ink);
    cursor: pointer;
  }
  input + .hint {
    margin-top: 0;
  }

  .label {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 1;
    padding: 3px 10px 40px;
    border-left: 1px solid var(--ink);
    background: linear-gradient(rgb(255 255 255 / 0.86) 0 0) 0 0 / 100% 46px no-repeat;
    font-size: 14px;
    line-height: 1.35;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.25s;
  }
  .label:global(.flip) {
    border-right: 1px solid var(--ink);
    border-left: 0;
    text-align: right;
  }
  .label :global(b) {
    display: block;
    font-size: 16px;
    font-weight: 600;
  }
  .status {
    position: fixed;
    right: var(--gutter);
    bottom: 20px;
    z-index: 1;
    color: var(--soft);
    font-size: 14px;
  }

  /* Narrow screens: scene on top, text below. */
  @media (max-width: 999px) {
    .backdrop::after {
      display: none;
    }
    .text {
      right: var(--gutter);
      width: auto;
      max-width: none;
      justify-content: flex-end;
      padding-bottom: 44px;
    }
    .text::before {
      content: "";
      position: absolute;
      inset: 46% calc(-1 * var(--gutter)) 0;
      z-index: -1;
      background: linear-gradient(transparent, var(--haze) 34%);
    }
    .tall .text::before {
      top: 41%;
    }
    h1,
    h2 {
      max-width: 12em;
    }
    .text .big {
      font-size: 76px;
    }
    p {
      max-width: 34em;
      margin-top: 12px;
    }
    .hint {
      margin-top: 16px;
    }
    section:first-child .hint {
      margin-top: 16px;
    }
    .status {
      top: 120px;
      bottom: auto;
    }
    section:first-child .text {
      padding-bottom: 20px;
    }
  }
  /* Short phones: tighten the first chapter so it stays below the block. */
  @media (max-width: 999px) and (max-height: 740px) {
    section:first-child .text {
      padding-bottom: 4px;
    }
    h1 {
      font-size: 27px;
    }
    section:first-child .text > p,
    section:first-child .hint {
      margin-top: 6px;
      font-size: 14px;
      line-height: 1.4;
    }
    .which {
      min-height: 0;
    }
    .which span {
      display: none;
    }
    .when {
      margin-top: -6px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .text,
    .text.off,
    img,
    canvas,
    .backdrop,
    .backdrop::after {
      transition: none;
    }
  }
</style>
