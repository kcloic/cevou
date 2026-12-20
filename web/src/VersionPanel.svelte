<script lang="ts">
  import { core } from './lib/core'

  type Item = Record<string, any>
  type Content = { own: boolean; shown: { id: string; bullets?: number[] }[] }

  let {
    json,
    version,
    onchange,
    onsummary,
  }: { json: string; version: string; onchange: (json: string, show?: string) => void; onsummary: () => void } =
    $props()

  const CONTENT = [
    { key: 'education', label: 'Formations' },
    { key: 'projects', label: 'Projets' },
    { key: 'work', label: 'Expériences' },
  ]

  let naming = $state<'new' | 'rename' | null>(null)
  let nameText = $state('')
  let nameError = $state('')
  let heirs = $state<string[] | null>(null)
  let failure = $state('')

  const doc = $derived(JSON.parse(json))
  const explicit = $derived<Item[]>(doc['x-cv']?.versions ?? [])
  const implicitSummary = $derived(explicit.length === 0 && doc.basics?.summary ? 'summary' : undefined)
  const own = $derived<Item>(explicit.find((v) => v.id === version) ?? { id: version, summary: implicitSummary })
  const canDelete = $derived(version !== 'default' && explicit.length > 1)
  const bases = $derived(core.baseChoices(json, version))
  const summaries = $derived<Item[]>(
    doc['x-cv']?.summaries?.length ? doc['x-cv'].summaries : implicitSummary ? [{ id: implicitSummary }] : [],
  )

  $effect(() => {
    void version
    naming = null
    heirs = null
    failure = ''
  })

  function apply(action: () => string) {
    try {
      failure = ''
      onchange(action())
    } catch (e) {
      failure = String(e)
    }
  }

  function nameOf(id: string): string {
    const v = explicit.find((v) => v.id === id)
    return v?.name || id
  }

  function label(entry: Item): string {
    return entry.position || entry.name || entry.studyType || entry.institution || entry.id
  }

  function startNaming(kind: 'new' | 'rename') {
    naming = kind
    nameText = kind === 'rename' ? nameOf(version) : ''
    nameError = ''
  }

  function submitName() {
    try {
      const id = core.versionId(json, nameText, naming === 'rename' ? version : null)
      const next =
        naming === 'new' ? core.addVersion(json, version, nameText) : core.renameVersion(json, version, nameText)
      naming = null
      onchange(next, id)
    } catch (e) {
      nameError = String(e)
    }
  }

  function askRemove() {
    let found: string[]
    try {
      found = core.heirsOf(json, version)
    } catch (e) {
      failure = String(e)
      return
    }
    if (found.length) heirs = found
    else remove()
  }

  function remove() {
    heirs = null
    apply(() => core.removeVersion(json, version))
  }

  function setField(key: string, value: string) {
    apply(() => core.setVersionField(json, version, key, value || null))
  }

  function chooseSummary(value: string) {
    if (value !== '+new') return setField('summary', value)
    apply(() => core.newSummary(json, version))
    if (!failure) onsummary()
  }

  function content(section: string): Content {
    return JSON.parse(core.contentOf(json, version, section))
  }
</script>

<div class="version">
  <h2>{nameOf(version)}</h2>
  <div class="actions">
    <button onclick={() => startNaming('new')}>Nouvelle version</button>
    <button onclick={() => startNaming('rename')}>Renommer</button>
    {#if canDelete}
      <button onclick={askRemove}>Supprimer la version</button>
    {/if}
  </div>

  {#if naming}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        submitName()
      }}
    >
      <label>
        Nom de la version
        <input bind:value={nameText} spellcheck="false" />
      </label>
      <button type="submit">Valider</button>
      <button type="button" onclick={() => (naming = null)}>Annuler</button>
      {#if nameError}
        <p role="alert" class="error">{nameError}</p>
      {/if}
    </form>
  {/if}

  {#if failure}
    <p role="alert" class="error">{failure}</p>
  {/if}

  {#if heirs}
    <div role="alertdialog" aria-label="Supprimer la version" class="confirm">
      <p>Cette version sert de base à : {heirs.join(', ')}. La supprimer quand même ?</p>
      <button onclick={remove}>Supprimer</button>
      <button onclick={() => (heirs = null)}>Annuler</button>
    </div>
  {/if}

  <label>
    Hérite de
    <select value={own.base ?? ''} onchange={(e) => setField('base', e.currentTarget.value)}>
      <option value="">Aucune (tout le profil)</option>
      {#each bases as id (id)}
        <option value={id}>{nameOf(id)}</option>
      {/each}
    </select>
  </label>

  <label>
    Résumé
    <select value={own.summary ?? ''} onchange={(e) => chooseSummary(e.currentTarget.value)}>
      <option value="">Celui de la base</option>
      {#each summaries as s (s.id)}
        <option value={s.id}>{s.id}</option>
      {/each}
      <option value="+new">Nouveau résumé</option>
    </select>
  </label>

  <label>
    Notes (non imprimées)
    <textarea rows="2" value={own.notes ?? ''} oninput={(e) => setField('notes', e.currentTarget.value)} lang="fr"
    ></textarea>
  </label>

  <h3>Contenu de la version</h3>
  {#each CONTENT as section (section.key)}
    {@const c = content(section.key)}
    {@const entries: Item[] = doc[section.key] ?? []}
    {@const hidden = entries.filter((e) => e.id && !c.shown.some((s) => s.id === e.id))}
    <fieldset>
      <legend>{section.label}</legend>
      <ul>
        {#each c.shown as s, i (s.id)}
          {@const entry = entries.find((e) => e.id === s.id) ?? { id: s.id }}
          {@const name = label(entry)}
          <li>
            <label class="inline">
              <input
                type="checkbox"
                checked
                onchange={() => apply(() => core.toggleEntry(json, version, section.key, s.id))}
              />
              Afficher {name}
            </label>
            <button disabled={i === 0} onclick={() => apply(() => core.moveShown(json, version, section.key, s.id, -1))}>
              Monter {name}
            </button>
            <button
              disabled={i === c.shown.length - 1}
              onclick={() => apply(() => core.moveShown(json, version, section.key, s.id, 1))}
            >
              Descendre {name}
            </button>
            {#if entry.highlights?.length}
              <ul>
                {#each entry.highlights as text, b (b)}
                  <li>
                    <label class="inline">
                      <input
                        type="checkbox"
                        aria-label="Puce {b + 1} de {name}"
                        checked={!s.bullets || s.bullets.includes(b + 1)}
                        onchange={() => apply(() => core.toggleBullet(json, version, section.key, s.id, b + 1))}
                      />
                      {text}
                    </label>
                  </li>
                {/each}
              </ul>
            {/if}
          </li>
        {/each}
        {#each hidden as entry (entry.id)}
          <li>
            <label class="inline">
              <input
                type="checkbox"
                onchange={() => apply(() => core.toggleEntry(json, version, section.key, entry.id))}
              />
              Afficher {label(entry)}
            </label>
          </li>
        {/each}
      </ul>
      {#if c.own}
        <button onclick={() => apply(() => core.resetContent(json, version, section.key))}>
          {own.base ? 'Reprendre la base' : 'Tout afficher'}
        </button>
      {/if}
    </fieldset>
  {/each}
</div>

<style>
  .version {
    display: grid;
    gap: 0.75rem;
  }
  h2,
  h3 {
    margin: 0;
  }
  .actions,
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: end;
  }
  label {
    display: grid;
    gap: 0.25rem;
  }
  label.inline {
    display: inline-flex;
    gap: 0.4rem;
    align-items: center;
  }
  ul {
    list-style: none;
    padding-left: 0;
    margin: 0;
    display: grid;
    gap: 0.4rem;
  }
  ul ul {
    padding-left: 1.5rem;
  }
  .error {
    color: #a40000;
  }
</style>
