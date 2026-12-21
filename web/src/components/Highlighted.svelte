<script lang="ts">
  export type Segment = { text: string; mark?: 'present' | 'missing' }
  let { segments }: { segments: Segment[] } = $props()
</script>

{#each segments as segment, i (i)}
  {#if segment.mark}
    <mark data-mark={segment.mark}
      >{segment.text}<span class="sr-only"
        >{segment.mark === 'present' ? ' : dans votre CV' : ' : absent de votre CV'}</span
      ></mark
    >
  {:else}
    {segment.text}
  {/if}
{/each}
