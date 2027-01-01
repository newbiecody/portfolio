<script lang="ts">
  import { base } from "$app/paths";
  import { page } from "$app/stores";

  /**
   * `solid` gives the menu a background once page content scrolls under it.
   * `night` turns its text pale while it sits on the night scene.
   */
  let { solid, night = false }: { solid: boolean; night?: boolean } = $props();

  const home = $derived($page.route.id === "/");
  const top = $derived(home ? "" : `${base}/`);
</script>

<nav class:solid class:on-sky={home && !solid} class:after-dark={night && !solid} aria-label="Main">
  <b>
    {#if home}Danson Kang{:else}<a href="{base}/">Danson Kang</a>{/if}
  </b>
  <a href="{top}#work">Work</a>
  <a href="{top}#projects">Projects</a>
  <a href="{top}#notes">Notes</a>
  <a href="{base}/resume" aria-current={$page.route.id === "/resume" ? "page" : undefined}>
    Résumé
  </a>
</nav>

<style>
  nav {
    position: fixed;
    inset: 0 0 auto;
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    gap: 0 24px;
    padding: 14px var(--gutter);
    font-size: 15px;
  }
  nav.solid {
    background: var(--panel);
  }
  b,
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  b {
    margin-right: auto;
    font-weight: 600;
  }
  a:not(:hover, [aria-current]) {
    text-decoration: none;
  }

  @media (max-width: 800px) {
    nav {
      gap: 0 16px;
    }
    b {
      width: 100%;
    }
    nav.solid b {
      display: none;
    }
  }
  @media print {
    nav {
      display: none;
    }
  }
</style>
