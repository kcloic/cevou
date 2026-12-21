<script lang="ts">
  import { core } from '../lib/core'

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

  let failure = $state('')

  const doc = $derived(JSON.parse(json))
  const explicit = $derived<Item[]>(doc['x-cv']?.versions ?? [])
  const implicitSummary = $derived(explicit.length === 0 && doc.basics?.summary ? 'summary' : undefined)
  const own = $derived<Item>(explicit.find((v) => v.id === version) ?? { id: version, summary: implicitSummary })
  const bases = $derived(core.baseChoices(json, version))
  const summaries = $derived<Item[]>(
    doc['x-cv']?.summaries?.length ? doc['x-cv'].summaries : implicitSummary ? [{ id: implicitSummary }] : [],
  )

  $effect(() => {
    void version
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

  const names = $derived(new Map(core.profile(json).versions.map((v) => [v.id, v.name])))
  const nameOf = (id: string) => names.get(id) ?? id

  function label(entry: Item): string {
    return entry.position || entry.name || entry.studyType || entry.institution || entry.id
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
  {#if failure}
    <p role="alert" class="error">{failure}</p>
  {/if}

  <label>
    Partir de la version
    <select value={own.base ?? ''} onchange={(e) => setField('base', e.currentTarget.value)}>
      <option value="">Aucune (toutes vos informations)</option>
      {#each bases as id (id)}
        <option value={id}>{nameOf(id)}</option>
      {/each}
    </select>
  </label>

  <label>
    Résumé
    <select value={own.summary ?? ''} onchange={(e) => chooseSummary(e.currentTarget.value)}>
      <option value="">Celui de la version de départ</option>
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
    gap: var(--space-4);
  }
  label.inline {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    font-weight: 400;
  }
  ul {
    list-style: none;
    padding-left: 0;
    margin: 0;
    display: grid;
    gap: var(--space-2);
  }
  ul ul {
    padding-left: var(--space-6);
  }
  li > button {
    max-width: 100%;
    height: auto;
    min-height: var(--control-height);
    padding-block: var(--space-1);
    white-space: normal;
    text-align: left;
  }
  .error {
    color: var(--error-text);
  }
</style>
