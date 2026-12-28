<script lang="ts">
  import type { Snippet } from 'svelte'
  import { core, type VersionChoice } from '../lib/core'
  import { LEVELS, SECTIONS, capitalized, checksSpelling, entrySummary, fieldProblem, type Field, type Section } from '../lib/fields'
  import { SvelteSet } from 'svelte/reactivity'
  import PhoneField from '../components/PhoneField.svelte'
  import DateField from '../components/DateField.svelte'
  import KeywordsField from '../components/KeywordsField.svelte'
  import SoftSkills from '../components/SoftSkills.svelte'
  import Dialog from '../components/Dialog.svelte'
  import Icon from '../components/Icon.svelte'
  import IconButton from '../components/IconButton.svelte'

  type Item = Record<string, any>

  let {
    json,
    version,
    versions,
    section: open = $bindable(),
    photoChoice,
    onversions,
    onchange,
  }: {
    json: string
    version: string
    versions: VersionChoice[]
    section: string
    photoChoice: Snippet
    onversions: () => void
    onchange: (json: string, show?: string) => void
  } = $props()

  const RARE = ['certificates', 'volunteer', 'awards', 'publications', 'interests']
  const COMMON_SECTIONS = SECTIONS.filter((s) => !RARE.includes(s.key) && s.key !== 'summary')
  const RARE_SECTIONS = SECTIONS.filter((s) => RARE.includes(s.key))
  let openEntry = $state<number | null>(null)
  let choosing = $state(false)
  let pending = $state<{ index: number; versions: string[] } | null>(null)
  const languages = core.languageNames()
  let typingLanguage = $state<number | null>(null)
  let first = $state('')
  let last = $state('')

  const doc = $derived(JSON.parse(json))
  const current = $derived(SECTIONS.find((s) => s.key === open) ?? SECTIONS[0])
  const items = $derived<Item[]>(current.list ? (read(doc, current.path) ?? []) : [read(doc, current.path) ?? {}])

  const named = $derived(Boolean(doc.basics?.name?.trim()))
  const filled = (key: string) => {
    if (key === 'basics') return named
    const section = SECTIONS.find((s) => s.key === key)!
    return (read(doc, section.path)?.length ?? 0) > 0
  }

  const rareShown = $derived(
    RARE.includes(open) || RARE_SECTIONS.some((s) => (read(doc, s.path)?.length ?? 0) > 0),
  )
  const parts = $derived(open === 'basics' ? core.nameParts(json) : ['', ''])

  $effect(() => {
    if (parts[0] !== first.trim() || parts[1] !== last.trim()) [first, last] = parts
  })

  function setName(givenName: string, familyName: string) {
    first = givenName
    last = familyName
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

  let startedEmpty = false
  const startTyping = (typed: string) => void (startedEmpty = !typed.trim())
  function capitalize(typed: string, save: (text: string) => void) {
    const text = capitalized(typed)
    if (startedEmpty && text !== typed) save(text)
  }

  $effect(() => {
    void open
    openEntry = null
    choosing = false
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

  function changeSoftSkills(next: string) {
    if ((JSON.parse(next).skills ?? []).length < items.length) openEntry = null
    onchange(next)
  }

  function blank(item: Item): boolean {
    return Object.entries(item).every(([key, value]) => key === 'id' || [value].flat().every((v) => v === ''))
  }

  function askRemove(index: number) {
    const id = items[index].id
    const versions = id && current.path.length === 1 ? core.usedBy(json, current.key, id) : []
    if (versions.length > 0 || !blank(items[index])) pending = { index, versions }
    else remove(index)
  }

  function remove(index: number) {
    pending = null
    openEntry = null
    if (current.path.length === 1) onchange(core.removeEntry(json, current.key, index))
    else update((d) => read(d, current.path).splice(index, 1))
  }

  function setBullet(index: number, b: number, text: string) {
    update((d) => (target(d, index).highlights[b] = text))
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

  const namesOf = (ids: string[]) => ids.map((id) => versions.find((v) => v.id === id)?.name ?? id).join(', ')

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
          onfocus={(e) => startTyping(e.currentTarget.value)}
          onblur={(e) => field.capital && capitalize(e.currentTarget.value, (v) => setField(index, field.key, v))}
          spellcheck="true"
          lang="fr"
        ></textarea>
      {:else}
        <input
          type={field.kind === 'plain' ? 'text' : field.kind}
          {placeholder}
          value={read(item, field.key.split('.')) ?? ''}
          oninput={(e) => setField(index, field.key, e.currentTarget.value)}
          onfocus={(e) => startTyping(e.currentTarget.value)}
          onblur={(e) => {
            left.add(id)
            if (field.capital) capitalize(e.currentTarget.value, (v) => setField(index, field.key, v))
          }}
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

{#snippet entry(key: string, label: string)}
  <li>
    <button
      class="sidebar-item"
      aria-current={open === key ? 'page' : undefined}
      onclick={() => ((open = key), (pending = null))}
      >{label}{#if filled(key)}<span class="sr-only">, remplie</span><span class="check" aria-hidden="true">✓</span
        >{/if}</button
    >
  </li>
{/snippet}

<section class="editor with-sidebar" aria-labelledby="information-title">
    <nav aria-label="Rubriques" class="sidebar">
      <h2 id="group-profile">Rubriques</h2>
      <ul aria-label="Mes informations">
        {#each COMMON_SECTIONS as s (s.key)}
          {@render entry(s.key, s.label)}
        {/each}
        <li>
          <details class="disclosure sidebar-more" open={rareShown}>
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
  <div class="editor-body">
    <div class="information-head">
      <h1 id="information-title">Mes informations</h1>
      <p class="note">Remplies une fois, elles servent à toutes vos versions.</p>
    </div>
    <label class="section-picker">
      Rubrique
      <select bind:value={open} onchange={() => (pending = null)}>
        <optgroup label="Mes informations">
          {#each COMMON_SECTIONS as s (s.key)}
            <option value={s.key}>{s.label}{filled(s.key) ? ' ✓' : ''}</option>
          {/each}
        </optgroup>
        <optgroup label="Autres rubriques">
          {#each RARE_SECTIONS as s (s.key)}
            <option value={s.key}>{s.label}{filled(s.key) ? ' ✓' : ''}</option>
          {/each}
        </optgroup>
      </select>
    </label>

  {#if !current.list}
    <div class="fields">
      {@render photoChoice()}
      <label>
        Prénom
        <input value={first} oninput={(e) => setName(e.currentTarget.value, last)} spellcheck="false" autocomplete="given-name" placeholder="Ex. : Camille" />
      </label>
      <label>
        Nom (obligatoire)
        <input
          value={last}
          aria-required="true"
          oninput={(e) => setName(first, e.currentTarget.value)}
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
              <Icon name="chevron" />
            </button>
            <IconButton name="up" label="Monter l'entrée {index + 1}" disabled={index === 0} onclick={() => move(index, -1)} />
            <IconButton
              name="down"
              label="Descendre l'entrée {index + 1}"
              disabled={index === items.length - 1}
              onclick={() => move(index, 1)}
            />
            <IconButton name="trash" label="Supprimer l'entrée {index + 1}" onclick={() => askRemove(index)} />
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
                    required
                    onchange={(v) => setField(index, 'endDate', v)}
                  />
                </div>
              {/if}
              {#if current.bullets}
                {@const highlights: string[] = item.highlights ?? []}
                <div class="done" role="group" aria-labelledby="done-{index}">
                  <p class="done-title" id="done-{index}">Ce que vous avez fait</p>
                  <p class="note">
                    Une action par ligne, 2 à 4 lignes. Commencez par l'action, ajoutez un chiffre si vous en avez un.
                  </p>
                  <ol class="bullets">
                    {#each highlights as text, b (b)}
                      <li>
                        <div class="line-head">
                          <label for="line-{index}-{b}">Ligne {b + 1}</label>
                          <div class="icon-row">
                            <IconButton
                              name="up"
                              label="Monter la ligne {b + 1}"
                              disabled={b === 0}
                              onclick={() => bullets(index, swapped(highlights.length, b, b - 1))}
                            />
                            <IconButton
                              name="down"
                              label="Descendre la ligne {b + 1}"
                              disabled={b === highlights.length - 1}
                              onclick={() => bullets(index, swapped(highlights.length, b, b + 1))}
                            />
                            <IconButton
                              name="trash"
                              label="Supprimer la ligne {b + 1}"
                              onclick={() => bullets(index, without(highlights.length, b))}
                            />
                          </div>
                        </div>
                        <textarea
                          id="line-{index}-{b}"
                          rows="2"
                          placeholder="Ex. : {current.bullets}"
                          value={text}
                          oninput={(e) => setBullet(index, b, e.currentTarget.value)}
                          onfocus={(e) => startTyping(e.currentTarget.value)}
                          onblur={(e) => capitalize(e.currentTarget.value, (v) => setBullet(index, b, v))}
                          spellcheck="true"
                          lang="fr"
                        ></textarea>
                      </li>
                    {/each}
                  </ol>
                  <button onclick={() => update((d) => (target(d, index).highlights ??= []).push(''))}>Ajouter une ligne</button>
                </div>
              {/if}
              {#if missing(item).length > 0}
                <p class="note">Absente des versions : {namesOf(missing(item))}</p>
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
                {#if pending.versions.length}
                  <p>Cette entrée est utilisée par les versions : {namesOf(pending.versions)}. La supprimer partout ?</p>
                {:else}
                  <p>Supprimer « {entrySummary(current, item)} » ? Son contenu sera perdu.</p>
                {/if}
              </Dialog>
            {/if}
        </li>
      {/each}
    </ul>
    <div class="add-row">
      <button onclick={add}>Ajouter une entrée</button>
      {#if current.key === 'skills'}
        <button aria-expanded={choosing} onclick={() => (choosing = !choosing)}>Ajouter des qualités</button>
      {/if}
    </div>
    {#if current.key === 'skills' && choosing}
      <SoftSkills {json} onchange={changeSoftSkills} />
    {/if}
  {/if}
  {#if named}
    <button class="btn btn-secondary next" onclick={onversions}>Voir mes versions</button>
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
    gap: var(--space-4);
  }
  .inline {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  .add-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .bullets {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .done {
    display: grid;
    gap: var(--space-2);
  }
  .done-title {
    margin: 0;
    font-weight: 600;
  }
  .line-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .note {
    color: var(--muted);
    margin: 0;
  }
  .check {
    margin-left: auto;
    color: var(--success);
  }
  .next {
    justify-self: start;
    margin-top: var(--space-4);
  }
  .information-head {
    display: grid;
    gap: var(--space-1);
  }
  h1 {
    font-size: 1.5rem;
    letter-spacing: -0.02em;
  }
</style>
