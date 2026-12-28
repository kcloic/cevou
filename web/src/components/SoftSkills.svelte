<script lang="ts">
  import { core } from '../lib/core'
  import { capitalized } from '../lib/fields'

  let { json, onchange }: { json: string; onchange: (json: string) => void } = $props()

  let query = $state('')
  const skills = $derived(core.softSkills(json, query))
  const typed = $derived(skills.typed.map(capitalized))

  function toggle(label: string, chosen: boolean) {
    onchange(chosen ? core.removeSoftSkill(json, label) : core.addSoftSkills(json, [label]))
  }

  function addTyped(e: SubmitEvent) {
    e.preventDefault()
    if (typed.length === 0) return
    onchange(core.addSoftSkills(json, typed))
    query = ''
  }
</script>

<form class="soft-skills" onsubmit={addTyped}>
  <p>3 à 5 suffisent, à illustrer dans vos expériences.</p>
  <label>
    Chercher ou écrire une qualité
    <input value={query} oninput={(e) => (query = e.currentTarget.value)} placeholder="Ex. : écoute" spellcheck="true" lang="fr" />
  </label>
  <div class="choices" role="group" aria-label="Qualités proposées">
    {#each skills.found as { label, chosen } (label)}
      <button type="button" class="btn btn-outline btn-sm" aria-label={label} aria-pressed={chosen} onclick={() => toggle(label, chosen)}>
        {#if chosen}<span aria-hidden="true">✓</span>{/if}
        {label}
      </button>
    {/each}
  </div>
  {#if skills.total > skills.found.length}
    <p>… et {skills.total - skills.found.length} autres : précisez la recherche</p>
  {/if}
  {#if skills.own}
    <button class="btn btn-secondary own">Ajouter « {typed.join(', ')} »</button>
  {/if}
</form>

<style>
  .soft-skills {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .soft-skills p {
    margin: 0;
    font-size: 0.875rem;
    color: var(--muted);
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .choices button {
    height: auto;
    min-height: 2rem;
    white-space: normal;
  }
  .choices button[aria-pressed='true'] {
    background: var(--mark-present);
  }
  .own {
    justify-self: start;
    height: auto;
    min-height: var(--control-height);
    white-space: normal;
    overflow-wrap: anywhere;
  }
</style>
