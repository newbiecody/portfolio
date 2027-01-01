<script lang="ts">
  import { onMount } from "svelte";
  import { base } from "$app/paths";
  import BlockScene from "$lib/components/BlockScene.svelte";
  import Links from "$lib/components/Links.svelte";
  import SiteNav from "$lib/components/SiteNav.svelte";
  import { aiPractices, contacts, jobs, noteGroups, projects, type Entry } from "$lib/home-content";

  const siteUrl = "https://dansonkang.com";
  const title = "Danson Kang — Software Engineer";
  const description =
    "Full-stack engineer in Singapore. Builder of Flatlas (flatlas.sg), an interactive map of every HDB resale transaction since 1990. TypeScript, Go, PostgreSQL, PostGIS.";

  let more = $state<HTMLElement>();
  /** The menu gets a background once page content scrolls under it. */
  let overPage = $state(false);
  let night = $state(true); // the scene opens dark

  onMount(() => {
    const onScroll = () => {
      overPage = more!.getBoundingClientRect().top < 54;
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  });
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/" />
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content="{siteUrl}/images/preview.jpg" />
</svelte:head>

{#snippet entries(items: Entry[])}
  <ul class="entries">
    {#each items as { name, meta, text, links, video } (name)}
      <li>
        <h3>{name}</h3>
        <p class="meta">{meta}</p>
        <p>{text}</p>
        {#if video}
          <!-- svelte-ignore a11y_media_has_caption: silent screen recording -->
          <video src="{base}{video}" controls muted playsinline preload="metadata"></video>
        {/if}
        {#if links}<Links items={links} />{/if}
      </li>
    {/each}
  </ul>
{/snippet}

<div class="home">
  <SiteNav solid={overPage} {night} />

  <BlockScene cover={more} bind:night />

  <div class="more" bind:this={more}>
    <section id="work">
      <h2>Work</h2>
      {@render entries(jobs)}
    </section>
    <section id="projects">
      <h2>More projects</h2>
      {@render entries(projects)}
    </section>
    <section id="ai">
      <h2>How I build with AI</h2>
      <ul class="practices">
        {#each aiPractices as practice (practice)}<li>{practice}</li>{/each}
      </ul>
    </section>
    <section id="notes">
      <h2>Notes</h2>
      <div class="groups">
        {#each noteGroups as group (group.label)}
          <div>
            <h3>{group.label}</h3>
            <ul>
              {#each group.notes as note (note.href)}
                <li>
                  <a href="{base}{note.href}">{note.title}</a>
                  <p>{note.blurb}</p>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>
    </section>
    <section id="contact">
      <h2>Say hello</h2>
      <div class="hello">
        <p>I’m open to backend, full-stack and platform work.</p>
        <Links items={contacts} />
      </div>
    </section>
    <p class="credits">
      Block outlines, storeys and carpark readings from
      <a href="https://data.gov.sg">data.gov.sg</a>. Surroundings ©
      <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
    </p>
  </div>
</div>

<style>
  .home {
    position: relative;
    background: var(--sky);
  }
  .home :global(a) {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }

  /* The top edge is Block 142's roofline. */
  .more {
    position: relative;
    z-index: 2;
    padding: clamp(110px, 17vw, 230px) var(--gutter) 72px;
    background: var(--panel);
    clip-path: polygon(0 0, 46% 0, 100% clamp(50px, 9vw, 130px), 100% 100%, 0 100%);
  }
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2.4fr);
    gap: 20px 48px;
    max-width: 1240px;
    padding-block: 52px;
    border-top: 1px solid var(--rule);
    scroll-margin-top: 60px;
  }
  section:first-child {
    padding-top: 0;
    border-top: 0;
    scroll-margin-top: 120px;
  }
  .more h2 {
    font-size: clamp(30px, 3vw, 42px);
  }
  h3 {
    font-size: 22px;
    font-weight: 500;
    line-height: 1.3;
    letter-spacing: -0.01em;
  }
  .more p {
    max-width: 62ch;
    margin-top: 8px;
  }
  .more .meta {
    margin-top: 2px;
    color: var(--soft);
    font-size: 15px;
  }
  .more :global(.links) {
    margin-top: 4px;
  }
  video {
    width: 100%;
    max-width: 560px;
    margin-top: 16px;
    border: 1px solid var(--rule);
  }
  .entries {
    display: grid;
    gap: 36px;
  }
  .practices {
    display: grid;
    gap: 10px;
    font-size: 19px;
  }
  .groups {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 36px 48px;
  }
  .groups li {
    margin-top: 14px;
  }
  .groups li a {
    min-height: 0;
    padding-block: 4px;
    font-weight: 500;
  }
  .groups li p {
    margin-top: 0;
    color: var(--soft);
    font-size: 15px;
  }
  .hello p {
    margin-top: 0;
    font-size: 19px;
  }

  .more .credits {
    color: var(--soft);
    font-size: 14px;
  }
  .credits a {
    display: inline;
  }

  @media (max-width: 999px) {
    .more h2 {
      font-size: 34px;
    }
  }
  @media (max-width: 800px) {
    section,
    .groups {
      grid-template-columns: minmax(0, 1fr);
    }
    section {
      padding-block: 40px;
    }
  }
</style>
