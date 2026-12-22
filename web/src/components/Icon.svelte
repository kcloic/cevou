<script lang="ts">
  let { name }: { name: 'up' | 'down' | 'trash' | 'chevron' } = $props()
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  {#if name === 'up'}
    <path d="m5 12 7-7 7 7" /><path d="M12 19V5" />
  {:else if name === 'down'}
    <path d="M12 5v14" /><path d="m19 12-7 7-7-7" />
  {:else if name === 'trash'}
    <path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
  {:else}
    <path d="m6 9 6 6 6-6" />
  {/if}
</svg>
