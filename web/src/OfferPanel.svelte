<script lang="ts">
  import { core } from './lib/core'

  type Found = { label: string; group: string }
  type Job = { code: string; name: string; title?: string }
  type Coverage = { percentage: number | null; present: Found[]; missing: Found[]; toCheck: string[]; jobMissing: string[] }

  let {
    json,
    version,
    offer = $bindable(),
    everywhere = $bindable(),
    onchange,
  }: {
    json: string
    version: string
    offer: string
    everywhere: boolean
    onchange: (json: string, show?: string) => void
  } = $props()

  const GROUPS = [
    { key: 'Skills', title: 'Compétences et outils' },
    { key: 'SoftSkills', title: 'Savoir-être' },
    { key: 'Diplomas', title: 'Diplômes et certifications' },
    { key: 'Languages', title: 'Langues' },
  ]

  let failure = $state('')
  let query = $state('')
  let creating = $state(false)
  let newName = $state('')
  let newLink = $state('')
  let notice = $state<{ version: string; text: string } | null>(null)

  const target = $derived.by<{ jobs: Job[]; origin: string; error?: string }>(() => {
    try {
      return JSON.parse(core.jobsOf(json, version))
    } catch (e) {
      return { jobs: [], origin: 'none', error: String(e) }
    }
  })
  const results = $derived<{ found: Job[]; total: number } | null>(
    query.trim() ? JSON.parse(core.searchJobs(query)) : null,
  )

  function nameOf(id: string): string {
    const v = (JSON.parse(json)['x-cv']?.versions ?? []).find((v: { id: string }) => v.id === id)
    return v?.name || id
  }

  function origin(from: string): string {
    if (from === 'own') return 'Propre à cette version'
    if (from === 'profile') return 'Valeur du profil'
    if (from.startsWith('base:')) return `Héritée de ${nameOf(from.slice(5))}`
    return 'Aucun métier visé'
  }

  function add(code: string) {
    const codes = target.jobs.map((j) => j.code)
    if (!codes.includes(code)) setJobs([...codes, code])
  }

  function setJobs(codes: string[] | null, all = everywhere) {
    apply(() => core.setJobs(json, version, codes, all))
  }

  const link = $derived<string>(
    (JSON.parse(json)['x-cv']?.versions ?? []).find((v: { id: string }) => v.id === version)?.offer ?? '',
  )

  const scored = $derived.by<{ c?: Coverage; error?: string }>(() => {
    if (!offer.trim()) return {}
    try {
      return { c: JSON.parse(core.coverageOf(json, version, offer)) }
    } catch (e) {
      return { error: String(e) }
    }
  })

  $effect(() => {
    void version
    failure = ''
    creating = false
  })

  function create() {
    try {
      failure = ''
      const made = JSON.parse(core.suggestVersion(json, version, newName, offer, newLink))
      notice = made.notice ? { version: made.id, text: made.notice } : null
      newName = ''
      newLink = ''
      onchange(made.json, made.id)
    } catch (e) {
      failure = String(e)
    }
  }

  function apply(action: () => string) {
    try {
      failure = ''
      onchange(action())
    } catch (e) {
      failure = String(e)
    }
  }

  function labels(list: Found[], group: string): string {
    return list
      .filter((f) => f.group === group)
      .map((f) => f.label)
      .join(', ')
  }
</script>

<div class="offer">
  {#if failure}
    <p role="alert" class="error">{failure}</p>
  {/if}

  <label>
    Lien de l'offre
    <input
      type="url"
      value={link}
      onchange={(e) => apply(() => core.setVersionField(json, version, 'offer', e.currentTarget.value.trim()))}
    />
  </label>
  {#if link}
    <a href={link} target="_blank" rel="noopener noreferrer">Ouvrir l'offre</a>
  {/if}

  <fieldset>
    <legend>Métiers visés</legend>
    {#if target.error}
      <p role="alert" class="error">Métiers indisponibles : {target.error}</p>
    {/if}
    <p class="origin">
      {origin(target.origin)}
      {#if target.origin === 'own'}
        <button onclick={() => setJobs(null, false)}>Reprendre la valeur héritée</button>
      {/if}
    </p>
    {#if target.jobs.length}
      <ul aria-label="Métiers choisis">
        {#each target.jobs as job (job.code)}
          <li>
            {job.code} {job.name}
            <button
              aria-label="Retirer {job.name}"
              onclick={() => setJobs(target.jobs.map((j) => j.code).filter((c) => c !== job.code))}>Retirer</button
            >
          </li>
        {/each}
      </ul>
    {/if}
    <label class="inline">
      <input type="checkbox" bind:checked={everywhere} />
      Pour toutes les versions
    </label>
    <label>
      Chercher un métier
      <input type="search" bind:value={query} />
    </label>
    {#if results && results.found.length}
      <ul aria-label="Résultats">
        {#each results.found as job (job.code)}
          <li>
            {job.code} {job.name}{job.title ? ` (${job.title})` : ''}
            <button
              aria-label="Ajouter {job.name}"
              onclick={() => add(job.code)}>Ajouter</button
            >
          </li>
        {/each}
      </ul>
      {#if results.total > results.found.length}
        <p>… et {results.total - results.found.length} autres : précisez la recherche</p>
      {/if}
    {:else if results}
      <p>Aucun métier ne correspond à « {query.trim()} ».</p>
    {/if}
  </fieldset>

  <label>
    Texte de l'offre
    <textarea rows="8" bind:value={offer} lang="fr"></textarea>
  </label>

  <button disabled={!offer.trim()} onclick={() => (creating = true)}>Créer une version pour cette offre</button>
  {#if creating}
    <form
      class="create"
      novalidate
      onsubmit={(e) => {
        e.preventDefault()
        create()
      }}
    >
      <label>
        Nom de la version
        <input bind:value={newName} />
      </label>
      <label>
        Lien de l'offre (facultatif)
        <input type="url" bind:value={newLink} />
      </label>
      <div>
        <button type="submit" disabled={!offer.trim()}>Créer</button>
        <button type="button" onclick={() => (creating = false)}>Annuler</button>
      </div>
    </form>
  {/if}
  {#if notice && notice.version === version}
    <p role="status" class="notice">{notice.text}</p>
  {/if}

  {#if scored.error}
    <p role="alert" class="error">Score indisponible : {scored.error}</p>
  {:else if scored.c}
    {@const c = scored.c}
    <section aria-label="Score">
      {#if c.percentage === null}
        <p>Aucune compétence connue trouvée dans l'offre.</p>
      {:else}
        <p class="percentage">{c.percentage} % des compétences de l'offre</p>
      {/if}
      {#each GROUPS as g (g.key)}
        {@const present = labels(c.present, g.key)}
        {@const missing = labels(c.missing, g.key)}
        {#if present || missing}
          <div role="group" aria-labelledby="group-{g.key}">
            <h3 id="group-{g.key}">{g.title}</h3>
            <p>Présentes : {present || '—'}</p>
            <p>Absentes : {missing || '—'}</p>
          </div>
        {/if}
      {/each}
      {#if c.toCheck.length}
        <h3>Termes à vérifier</h3>
        <p>{c.toCheck.join(', ')}</p>
      {/if}
      {#if c.jobMissing.length}
        <h3>Mots-clés du métier absents du CV</h3>
        <p>{c.jobMissing.join(', ')}</p>
      {/if}
    </section>
  {:else}
    <p>Collez le texte de l'offre pour voir le score.</p>
  {/if}
</div>

<style>
  .offer {
    display: grid;
    gap: 0.75rem;
  }
  label {
    display: grid;
    gap: 0.25rem;
  }
  label.inline {
    display: flex;
    align-items: center;
  }
  fieldset {
    display: grid;
    gap: 0.5rem;
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
  }
  .origin {
    color: #555;
  }
  h3 {
    font-size: 1rem;
    margin: 0.75rem 0 0.25rem;
  }
  p {
    margin: 0.25rem 0;
  }
  .percentage {
    font-size: 1.25rem;
    font-weight: bold;
  }
  .error {
    color: #a40000;
  }
  .create {
    display: grid;
    gap: 0.5rem;
  }
  .notice {
    color: #7a4b00;
  }
</style>
