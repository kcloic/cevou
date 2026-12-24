<script lang="ts">
  import Highlighted, { type Segment } from '../components/Highlighted.svelte'
  import { core, type VersionChoice } from '../lib/core'
  import Dialog from '../components/Dialog.svelte'

  type Found = { label: string; group: string }
  type Job = { code: string; name: string; title?: string }
  type Coverage = { percentage: number | null; present: Found[]; missing: Found[]; toCheck: string[]; jobMissing: string[] }

  let {
    json,
    version,
    versions,
    everywhere = $bindable(),
    onchange,
  }: {
    json: string
    version: string
    versions: VersionChoice[]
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

  const names = $derived(new Map(versions.map((v) => [v.id, v.name])))
  const nameOf = (id: string) => names.get(id) ?? id

  function origin(from: string): string {
    if (from === 'own') return 'Choisi pour cette version'
    if (from === 'profile') return 'Comme pour toutes les versions'
    if (from.startsWith('base:')) return `Comme dans la version « ${nameOf(from.slice(5))} »`
    return 'Aucun métier visé'
  }

  function add(code: string) {
    const codes = target.jobs.map((j) => j.code)
    if (!codes.includes(code)) setJobs([...codes, code])
  }

  function setJobs(codes: string[] | null, all = everywhere) {
    apply(() => core.setJobs(json, version, codes, all))
  }

  const shown = $derived<{ offer?: string; offerText?: string }>(
    (JSON.parse(json)['x-cv']?.versions ?? []).find((v: { id: string }) => v.id === version) ?? {},
  )
  const link = $derived(shown.offer ?? '')
  const offer = $derived(shown.offerText ?? '')

  const scored = $derived.by<{ c?: Coverage; marks?: Segment[]; error?: string }>(() => {
    if (!offer.trim()) return {}
    try {
      const c: Coverage = JSON.parse(core.coverageOf(json, version, offer))
      return { c, marks: c.percentage === null ? undefined : JSON.parse(core.offerMarks(json, version, offer)) }
    } catch (e) {
      return { error: String(e) }
    }
  })

  $effect(() => {
    void version
    failure = ''
    creating = false
  })

  let createFailure = $state('')
  let nameInput = $state<HTMLInputElement>()

  function create() {
    try {
      createFailure = ''
      const made = JSON.parse(core.suggestVersion(json, version, newName, offer))
      notice = made.notice ? { version: made.id, text: made.notice } : null
      newName = ''
      onchange(made.json, made.id)
    } catch (e) {
      createFailure = String(e)
      nameInput?.focus()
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

  let adding = $state<string | null>(null)
  let addGroup = $state('0')
  const skillGroups = $derived<string[]>((JSON.parse(json).skills ?? []).map((g: { name?: string }) => g.name || 'Sans nom'))

  function startAdding(label: string) {
    addGroup = '0'
    adding = label
  }

  function addSkill() {
    const label = adding!
    adding = null
    apply(() => core.addSkill(json, Number(addGroup), label))
  }

  function labels(list: Found[], group: string): string {
    return list
      .filter((f) => f.group === group)
      .map((f) => f.label)
      .join(', ')
  }
</script>

{#snippet byGroup(list: Found[])}
  {#each GROUPS as g (g.key)}
    {@const found = labels(list, g.key)}
    {#if found}
      <div role="group" aria-label={g.title}>
        <h4>{g.title}</h4>
        <p>{found}</p>
      </div>
    {/if}
  {/each}
  {#if !list.length}
    <p>aucune</p>
  {/if}
{/snippet}

<div class="offer">
  {#if failure}
    <p role="alert" class="error">{failure}</p>
  {/if}

  <label>
    Collez l'annonce
    <textarea
      rows="8"
      value={offer}
      oninput={(e) => apply(() => core.setVersionField(json, version, 'offerText', e.currentTarget.value))}
      lang="fr"
    ></textarea>
  </label>

  {#if !offer.trim()}
    <p>Collez le texte de l'offre pour voir ce que votre CV montre et ce qu'il oublie.</p>
  {:else if scored.error}
    <p role="alert" class="error">Score indisponible : {scored.error}</p>
  {:else if scored.c}
    {@const c = scored.c}
    <section class="score" aria-label="Score">
      {#if c.percentage === null}
        <p>Aucune compétence connue trouvée dans l'offre.</p>
      {:else}
        <p class="percentage">{c.percentage} % des compétences de l'offre</p>
      {/if}
      {#if scored.marks}
        <section class="reading" aria-label="Annonce surlignée">
          <p class="legend">
            <mark data-mark="present">Dans votre CV</mark>
            <mark data-mark="missing">Absent de votre CV</mark>
          </p>
          <p class="offer-text"><Highlighted segments={scored.marks} /></p>
        </section>
      {/if}
      <section aria-labelledby="missing-title">
        <h3 id="missing-title">Absentes de votre CV</h3>
        {#if c.missing.length}
          <p class="hint">Ajoutez seulement ce que vous savez vraiment faire.</p>
          {#each GROUPS as g (g.key)}
            {@const found = c.missing.filter((f) => f.group === g.key)}
            {#if found.length}
              <div role="group" aria-label={g.title}>
                <h4>{g.title}</h4>
                <ul class="missing">
                  {#each found as f (f.label)}
                    <li>
                      {f.label}
                      <button class="btn btn-outline btn-sm" aria-label="J'ai {f.label}" onclick={() => startAdding(f.label)}
                        >Je l'ai</button
                      >
                    </li>
                  {/each}
                </ul>
              </div>
            {/if}
          {/each}
        {:else}
          <p>aucune</p>
        {/if}
        {#if c.jobMissing.length}
          <h4>Souvent demandés pour ce métier, absents de votre CV</h4>
          <p>{c.jobMissing.join(', ')}</p>
        {/if}
      </section>
      <section aria-labelledby="present-title">
        <h3 id="present-title">Présentes dans votre CV</h3>
        {@render byGroup(c.present)}
      </section>
      {#if c.toCheck.length}
        <h3>À vérifier vous-même</h3>
        <p>{c.toCheck.join(', ')}</p>
      {/if}
    </section>
  {/if}

  {#if offer.trim()}
    <button onclick={() => (creating = true)}>Créer une version pour cette offre</button>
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
          <input
            bind:this={nameInput}
            bind:value={newName}
            oninput={() => (createFailure = '')}
            placeholder="Ex. : Stage Globex"
            aria-invalid={createFailure ? 'true' : undefined}
            aria-describedby={createFailure ? 'create-problem' : undefined}
          />
        </label>
        {#if createFailure}
          <p role="alert" class="field-error" id="create-problem">{createFailure}</p>
        {/if}
        <div>
          <button class="btn btn-primary" type="submit" disabled={!offer.trim()}>Créer</button>
          <button type="button" onclick={() => (creating = false)}>Annuler</button>
        </div>
      </form>
    {/if}
    {#if notice && notice.version === version}
      <p role="status" class="notice">{notice.text}</p>
    {/if}
  {/if}

  {#if adding}
    <Dialog
      label="Ajouter « {adding} » à vos compétences"
      safe={{ label: 'Annuler', run: () => (adding = null) }}
      risky={{ label: 'Ajouter', run: addSkill }}
      form
    >
      {#if skillGroups.length}
        <label>
          Groupe
          <select bind:value={addGroup}>
            {#each skillGroups as name, i (i)}
              <option value={String(i)}>{name}</option>
            {/each}
          </select>
        </label>
      {:else}
        <p>Un groupe « Compétences » sera créé.</p>
      {/if}
    </Dialog>
  {/if}

  <details class="disclosure offer-details" open={Boolean(link) || target.origin === 'own'}>
    <summary>Détails de l'offre</summary>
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
          <button onclick={() => setJobs(null, false)}>Annuler ce choix</button>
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
  </details>
</div>

<style>
  .offer {
    display: grid;
    gap: var(--space-4);
  }
  label.inline {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    font-weight: 400;
  }
  fieldset {
    display: grid;
    gap: var(--space-3);
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
  }
  .origin {
    color: var(--muted);
  }
  h3 {
    margin: var(--space-4) 0 var(--space-1);
  }
  h4 {
    margin: var(--space-2) 0 0;
    color: var(--muted);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .hint {
    color: var(--muted);
  }
  .missing {
    display: grid;
    gap: var(--space-1);
    padding: 0;
    list-style: none;
  }
  .missing li {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }
  .score {
    display: grid;
    gap: var(--space-2);
  }
  .offer-details {
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-4);
    border-top: 1px solid var(--border);
  }
  p {
    margin: var(--space-1) 0;
  }
  .percentage {
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.015em;
  }
  .reading {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .legend {
    display: flex;
    gap: var(--space-3);
    font-size: 0.75rem;
  }
  .offer-text {
    max-height: 20rem;
    overflow: hidden auto;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    line-height: 1.8;
  }
  .error {
    color: var(--error-text);
  }
  .create {
    display: grid;
    gap: var(--space-3);
  }
  .notice {
    color: var(--warning-text);
  }
</style>
