<script lang="ts">
  import type { Snippet } from 'svelte'
  import { core } from '../lib/core'
  import { LEVELS, SECTIONS, checksSpelling, entrySummary, fieldProblem, type Field, type Section } from '../lib/fields'
  import { SvelteSet } from 'svelte/reactivity'
  import PhoneField from '../components/PhoneField.svelte'
  import DateField from '../components/DateField.svelte'
  import KeywordsField from '../components/KeywordsField.svelte'
  import VersionPanel from './VersionPanel.svelte'
  import SettingsPanel from './SettingsPanel.svelte'
  import OfferPanel from './OfferPanel.svelte'
  import Dialog from '../components/Dialog.svelte'

  type Item = Record<string, any>

  let {
    json,
    version,
    section: open = $bindable(),
    everywhere = $bindable(),
    photoChoice,
    onchange,
  }: {
    json: string
    version: string
    section: string
    everywhere: boolean
    photoChoice: Snippet
    onchange: (json: string, show?: string) => void
  } = $props()

  const STEPS = [
    { label: 'Mes informations', key: '' },
    { label: 'Adapter à une offre', key: 'offer' },
    { label: 'Mise en page', key: 'settings' },
  ]
  const RARE = ['certificates', 'volunteer', 'awards', 'publications', 'interests']
  const COMMON_SECTIONS = SECTIONS.filter((s) => !RARE.includes(s.key))
  const RARE_SECTIONS = SECTIONS.filter((s) => RARE.includes(s.key))
  let openEntry = $state<number | null>(null)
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

  const rareShown = $derived(
    RARE.includes(open) || RARE_SECTIONS.some((s) => (read(doc, s.path)?.length ?? 0) > 0),
  )
  const step = $derived(Math.max(0, STEPS.findIndex((s) => s.key === open)))
  let lastInformation = $state('basics')
  let tabs = $state<HTMLButtonElement[]>([])

  $effect(() => {
    if (step === 0) lastInformation = open
  })

  function goTo(index: number) {
    open = STEPS[index].key || lastInformation
    pending = null
  }

  function moveTab(e: KeyboardEvent) {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!delta) return
    e.preventDefault()
    const next = (step + delta + STEPS.length) % STEPS.length
    goTo(next)
    tabs[next].focus()
  }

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

  $effect(() => {
    void open
    openEntry = null
  })

  function move(index: number, by: number) {
    if (openEntry === index) openEntry = index + by
    else if (openEntry === index + by) openEntry = index
    update((d) => {
      const list = read(d, current.path)
      ;[list[index], list[index + by]] = [list[index + by], list[index]]
    })
  }

  function add() {
    openEntry = items.length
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
    openEntry = null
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

  const left = new SvelteSet<string>()
  let nameLeft = $state(false)
  const nameMissing = $derived(nameLeft && !last.trim())

  function missing(item: Item): string[] {
    return item.id && current.path.length === 1 ? core.missingFrom(json, current.key, item.id) : []
  }
</script>

{#snippet input(field: Field, item: Item, index: number)}
  {#if field.kind === 'keywords'}
    <KeywordsField label={field.label} example={field.example} value={item[field.key]} onchange={(v) => setField(index, field.key, v)} />
  {:else if field.kind === 'date'}
    <DateField label={field.label} value={item[field.key]} onchange={(v) => setField(index, field.key, v)} />
  {:else if field.kind === 'tel'}
    <PhoneField value={read(item, field.key.split('.'))} onchange={(v) => setField(index, field.key, v)} />
  {:else}
    {@const id = `${current.key}-${index}-${field.key}`}
    {@const problem = left.has(id) ? fieldProblem(field.kind, read(item, field.key.split('.')) ?? '') : ''}
    {@const placeholder = field.example ? `Ex. : ${field.example}` : undefined}
    <label>
      {field.label}
      {#if field.kind === 'language'}
        <input
          list="language-names"
          {placeholder}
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
          {placeholder}
          value={read(item, field.key.split('.')) ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          spellcheck="true"
          lang="fr"
        ></textarea>
      {:else}
        <input
          type={field.kind === 'plain' ? 'text' : field.kind}
          {placeholder}
          value={read(item, field.key.split('.')) ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          onblur={() => left.add(id)}
          aria-invalid={problem ? 'true' : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          spellcheck={checksSpelling(field.kind) ? 'true' : 'false'}
          lang={checksSpelling(field.kind) ? 'fr' : undefined}
        />
      {/if}
    </label>
    {#if problem}
      <p class="field-error" id="{id}-problem">{problem}</p>
    {/if}
  {/if}
{/snippet}

<datalist id="language-names">
  {#each languages as name (name)}
    <option value={name}></option>
  {/each}
</datalist>

{#snippet icon(name: 'up' | 'down' | 'trash' | 'chevron')}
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
{/snippet}

{#snippet iconButton(name: 'up' | 'down' | 'trash', label: string, disabled: boolean, run: () => void)}
  <button class="btn-icon" aria-label={label} title={label} {disabled} onclick={run}>{@render icon(name)}</button>
{/snippet}

{#snippet entry(key: string, label: string)}
  <li>
    <button
      class="sidebar-item"
      aria-current={open === key ? 'page' : undefined}
      onclick={() => ((open = key), (pending = null))}>{label}</button
    >
  </li>
{/snippet}

<section class="editor" data-step={step + 1} aria-label="Modifier mes informations">
  <div class="steps" role="tablist" aria-label="Étapes" tabindex="-1" onkeydown={moveTab}>
    {#each STEPS as s, i (s.label)}
      <button
        bind:this={tabs[i]}
        role="tab"
        id="step-{i + 1}"
        aria-selected={step === i}
        aria-controls="step-panel"
        tabindex={step === i ? 0 : -1}
        onclick={() => goTo(i)}><span class="step-number">{i + 1}</span> {s.label}</button
      >
    {/each}
  </div>
  {#if step === 0}
    <label class="section-picker">
      Rubrique
      <select bind:value={open} onchange={() => (pending = null)}>
        <optgroup label="Mes informations">
          {#each COMMON_SECTIONS as s (s.key)}
            <option value={s.key}>{s.label}</option>
          {/each}
        </optgroup>
        <optgroup label="Autres rubriques">
          {#each RARE_SECTIONS as s (s.key)}
            <option value={s.key}>{s.label}</option>
          {/each}
        </optgroup>
      </select>
    </label>
    <nav aria-label="Rubriques" class="sidebar">
      <h2 id="group-profile">Mes informations</h2>
      <ul aria-label="Mes informations">
        {#each COMMON_SECTIONS as s (s.key)}
          {@render entry(s.key, s.label)}
        {/each}
        <li>
          <details class="sidebar-more" open={rareShown}>
            <summary class="sidebar-item">Autres rubriques</summary>
            <ul aria-label="Autres rubriques">
              {#each RARE_SECTIONS as s (s.key)}
                {@render entry(s.key, s.label)}
              {/each}
            </ul>
          </details>
        </li>
      </ul>
    </nav>
  {/if}
  <div class="editor-body" role="tabpanel" id="step-panel" aria-labelledby="step-{step + 1}">

  {#if open === 'offer'}
    <OfferPanel {json} {version} bind:everywhere {onchange} />
    <h2 class="part-title">Ce que montre cette version</h2>
    <VersionPanel {json} {version} {onchange} onsummary={() => (open = 'summary')} />
  {:else if open === 'settings'}
    <SettingsPanel {json} {version} bind:everywhere {onchange} />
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
      {@render photoChoice()}
      <label>
        Prénom
        <input bind:value={first} oninput={setName} spellcheck="false" autocomplete="given-name" placeholder="Ex. : Camille" />
      </label>
      <label>
        Nom
        <input
          bind:value={last}
          oninput={setName}
          onblur={() => (nameLeft = true)}
          spellcheck="false"
          autocomplete="family-name"
          placeholder="Ex. : Martin"
          aria-invalid={nameMissing ? 'true' : undefined}
          aria-describedby={nameMissing ? 'name-problem' : undefined}
        />
      </label>
      {#if nameMissing}
        <p class="field-error" id="name-problem">Écrivez votre nom : il est obligatoire.</p>
      {/if}
      {#each current.fields as field (field.key)}
        {@render input(field, items[0], 0)}
      {/each}
    </div>
  {:else}
    <ul class="entries">
      {#each items as item, index (index)}
        <li class="entry" data-open={openEntry === index}>
          <div class="entry-header">
            <button
              class="entry-trigger"
              aria-expanded={openEntry === index}
              aria-controls="entry-{index}"
              onclick={() => (openEntry = openEntry === index ? null : index)}
            >
              <span>{entrySummary(current, item)}</span>
              {@render icon('chevron')}
            </button>
            {@render iconButton('up', `Monter l'entrée ${index + 1}`, index === 0, () => move(index, -1))}
            {@render iconButton('down', `Descendre l'entrée ${index + 1}`, index === items.length - 1, () => move(index, 1))}
            {@render iconButton('trash', `Supprimer l'entrée ${index + 1}`, false, () => askRemove(index))}
          </div>
          {#if openEntry === index}
            <div class="entry-content" id="entry-{index}" role="group" aria-label="Entrée {index + 1}">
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
                      <div class="icon-row">
                        {@render iconButton('up', `Monter la puce ${b + 1}`, b === 0, () =>
                          bullets(index, swapped(highlights.length, b, b - 1)),
                        )}
                        {@render iconButton('down', `Descendre la puce ${b + 1}`, b === highlights.length - 1, () =>
                          bullets(index, swapped(highlights.length, b, b + 1)),
                        )}
                        {@render iconButton('trash', `Supprimer la puce ${b + 1}`, false, () =>
                          bullets(index, without(highlights.length, b)),
                        )}
                      </div>
                    </li>
                  {/each}
                </ol>
                <button onclick={() => update((d) => (target(d, index).highlights ??= []).push(''))}>Ajouter une puce</button>
              {/if}
              {#if missing(item).length > 0}
                <p class="note">Absente des versions : {missing(item).join(', ')}</p>
              {/if}
            </div>
          {/if}
            {#if pending?.index === index}
              <Dialog
                label="Confirmer la suppression"
                safe={{ label: 'Annuler', run: () => (pending = null) }}
                risky={{ label: 'Supprimer', run: () => remove(index) }}
                danger
              >
                <p>Cette entrée est utilisée par les versions : {pending.versions.join(', ')}. La supprimer partout ?</p>
              </Dialog>
            {/if}
        </li>
      {/each}
    </ul>
    <button onclick={add}>Ajouter une entrée</button>
  {/if}
  </div>
</section>

<style>
  .warning {
    color: var(--warning-text);
  }
  .editor-body {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .fields {
    display: grid;
    gap: var(--space-3);
  }
  .inline {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  .bullets {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding-left: 1.2rem;
  }
  .note {
    color: var(--muted);
    margin: 0;
  }
</style>
