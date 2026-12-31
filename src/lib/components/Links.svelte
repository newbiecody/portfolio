<script lang="ts">
  import { base } from "$app/paths";
  import type { Link } from "$lib/home-content";

  let { items }: { items: Link[] } = $props();
</script>

<div class="links">
  {#each items as { text, href } (href)}
    <a href={href.startsWith("/") ? base + href : href}>{text}</a>
  {/each}
</div>

<style>
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 24px;
    margin-top: 16px;
  }
</style>
