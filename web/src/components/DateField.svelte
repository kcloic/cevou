<script lang="ts">
  import { MONTHS, joinDate, splitDate } from '../lib/dates'

  let {
    label,
    value,
    disabled = false,
    required = false,
    onchange,
  }: { label: string; value: string | undefined; disabled?: boolean; required?: boolean; onchange: (value: string) => void } = $props()

  let month = $state('')
  let year = $state('')
  let invalid = $state(false)
  let seen: string | undefined | null = null

  $effect(() => {
    if (value === seen) return
    seen = value
    invalid = false
    ;({ month, year } = splitDate(value))
  })

  function write() {
    const joined = joinDate(month, year)
    invalid = joined === null || (required && joined === '')
    if (joined === null || invalid) return
    seen = joined || undefined
    onchange(joined)
  }
</script>

<fieldset class="date" {disabled}>
  <legend>{label}</legend>
  <label>
    Mois (facultatif)
    <select bind:value={month} onchange={write}>
      <option value="">Mois</option>
      {#each MONTHS as name, i (name)}
        <option value={String(i + 1).padStart(2, '0')}>{name}</option>
      {/each}
    </select>
  </label>
  <label>
    Année
    <input bind:value={year} oninput={write} inputmode="numeric" maxlength="4" size="5" spellcheck="false" />
  </label>
  {#if invalid}<span class="invalid">Année sur 4 chiffres</span>{/if}
</fieldset>

<style>
  .date {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: end;
    padding: 0;
    border: 0;
  }
  .date legend {
    padding: 0;
    margin-bottom: var(--space-2);
  }
  .invalid {
    color: var(--error-text);
  }
</style>
