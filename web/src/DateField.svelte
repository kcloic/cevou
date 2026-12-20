<script lang="ts">
  import { MONTHS, joinDate, splitDate } from './lib/dates'

  let {
    label,
    value,
    disabled = false,
    onchange,
  }: { label: string; value: string | undefined; disabled?: boolean; onchange: (value: string) => void } = $props()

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
    invalid = joined === null
    if (joined === null) return
    seen = joined || undefined
    onchange(joined)
  }
</script>

<span class="date">
  <label>
    {label} : mois
    <select bind:value={month} onchange={write} {disabled}>
      <option value="">—</option>
      {#each MONTHS as name, i (name)}
        <option value={String(i + 1).padStart(2, '0')}>{name}</option>
      {/each}
    </select>
  </label>
  <label>
    {label} : année
    <input bind:value={year} oninput={write} {disabled} inputmode="numeric" maxlength="4" size="5" spellcheck="false" />
  </label>
  {#if invalid}<span class="invalid">Année sur 4 chiffres</span>{/if}
</span>

<style>
  .date {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
  }
  .invalid {
    color: #8a1c1c;
  }
</style>
