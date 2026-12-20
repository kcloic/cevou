<script lang="ts">
  import { core } from './lib/core'
  import { LEVELS, SECTIONS, checksSpelling, type Field, type Section } from './lib/fields'
  import DateField from './DateField.svelte'
  import KeywordsField from './KeywordsField.svelte'
  import VersionPanel from './VersionPanel.svelte'
  import SettingsPanel from './SettingsPanel.svelte'
  import OfferPanel from './OfferPanel.svelte'

  type Item = Record<string, any>

  let {
    json,
    version,
    everywhere = $bindable(),
    offer = $bindable(),
    onchange,
  }: {
    json: string
    version: string
    everywhere: boolean
    offer: string
    onchange: (json: string, show?: string) => void
  } = $props()

  let open = $state('basics')
  let pending = $state<{ index: number; versions: string[] } | null>(null)
  const languages = core.languageNames()
  let typingLanguage = $state<number | null>(null)
  let first = $state('')
  let last = $state('')

  const doc = $derived(JSON.parse(json))
  const current = $derived(SECTIONS.find((s) => s.key === open) ?? SECTIONS[0])
  const items = $derived<Item[]>(current.list ? (read(doc, current.path) ?? []) : [read(doc, current.path) ?? {}])
  const summary = $derived(open === 'summary' ? core.summaryOf(json, version) : null)
  const summaryIndex = $derived(
    summary ? (doc['x-cv']?.summaries ?? []).findIndex((s: Item) => s.id === summary) : -1,
  )

  const parts = $derived(open === 'basics' ? core.nameParts(json) : ['', ''])

  $effect(() => {
    if (parts[0] !== first.trim() || parts[1] !== last.trim()) [first, last] = parts
  })

  function setName() {
    update((d) => {
      d.basics ??= {}
      d.basics.name = [first.trim(), last.trim()].filter(Boolean).join(' ')
      d.basics['x-givenName'] = first.trim()
    })
  }

  function read(from: any, path: string[]): any {
    return path.reduce((o, k) => o?.[k], from)
  }

  function update(change: (d: any) => void) {
    const d = JSON.parse(json)
    change(d)
    onchange(JSON.stringify(d))
  }

  function target(d: any, index: number): Item {
    let at = d
    current.path.forEach((key, i) => {
      const last = i === current.path.length - 1
      at[key] ??= last && current.list ? [] : {}
      at = at[key]
    })
    return current.list ? at[index] : at
  }

  function setField(index: number, key: string, value: unknown) {
    update((d) => {
      const keys = key.split('.')
      let at = target(d, index)
      for (const k of keys.slice(0, -1)) at = at[k] ??= {}
      const leaf = keys.at(-1)!
      if (value === '' && /date/i.test(leaf)) delete at[leaf]
      else at[leaf] = value
    })
  }

  function tidyLanguage(index: number, key: string, typed: string) {
    typingLanguage = null
    const known = core.canonicalLanguage(typed)
    if (known && known !== typed) setField(index, key, known)
  }

  function setSummary(text: string) {
    update((d) => {
      if (summaryIndex >= 0) d['x-cv'].summaries[summaryIndex].text = text
      else (d.basics ??= {}).summary = text
    })
  }

  function move(index: number, by: number) {
    update((d) => {
      const list = read(d, current.path)
      ;[list[index], list[index + by]] = [list[index + by], list[index]]
    })
  }

  function add() {
    if (current.path.length === 1) onchange(core.addEntry(json, version, current.key))
    else update((d) => (read(d, current.path.slice(0, -1))[current.path.at(-1)!] ??= []).push({}))
  }

  function askRemove(index: number) {
    const id = items[index].id
    const versions = id && current.path.length === 1 ? core.usedBy(json, current.key, id) : []
    if (versions.length > 0) pending = { index, versions }
    else remove(index)
  }

  function remove(index: number) {
    pending = null
    if (current.path.length === 1) onchange(core.removeEntry(json, current.key, index))
    else update((d) => read(d, current.path).splice(index, 1))
  }

  function bullets(index: number, order: number[]) {
    onchange(core.setBullets(json, current.key, index, order))
  }

  function without(length: number, skip: number): number[] {
    return [...Array(length).keys()].filter((i) => i !== skip)
  }

  function swapped(length: number, a: number, b: number): number[] {
    const order = [...Array(length).keys()]
    ;[order[a], order[b]] = [order[b], order[a]]
    return order
  }

  function missing(item: Item): string[] {
    return item.id && current.path.length === 1 ? core.missingFrom(json, current.key, item.id) : []
  }
</script>

{#snippet input(field: Field, item: Item, index: number)}
  {#if field.kind === 'keywords'}
    <KeywordsField label={field.label} value={item[field.key]} onchange={(v) => setField(index, field.key, v)} />
  {:else if field.kind === 'date'}
    <DateField label={field.label} value={item[field.key]} onchange={(v) => setField(index, field.key, v)} />
  {:else}
    <label>
      {field.label}
      {#if field.kind === 'language'}
        <input
          list="language-names"
          value={item[field.key] ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          onfocus={() => (typingLanguage = index)}
          onblur={(e) => tidyLanguage(index, field.key, e.currentTarget.value)}
          spellcheck="false"
        />
        {#if typingLanguage !== index && item[field.key]?.trim() && !core.canonicalLanguage(item[field.key])}
          <span class="warning">Langue absente de la liste : vérifiez l'orthographe.</span>
        {/if}
      {:else if field.kind === 'level'}
        <select
          value={LEVELS.includes(item[field.key]) ? item[field.key] : ''}
          onchange={(e) => setField(index, field.key, e.currentTarget.value)}
        >
          {#if !LEVELS.includes(item[field.key])}
            <option value="" disabled>Choisir un niveau</option>
          {/if}
          {#each LEVELS as level (level)}
            <option>{level}</option>
          {/each}
        </select>
      {:else if field.kind === 'long'}
        <textarea
          rows="3"
          value={read(item, field.key.split('.')) ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          spellcheck="true"
          lang="fr"
        ></textarea>
      {:else}
        <input
          type={field.kind === 'plain' ? 'text' : field.kind}
          value={read(item, field.key.split('.')) ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          spellcheck={checksSpelling(field.kind) ? 'true' : 'false'}
          lang={checksSpelling(field.kind) ? 'fr' : undefined}
        />
      {/if}
    </label>
  {/if}
{/snippet}

<datalist id="language-names">
  {#each languages as name (name)}
    <option value={name}></option>
  {/each}
</datalist>

<section class="editor" aria-label="Modifier le profil">
  <nav>
    <button class="tab" aria-pressed={open === 'version'} onclick={() => ((open = 'version'), (pending = null))}>
      Version
    </button>
    <button class="tab" aria-pressed={open === 'settings'} onclick={() => ((open = 'settings'), (pending = null))}>
      Mise en page
    </button>
    <button class="tab" aria-pressed={open === 'offer'} onclick={() => ((open = 'offer'), (pending = null))}>
      Offre
    </button>
    {#each SECTIONS as s (s.key)}
      <button class="tab" aria-pressed={open === s.key} onclick={() => ((open = s.key), (pending = null))}>
        {s.label}
      </button>
    {/each}
  </nav>

  {#if open === 'version'}
    <VersionPanel {json} {version} {onchange} onsummary={() => (open = 'summary')} />
  {:else if open === 'settings'}
    <SettingsPanel {json} {version} bind:everywhere {onchange} />
  {:else if open === 'offer'}
    <OfferPanel {json} {version} bind:offer bind:everywhere {onchange} />
  {:else if open === 'summary'}
    <label>
      Résumé
      <textarea
        rows="6"
        value={summaryIndex >= 0 ? doc['x-cv'].summaries[summaryIndex].text : (doc.basics?.summary ?? '')}
        oninput={(e) => setSummary(e.currentTarget.value)}
        spellcheck="true"
        lang="fr"
      ></textarea>
    </label>
  {:else if !current.list}
    <div class="fields">
      <label>
        Prénom
        <input bind:value={first} oninput={setName} spellcheck="false" autocomplete="given-name" />
      </label>
      <label>
        Nom
        <input bind:value={last} oninput={setName} spellcheck="false" autocomplete="family-name" />
      </label>
      {#each current.fields as field (field.key)}
        {@render input(field, items[0], 0)}
      {/each}
    </div>
  {:else}
    {#each items as item, index (index)}
      <fieldset>
        <legend>Entrée {index + 1}</legend>
        <div class="fields">
          {#each current.fields as field (field.key)}
            {@render input(field, item, index)}
          {/each}
        </div>
        {#if current.dates}
          <div class="fields">
            <DateField label="Début" value={item.startDate} onchange={(v) => setField(index, 'startDate', v)} />
            <label class="inline">
              <input
                type="checkbox"
                checked={!item.endDate}
                onchange={(e) =>
                  setField(index, 'endDate', e.currentTarget.checked ? '' : String(new Date().getFullYear()))}
              />
              En cours
            </label>
            <DateField
              label="Fin"
              value={item.endDate}
              disabled={!item.endDate}
              onchange={(v) => setField(index, 'endDate', v)}
            />
          </div>
        {/if}
        {#if current.bullets}
          {@const highlights: string[] = item.highlights ?? []}
          <ol class="bullets">
            {#each highlights as text, b (b)}
              <li>
                <label>
                  Puce {b + 1}
                  <textarea
                    rows="2"
                    value={text}
                    oninput={(e) => update((d) => (target(d, index).highlights[b] = e.currentTarget.value))}
                    spellcheck="true"
                    lang="fr"
                  ></textarea>
                </label>
                <button disabled={b === 0} onclick={() => bullets(index, swapped(highlights.length, b, b - 1))}>
                  Monter la puce {b + 1}
                </button>
                <button
                  disabled={b === highlights.length - 1}
                  onclick={() => bullets(index, swapped(highlights.length, b, b + 1))}
                >
                  Descendre la puce {b + 1}
                </button>
                <button onclick={() => bullets(index, without(highlights.length, b))}>Supprimer la puce {b + 1}</button>
              </li>
            {/each}
          </ol>
          <button onclick={() => update((d) => (target(d, index).highlights ??= []).push(''))}>Ajouter une puce</button>
        {/if}
        {#if missing(item).length > 0}
          <p class="note">Absente des versions : {missing(item).join(', ')}</p>
        {/if}
        <div class="row">
          <button disabled={index === 0} onclick={() => move(index, -1)}>Monter l'entrée {index + 1}</button>
          <button disabled={index === items.length - 1} onclick={() => move(index, 1)}>
            Descendre l'entrée {index + 1}
          </button>
          <button onclick={() => askRemove(index)}>Supprimer l'entrée {index + 1}</button>
        </div>
        {#if pending?.index === index}
          <div role="alertdialog" aria-label="Confirmer la suppression" class="confirm">
            <p>Cette entrée est utilisée par les versions : {pending.versions.join(', ')}. La supprimer partout ?</p>
            <button onclick={() => remove(index)}>Supprimer</button>
            <button onclick={() => (pending = null)}>Annuler</button>
          </div>
        {/if}
      </fieldset>
    {/each}
    <button onclick={add}>Ajouter une entrée</button>
  {/if}
</section>

<style>
  .warning {
    color: #7a4b00;
  }
  .editor {
    display: grid;
    gap: 0.75rem;
    align-content: start;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .tab[aria-pressed='true'] {
    background: white;
    color: #1a4fa0;
  }
  fieldset {
    border: 1px solid #c9d0da;
    border-radius: 0.5rem;
    display: grid;
    gap: 0.6rem;
  }
  .fields {
    display: grid;
    gap: 0.5rem;
  }
  label {
    display: grid;
    gap: 0.2rem;
  }
  .inline {
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }
  input,
  textarea {
    font: inherit;
    padding: 0.3rem;
  }
  .bullets {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding-left: 1.2rem;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .note {
    color: #4a5563;
    margin: 0;
  }
  .confirm {
    background: #fff4d6;
    padding: 0.6rem;
    border-radius: 0.4rem;
  }
</style>
