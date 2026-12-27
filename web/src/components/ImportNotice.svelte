<script lang="ts">
  import Dialog from './Dialog.svelte'

  let { leftovers, onclose }: { leftovers: string[]; onclose: () => void } = $props()

  let confirming = $state(false)
</script>

<section class="alert notice" aria-label="CV importé">
  <p>CV importé : relisez chaque rubrique, des erreurs sont possibles.</p>
  <button class="btn btn-outline" onclick={() => (leftovers.length ? (confirming = true) : onclose())}>J'ai relu</button>
  {#if leftovers.length}
    <details>
      <summary>Texte non classé ({leftovers.length} {leftovers.length > 1 ? 'lignes' : 'ligne'})</summary>
      <p class="muted">Copiez ce qui vous manque dans la bonne rubrique.</p>
      <pre>{leftovers.join('\n')}</pre>
    </details>
  {/if}
</section>

{#if confirming}
  <Dialog
    label="Texte non classé"
    safe={{ label: 'Annuler', run: () => (confirming = false) }}
    risky={{ label: 'Fermer', run: onclose }}
  >
    <p>Le texte non classé ne sera plus affiché et n'est pas dans votre CV. Fermer ?</p>
  </Dialog>
{/if}

<style>
  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
  }
  details {
    flex-basis: 100%;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  pre {
    max-height: 14rem;
    margin: var(--space-2) 0 0;
    overflow: auto;
    font: inherit;
    white-space: pre-wrap;
    user-select: text;
  }
</style>
