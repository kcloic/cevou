<script lang="ts">
  import { core, type Photo, type TemplateChoice, type VersionChoice } from '../lib/core'
  import { renderInTurn } from '../lib/preview'
  import { mainVersion } from '../lib/versions'
  import { tick } from 'svelte'
  import Dialog from '../components/Dialog.svelte'
  import Menu from '../components/Menu.svelte'

  let {
    json,
    versions,
    templates,
    version,
    photo,
    onopen,
    onoffer,
    onchange,
    ondownload,
  }: {
    json: string
    versions: VersionChoice[]
    templates: TemplateChoice[]
    version: string
    photo: Photo | null
    onopen: (id: string) => void
    onoffer: (id: string) => void
    onchange: (json: string, show?: string) => void
    ondownload: (id: string, template: string) => void
  } = $props()

  type Stored = { id: string; base?: string; offer?: string; offerText?: string }

  const stored = $derived<Stored[]>(JSON.parse(json)['x-cv']?.versions ?? [])
  const general = $derived(versions.find((v) => v.id === 'default'))
  const others = $derived(versions.filter((v) => v.id !== 'default'))
  const main = $derived(mainVersion(versions).id)
  const nameOf = (id: string) => versions.find((v) => v.id === id)?.name ?? id

  let thumbnails = $state<Record<string, string | null>>({})
  let creating = $state(false)
  let newName = $state('')
  let newBase = $state('')
  let newTemplate = $state('')
  let nameError = $state('')
  let renaming = $state<string | null>(null)
  let heirs = $state<{ id: string; names: string[] } | null>(null)
  let failure = $state('')

  function startRename(id: string) {
    failure = ''
    newName = nameOf(id)
    nameError = ''
    renaming = id
  }

  function rename() {
    const id = renaming!
    try {
      const renamed = core.versionId(json, newName, id)
      const next = core.renameVersion(json, id, newName)
      renaming = null
      onchange(next, id === version ? renamed : version)
    } catch (e) {
      nameError = String(e)
    }
  }

  function askRemove(id: string) {
    failure = ''
    try {
      heirs = { id, names: core.heirsOf(json, id).map(nameOf) }
    } catch (e) {
      failure = String(e)
    }
  }

  function remove(id: string) {
    heirs = null
    try {
      onchange(core.removeVersion(json, id))
    } catch (e) {
      failure = String(e)
    }
  }

  function startNew() {
    newName = ''
    newBase = main
    newTemplate = ''
    nameError = ''
    creating = true
  }

  async function create() {
    try {
      const id = core.versionId(json, newName, null)
      const added = core.addVersion(json, newBase, newName)
      const next = newTemplate ? core.setSetting(added, id, 'template', JSON.stringify(newTemplate), false) : added
      creating = false
      onchange(next, id)
      await tick()
      document.querySelector<HTMLElement>(`[data-open="${id}"]`)?.focus()
    } catch (e) {
      nameError = String(e)
    }
  }

  $effect(() => {
    const templateOf = new Map(versions.map((v) => [v.id, v.template]))
    const text = json
    const picture = photo
    thumbnails = {}
    return renderInTurn(
      [...templateOf.keys()],
      (id) => core.preview(text, id, templateOf.get(id)!, picture)[0],
      (id, src) => (thumbnails = { ...thumbnails, [id]: src }),
    )
  })

  function site(link: string): string {
    try {
      return new URL(link).hostname.replace(/^www\./, '')
    } catch {
      return link
    }
  }

  function score(id: string, offer: string | undefined): string {
    if (!offer?.trim()) return "Pas d'annonce"
    try {
      const { percentage } = JSON.parse(core.coverageOf(json, id, offer))
      return percentage === null ? "Aucune compétence connue dans l'annonce" : `${percentage} % des compétences de l'offre`
    } catch {
      return 'Score indisponible'
    }
  }
</script>

{#snippet card(v: VersionChoice, heading: 'h2' | 'h3')}
  {@const own = stored.find((s) => s.id === v.id) ?? { id: v.id }}
  <div class="thumbnail">
    {#if thumbnails[v.id]}
      <img class="sheet" src={thumbnails[v.id]} alt="Aperçu de la version {v.name}" />
    {:else if thumbnails[v.id] === null}
      <p class="unavailable">Aperçu indisponible</p>
    {/if}
  </div>
  <div class="body">
    <div class="title">
      <svelte:element this={heading} class="name" id="name-{v.id}">{v.name}</svelte:element>
      {#if v.id === version}
        <span class="badge">Dernière ouverte</span>
      {/if}
    </div>
    {#if v.id === 'default'}
      <p class="muted">
        Votre CV de départ, à envoyer quand il n'y a pas d'offre précise. Les autres versions peuvent partir de lui.
      </p>
    {/if}
    {#if own.base}
      <p class="muted">Part de : {nameOf(own.base)}</p>
    {/if}
    {#if own.offer}
      <p>
        Offre : {site(own.offer)}
        <a href={own.offer} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir l'offre de {v.name}"
          >Ouvrir l'offre</a
        >
      </p>
    {:else if v.id !== 'default'}
      <p class="muted">Aucun lien d'offre</p>
    {/if}
    {#if v.id !== 'default' || own.offerText?.trim()}
      <p class="score">{score(v.id, own.offerText)}</p>
    {/if}
    <div class="actions">
      <button class="btn btn-primary btn-sm" data-open={v.id} aria-label="Ouvrir {v.name}" onclick={() => onopen(v.id)}>Ouvrir</button>
      <button
        class="btn btn-secondary btn-sm"
        aria-label="Télécharger le PDF de {v.name}"
        title="Télécharger le PDF de {v.name}"
        onclick={() => ondownload(v.id, v.template)}>PDF</button
      >
      <Menu label="Actions pour {v.name}" text="Actions">
        {#snippet children(choose)}
          <button class="menu-item" onclick={() => choose(() => startRename(v.id))}>Renommer…</button>
          {#if v.id !== 'default' && stored.length > 1}
            <button class="menu-item" onclick={() => choose(() => askRemove(v.id))}>Supprimer la version…</button>
          {/if}
        {/snippet}
      </Menu>
    </div>
  </div>
{/snippet}

{#snippet actions()}
  <div class="page-actions">
    <button class="btn btn-primary" onclick={startNew}>Nouvelle version</button>
    <button class="btn btn-secondary" onclick={() => onoffer(main)}>Créer pour une offre</button>
  </div>
{/snippet}

<section class="versions" aria-labelledby="versions-title">
  <h1 id="versions-title">Mes versions</h1>
  <p class="lead">Une version par offre : chacune montre ce qui compte pour ce poste, à partir de vos informations.</p>
  {#if failure}
    <p role="alert" class="alert alert-error">{failure}</p>
  {/if}

  {#if general}
    <section class="card general" aria-labelledby="name-default">{@render card(general, 'h2')}</section>
    <h2 class="others">Autres versions</h2>
  {/if}
  {@render actions()}
  {#if others.length}
    <ul class="cards" role="list" aria-label={general ? 'Autres versions' : 'Mes versions'}>
      {#each others as v (v.id)}
        <li class="card">{@render card(v, general ? 'h3' : 'h2')}</li>
      {/each}
    </ul>
  {:else}
    <p class="muted">
      Aucune autre version pour l'instant. Créez-en une par offre, pour montrer ce qui compte pour ce poste.
    </p>
  {/if}
</section>

{#if creating}
  <Dialog
    label="Nouvelle version"
    safe={{ label: 'Annuler', run: () => (creating = false) }}
    risky={{ label: 'Créer', run: create }}
    form
  >
    <label>
      Nom de la version
      <input bind:value={newName} spellcheck="false" oninput={() => (nameError = '')} />
    </label>
    <label>
      Partir de la version
      <select bind:value={newBase}>
        {#each versions as v (v.id)}
          <option value={v.id}>{v.name}</option>
        {/each}
      </select>
    </label>
    <label>
      Modèle
      <select bind:value={newTemplate}>
        <option value="">Comme la version de départ</option>
        {#each templates as t (t.id)}
          <option value={t.id}>{t.name}</option>
        {/each}
      </select>
    </label>
    {#if nameError}
      <p role="alert" class="error">{nameError}</p>
    {/if}
  </Dialog>
{/if}

{#if renaming}
  <Dialog
    label="Renommer"
    safe={{ label: 'Annuler', run: () => (renaming = null) }}
    risky={{ label: 'Valider', run: rename }}
    form
  >
    <label>
      Nom de la version
      <input bind:value={newName} spellcheck="false" oninput={() => (nameError = '')} />
    </label>
    {#if nameError}
      <p role="alert" class="error">{nameError}</p>
    {/if}
  </Dialog>
{/if}

{#if heirs}
  {@const target = heirs.id}
  <Dialog
    label="Supprimer la version"
    safe={{ label: 'Annuler', run: () => (heirs = null) }}
    risky={{ label: 'Supprimer', run: () => remove(target) }}
    danger
  >
    <p>Supprimer « {nameOf(target)} » ? Son annonce et ses choix seront perdus.</p>
    {#if heirs.names.length}
      <p>Cette version sert de base à : {heirs.names.join(', ')}.</p>
    {/if}
  </Dialog>
{/if}

<style>
  .versions {
    display: grid;
    gap: var(--space-3);
    max-width: 72rem;
    margin: 0 auto;
    padding: var(--space-8) var(--space-6);
  }
  h1 {
    font-size: 1.875rem;
    letter-spacing: -0.025em;
  }
  .lead,
  .muted {
    color: var(--muted);
  }
  .page-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
    gap: var(--space-6);
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
  }
  .card {
    display: grid;
    grid-template-rows: auto 1fr;
    min-width: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .general {
    margin-top: var(--space-4);
  }
  @media (min-width: 900px) {
    .general {
      grid-template: auto / 18rem 1fr;
    }
    .general .thumbnail {
      border-right: 1px solid var(--border);
      border-bottom: 0;
      border-radius: var(--radius) 0 0 var(--radius);
    }
    .general .body {
      align-content: center;
      padding: var(--space-6);
    }
    .general .title {
      justify-content: flex-start;
    }
  }
  .thumbnail {
    display: grid;
    place-items: start center;
    height: 12rem;
    overflow: hidden;
    padding: var(--space-4) var(--space-6) 0;
    border-bottom: 1px solid var(--border);
    border-radius: var(--radius) var(--radius) 0 0;
    background: var(--subtle);
  }
  .unavailable {
    align-self: center;
    color: var(--muted);
  }
  .body {
    display: grid;
    gap: var(--space-1);
    align-content: start;
    padding: var(--space-4);
  }
  .title {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    justify-content: space-between;
  }
  .others {
    margin-top: var(--space-6);
    font-size: 1.25rem;
  }
  .name {
    display: -webkit-box;
    min-width: 0;
    overflow: hidden;
    font-size: 1rem;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .score {
    font-weight: 500;
  }
  .actions :global(.menu > summary) {
    height: 2rem;
    padding: 0 var(--space-3);
  }
  .actions :global(.menu-content) {
    right: auto;
    left: 0;
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    margin-top: var(--space-2);
  }
  @media (max-width: 900px) {
    .versions {
      padding: var(--space-6) var(--space-4);
    }
  }
</style>
