<script lang="ts">
  import { core, type VersionChoice } from '../lib/core'
  import { excerpt } from '../lib/excerpt'
  import IconButton from '../components/IconButton.svelte'

  type Item = Record<string, any>
  type Content = { own: boolean; shown: { id: string; bullets?: number[] }[] }

  let {
    json,
    version,
    versions,
    onchange,
  }: {
    json: string
    version: string
    versions: VersionChoice[]
    onchange: (json: string, show?: string) => void
  } = $props()

  const CONTENT = [
    { key: 'education', label: 'Formations' },
    { key: 'projects', label: 'Projets' },
    { key: 'work', label: 'Expériences' },
  ]

  let failure = $state('')

  const doc = $derived(JSON.parse(json))
  const explicit = $derived<Item[]>(doc['x-cv']?.versions ?? [])
  const own = $derived<Item>(explicit.find((v) => v.id === version) ?? { id: version })
  const bases = $derived(core.baseChoices(json, version))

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

  const names = $derived(new Map(versions.map((v) => [v.id, v.name])))
  const nameOf = (id: string) => names.get(id) ?? id

  function label(entry: Item): string {
    return entry.position || entry.name || entry.studyType || entry.institution || entry.id
  }

  function setField(key: string, value: string) {
    apply(() => core.setVersionField(json, version, key, value || null))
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

  {#key version}
    <details class="disclosure">
      <summary>Notes (non imprimées){own.notes?.trim() ? ` : ${excerpt(own.notes)}` : ''}</summary>
      <textarea
        aria-label="Notes (non imprimées)"
        rows="2"
        value={own.notes ?? ''}
        oninput={(e) => setField('notes', e.currentTarget.value)}
        lang="fr"
      ></textarea>
    </details>
  {/key}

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
            <div class="entry-header">
              <label class="inline">
                <input
                  type="checkbox"
                  checked
                  onchange={() => apply(() => core.toggleEntry(json, version, section.key, s.id))}
                />
                {name}
              </label>
              <IconButton
                name="up"
                label="Monter {name}"
                disabled={i === 0}
                onclick={() => apply(() => core.moveShown(json, version, section.key, s.id, -1))}
              />
              <IconButton
                name="down"
                label="Descendre {name}"
                disabled={i === c.shown.length - 1}
                onclick={() => apply(() => core.moveShown(json, version, section.key, s.id, 1))}
              />
            </div>
            {#if entry.highlights?.length}
              <ul>
                {#each entry.highlights as text, b (b)}
                  <li>
                    <label class="inline">
                      <input
                        type="checkbox"
                        aria-label="Ligne {b + 1} de {name}"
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
              {label(entry)}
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
  textarea {
    margin-top: var(--space-2);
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
  li > ul {
    margin-top: var(--space-2);
  }
  label.inline input {
    flex-shrink: 0;
  }
  .entry-header > label {
    flex: 1;
    min-width: 0;
  }
  .error {
    color: var(--error-text);
  }
</style>
