<script lang="ts">
  import { core, type Photo, type TemplateChoice, type VersionChoice } from '../lib/core'
  import { excerpt } from '../lib/excerpt'
  import type { Tab } from '../lib/routes'
  import OfferPanel from './OfferPanel.svelte'
  import VersionPanel from './VersionPanel.svelte'
  import SettingsPanel from './SettingsPanel.svelte'

  let {
    json,
    version,
    versions,
    templates,
    photo,
    tab = $bindable(),
    everywhere = $bindable(),
    onversion,
    onchange,
  }: {
    json: string
    version: string
    versions: VersionChoice[]
    templates: TemplateChoice[]
    photo: Photo | null
    tab: Tab
    everywhere: boolean
    onversion: (id: string) => void
    onchange: (json: string, show?: string) => void
  } = $props()

  const TABS: { key: Tab; label: string }[] = [
    { key: 'offer', label: 'Offre' },
    { key: 'content', label: 'Contenu' },
    { key: 'settings', label: 'Mise en page' },
  ]
  let tabs = $state<HTMLButtonElement[]>([])
  let summaryField = $state<HTMLTextAreaElement>()
  let failure = $state('')

  $effect(() => {
    void version
    failure = ''
  })

  const doc = $derived(JSON.parse(json))
  const at = $derived(TABS.findIndex((t) => t.key === tab))
  const general = $derived(versions.find((v) => v.id === 'default'))
  const others = $derived(versions.filter((v) => v.id !== 'default'))
  const name = $derived(versions.find((v) => v.id === version)?.name ?? version)
  const summary = $derived(tab === 'content' ? core.summaryOf(json, version) : null)
  const summaryIndex = $derived(
    summary ? (doc['x-cv']?.summaries ?? []).findIndex((s: { id: string }) => s.id === summary) : -1,
  )

  function moveTab(e: KeyboardEvent) {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!delta) return
    e.preventDefault()
    const next = (at + delta + TABS.length) % TABS.length
    tab = TABS[next].key
    tabs[next].focus()
  }

  const explicit = $derived<{ id: string; summary?: string }[]>(doc['x-cv']?.versions ?? [])
  const implicitSummary = $derived(explicit.length === 0 && doc.basics?.summary ? 'summary' : undefined)
  const chosen = $derived(explicit.find((v) => v.id === version)?.summary ?? (explicit.length ? '' : (implicitSummary ?? '')))
  const summaries = $derived<{ id: string; text: string }[]>(
    doc['x-cv']?.summaries?.length ? doc['x-cv'].summaries : implicitSummary ? [{ id: implicitSummary, text: doc.basics.summary }] : [],
  )

  function summaryLabel(s: { id: string; text?: string }): string {
    const text = excerpt(s.text ?? '') || 'Résumé vide'
    const users = versions.filter((v) =>
      explicit.length ? explicit.find((e) => e.id === v.id)?.summary === s.id : s.id === implicitSummary,
    )
    if (!users.length) return text
    return `${users[0].name}${users.length > 1 ? ` + ${users.length - 1}` : ''} : ${text}`
  }

  function chooseSummary(value: string) {
    failure = ''
    try {
      onchange(
        value === '+new' ? core.newSummary(json, version) : core.setVersionField(json, version, 'summary', value || null),
      )
    } catch (e) {
      failure = String(e)
      return
    }
    if (value === '+new') summaryField?.focus()
  }

  function setSummary(text: string) {
    const unlinked = summaryIndex < 0 && explicit.length > 0
    const d = JSON.parse(unlinked ? core.newSummary(json, version) : json)
    if (unlinked) d['x-cv'].summaries.at(-1).text = text
    else if (summaryIndex >= 0) d['x-cv'].summaries[summaryIndex].text = text
    else (d.basics ??= {}).summary = text
    onchange(JSON.stringify(d))
  }
</script>

{#snippet choices()}
  {#each others as v (v.id)}
    <option value={v.id}>{v.name}</option>
  {/each}
{/snippet}

<section class="editor" aria-labelledby="version-title">
  <div class="version-head">
    <nav class="crumbs" aria-label="Fil d'Ariane">
      <a href="#/versions">Mes versions</a>
      <span aria-hidden="true">›</span>
      <label>
        <span class="sr-only">Version</span>
        <select value={version} onchange={(e) => onversion(e.currentTarget.value)}>
          {#if general}
            <option value={general.id}>{general.name}</option>
            {#if others.length}
              <optgroup label="Autres versions">{@render choices()}</optgroup>
            {/if}
          {:else}
            {@render choices()}
          {/if}
        </select>
      </label>
    </nav>
    <h1 id="version-title" class="sr-only">{name}</h1>
    <div class="steps" role="tablist" aria-label="Onglets de la version" tabindex="-1" onkeydown={moveTab}>
      {#each TABS as t, i (t.key)}
        <button
          bind:this={tabs[i]}
          role="tab"
          id="tab-{t.key}"
          aria-selected={at === i}
          aria-controls="tab-panel"
          tabindex={at === i ? 0 : -1}
          onclick={() => (tab = t.key)}>{t.label}</button
        >
      {/each}
    </div>
  </div>
  <div class="editor-body" role="tabpanel" id="tab-panel" aria-labelledby="tab-{tab}">
    {#if tab === 'offer'}
      <OfferPanel {json} {version} {versions} bind:everywhere {onchange} />
    {:else if tab === 'content'}
      <fieldset class="summary">
        <legend>Résumé</legend>
        {#if failure}
          <p role="alert" class="error">{failure}</p>
        {/if}
        <label>
          Résumé utilisé
          <select value={chosen} onchange={(e) => chooseSummary(e.currentTarget.value)}>
            <option value="">Celui de la version de départ</option>
            {#each summaries as s (s.id)}
              <option value={s.id}>{summaryLabel(s)}</option>
            {/each}
            <option value="+new">Nouveau résumé</option>
          </select>
        </label>
        <label>
          Texte du résumé
          <textarea
            bind:this={summaryField}
            rows="6"
            value={summaryIndex >= 0 ? doc['x-cv'].summaries[summaryIndex].text : explicit.length ? '' : (doc.basics?.summary ?? '')}
            oninput={(e) => setSummary(e.currentTarget.value)}
            spellcheck="true"
            lang="fr"
          ></textarea>
        </label>
      </fieldset>
      <h2 class="part-title">Ce que montre cette version</h2>
      <VersionPanel {json} {version} {versions} {onchange} />
    {:else}
      <SettingsPanel {json} {version} {versions} {templates} {photo} bind:everywhere {onchange} />
    {/if}
  </div>
</section>

<style>
  .version-head {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-6) 0;
  }
  .crumbs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
  }
  .crumbs a {
    color: var(--muted);
  }
  .crumbs label {
    min-width: 0;
  }
  .crumbs select {
    max-width: 100%;
    font-weight: 600;
  }
  .summary {
    display: grid;
    gap: var(--space-4);
  }
  .version-head .steps {
    margin: 0;
  }
  @media (max-width: 900px) {
    .version-head {
      padding: var(--space-4) var(--space-4) 0;
    }
  }
</style>
