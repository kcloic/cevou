<script lang="ts">
  import { COUNTRIES, joinPhone, phoneProblem, splitPhone } from '../lib/phone'

  let { value, onchange }: { value: string | undefined; onchange: (value: string) => void } = $props()

  let country = $state('FR')
  let number = $state('')
  let left = $state(false)
  const problem = $derived(left ? phoneProblem(country, number) : '')
  const example = $derived(country === 'FR' ? '06 12 34 56 78' : country === 'other' ? '+81 90 1234 5678' : '470 12 34 56')

  $effect(() => {
    const outside = value ?? ''
    if (joinPhone(country, number) !== outside) ({ country, number } = splitPhone(outside))
  })
</script>

<fieldset class="phone">
  <legend>Téléphone</legend>
  <label>
    Pays
    <select
      value={country}
      autocomplete="tel-country-code"
      onchange={(e) => {
        country = e.currentTarget.value
        onchange(joinPhone(country, number))
      }}
    >
      {#each COUNTRIES as c (c.code)}
        <option value={c.code}>{c.dial ? `${c.name} (${c.dial})` : c.name}</option>
      {/each}
    </select>
  </label>
  <label>
    Numéro
    <input
      type="tel"
      autocomplete={country === 'other' ? 'tel' : 'tel-national'}
      placeholder="Ex. : {example}"
      value={number}
      oninput={(e) => {
        number = e.currentTarget.value
        onchange(joinPhone(country, number))
      }}
      onblur={() => {
        left = true
        if (!number.trim().startsWith('+')) return
        ;({ country, number } = splitPhone(number))
        onchange(joinPhone(country, number))
      }}
      aria-invalid={problem ? 'true' : undefined}
      aria-describedby={problem ? 'phone-problem' : undefined}
    />
  </label>
  {#if problem}
    <p class="field-error" id="phone-problem">{problem}</p>
  {/if}
</fieldset>

<style>
  .phone {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
    gap: var(--space-2) var(--space-3);
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-2);
  }
  .field-error {
    grid-column: 1 / -1;
  }
</style>
