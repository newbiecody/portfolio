<script lang="ts">
  import "../app.css";
  import { page } from "$app/stores";
  import SiteNav from "$lib/components/SiteNav.svelte";

  let { children } = $props();
  let scrollY = $state(0);
</script>

<svelte:window bind:scrollY />

<!-- The home page has its own, because its menu turns solid much later. -->
{#if $page.route.id !== "/"}
  <SiteNav solid={scrollY > 24} />
{/if}

{@render children()}
