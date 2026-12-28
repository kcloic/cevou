<script lang="ts">
  import { core, type Photo, type TemplateChoice, type VersionChoice } from '../lib/core'
  import { renderInTurn } from '../lib/preview'
  import IconButton from '../components/IconButton.svelte'

  type Item = Record<string, any>
  type Settings = {
    values: Item
    origins: Record<string, string>
    elsewhere: Record<string, string[]>
    templatePhoto: boolean
  }

  let {
    json,
    version,
    versions,
    templates,
    photo,
    everywhere = $bindable(),
    onchange,
  }: {
    json: string
    version: string
    versions: VersionChoice[]
    templates: TemplateChoice[]
    photo: Photo | null
    everywhere: boolean
    onchange: (json: string) => void
  } = $props()

  const FONTS = ['Lato', 'Inter', 'Source Serif 4']

  let failure = $state('')
  let thumbnails = $state<Record<string, string | null>>({})

  const doc = $derived(JSON.parse(json))
  const loaded = $derived.by<{ s?: Settings; error?: string }>(() => {
    try {
      return { s: JSON.parse(core.settingsOf(json, version)) }
    } catch (e) {
      return { error: String(e) }
    }
  })
  const s = $derived<Settings>(
    loaded.s ?? { values: {}, origins: {}, elsewhere: {}, templatePhoto: false },
  )
  const palette = $derived(core.palette())
  const titles = $derived(core.defaultTitles())
  const shown = $derived<string[]>(s.values.sections ?? [])
  const hidden = $derived(Object.keys(titles).filter((key) => !shown.includes(key)))
  const accentInPalette = $derived(palette.some(([, hex]) => hex === s.values.accent))

  $effect(() => {
    void version
    failure = ''
  })

  $effect(() => {
    const [text, id, picture] = [json, version, photo]
    return renderInTurn(
      templates.map((t) => t.id),
      (template) => core.preview(text, id, template, picture)[0],
      (template, src) => (thumbnails = { ...thumbnails, [template]: src }),
    )
  })

  const names = $derived(new Map(versions.map((v) => [v.id, v.name])))
  const nameOf = (id: string) => names.get(id) ?? id

  function origin(key: string): string {
    const from = s.origins[key]
    if (from === 'own') return 'Choisi pour cette version'
    if (from === 'profile') return 'Comme pour toutes les versions'
    if (from?.startsWith('base:')) return `Comme dans la version « ${nameOf(from.slice(5))} »`
    return 'Réglage du modèle'
  }

  function set(key: string, value: unknown, all = everywhere) {
    try {
      failure = ''
      onchange(core.setSetting(json, version, key, value === null ? null : JSON.stringify(value), all))
    } catch (e) {
      failure = String(e)
    }
  }

  function chooseTemplate(e: Event & { currentTarget: HTMLInputElement }) {
    const radios = e.currentTarget.closest('fieldset')!
    set('template', e.currentTarget.value)
    radios.querySelector<HTMLInputElement>(`[value="${s.values.template}"]`)!.checked = true
  }

  function setNumber(key: string, input: HTMLInputElement) {
    const n = input.valueAsNumber
    if (Number.isNaN(n)) set(key, null, false)
    else set(key, n)
  }

  function moved(index: number, by: number): string[] {
    const next = [...shown]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    return next
  }
</script>

{#snippet from(key: string)}
  <p class="origin">
    {origin(key)}
    {#if s.origins[key] === 'own'}
      <button onclick={() => set(key, null, false)}>Annuler ce choix</button>
    {/if}
  </p>
  {#if everywhere && s.elsewhere[key]?.length}
    <p class="origin">Réglé autrement dans : {s.elsewhere[key].map(nameOf).join(', ')}</p>
  {/if}
{/snippet}

{#if loaded.error}
  <p role="alert" class="error">Réglages indisponibles : {loaded.error}</p>
{:else}
<div class="settings">
  <label class="inline">
    <input type="checkbox" bind:checked={everywhere} />
    Pour toutes les versions
  </label>

  {#if failure}
    <p role="alert" class="error">{failure}</p>
  {/if}

  <fieldset>
    <legend>Modèle</legend>
    <div class="gallery">
      {#each templates as t (t.id)}
        <label class="choice">
          <span class="frame">
            {#if thumbnails[t.id]}
              <img class="sheet" src={thumbnails[t.id]} alt="" />
            {:else if thumbnails[t.id] === null}
              <span class="unavailable">Aperçu indisponible</span>
            {/if}
          </span>
          <span class="inline">
            <input
              type="radio"
              name="template"
              aria-label={t.name}
              value={t.id}
              checked={s.values.template === t.id}
              onchange={chooseTemplate}
            />
            {t.name}
          </span>
        </label>
      {/each}
    </div>
    {@render from('template')}
  </fieldset>

  <fieldset>
    <legend>Couleur</legend>
    <div class="swatches">
      <button
        aria-pressed={s.origins.accent === 'template'}
        disabled={!everywhere && !['own', 'template'].includes(s.origins.accent)}
        onclick={() => set('accent', null)}
      >
        Couleur du modèle
      </button>
      {#each palette as [name, hex] (hex)}
        <button
          class="swatch"
          style:--swatch={hex}
          aria-pressed={s.origins.accent !== 'template' && s.values.accent === hex}
          onclick={() => set('accent', hex)}
        >
          {name}
        </button>
      {/each}
    </div>
    <label>
      Couleur personnalisée
      <input
        type="color"
        value={s.values.accent}
        onchange={(e) => {
          set('accent', e.currentTarget.value)
          if (failure) e.currentTarget.value = s.values.accent
        }}
      />
    </label>
    {#if !accentInPalette && s.origins.accent !== 'template'}
      <p>Couleur personnalisée : {s.values.accent}</p>
    {/if}
    {@render from('accent')}
  </fieldset>

  <fieldset>
    <legend>Rubriques</legend>
    <ul>
      {#each shown as key, i (key)}
        <li>
          <div class="entry-header">
            <label class="inline">
              <input
                type="checkbox"
                checked
                disabled={shown.length === 1}
                onchange={() => set('sections', shown.filter((k) => k !== key))}
              />
              {titles[key]}
            </label>
            <IconButton
              name="up"
              label="Monter {titles[key]}"
              disabled={i === 0}
              onclick={() => set('sections', moved(i, -1))}
            />
            <IconButton
              name="down"
              label="Descendre {titles[key]}"
              disabled={i === shown.length - 1}
              onclick={() => set('sections', moved(i, 1))}
            />
          </div>
          <label>
            Titre de « {titles[key]} »
            <input
              value={s.values.titles?.[key] ?? ''}
              placeholder={titles[key]}
              onchange={(e) => set(`titles.${key}`, e.currentTarget.value.trim() || null)}
              spellcheck="true"
              lang="fr"
            />
          </label>
        </li>
      {/each}
      {#each hidden as key (key)}
        <li>
          <label class="inline">
            <input type="checkbox" onchange={() => set('sections', [...shown, key])} />
            {titles[key]}
          </label>
        </li>
      {/each}
    </ul>
    {@render from('sections')}
  </fieldset>

  <fieldset>
    <legend>Police</legend>
    <label>
      Police du texte
      <select value={s.values.font} onchange={(e) => set('font', e.currentTarget.value)}>
        {#each FONTS as font (font)}
          <option>{font}</option>
        {/each}
      </select>
    </label>
    {@render from('font')}
  </fieldset>

  <fieldset>
    <legend>Taille du texte</legend>
    <label>
      Taille (pt)
      <input
        type="number"
        min="8"
        max="12"
        step="0.5"
        value={s.values.size}
        onchange={(e) => setNumber('size', e.currentTarget)}
      />
    </label>
    {@render from('size')}
  </fieldset>

  <fieldset>
    <legend>Marges</legend>
    {#each [['x', 'Marge gauche et droite (cm)'], ['y', 'Marge haut et bas (cm)']] as [axis, label] (axis)}
      <label>
        {label}
        <input
          type="number"
          min="0.5"
          max="3"
          step="0.1"
          value={s.values.margins?.[axis]}
          onchange={(e) => setNumber(`margins.${axis}`, e.currentTarget)}
        />
      </label>
      {@render from(`margins.${axis}`)}
    {/each}
  </fieldset>

  {#if s.templatePhoto}
    <fieldset>
      <legend>Photo</legend>
      <label class="inline">
        <input type="checkbox" checked={s.values.photo} onchange={(e) => set('photo', e.currentTarget.checked)} />
        Afficher la photo
      </label>
      {@render from('photo')}
    </fieldset>
  {/if}
</div>
{/if}

<style>
  .settings {
    display: grid;
    gap: var(--space-4);
  }
  fieldset {
    display: grid;
    gap: var(--space-3);
  }
  .inline {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    font-weight: 400;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: var(--space-2);
  }
  .entry-header > label {
    flex: 1;
    min-width: 0;
  }
  .gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
    gap: var(--space-3);
  }
  .choice {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
  }
  .choice:hover {
    background: var(--subtle);
  }
  .choice:has(:checked) {
    outline: 2px solid var(--primary);
    outline-offset: -1px;
  }
  .choice input {
    flex-shrink: 0;
    margin: 0;
    accent-color: var(--primary);
  }
  .frame {
    display: grid;
    height: 8rem;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--subtle);
  }
  .unavailable {
    place-self: center;
    color: var(--muted);
    font-size: 0.875rem;
    text-align: center;
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .swatch {
    border-left: 1.2rem solid var(--swatch);
  }
  .swatches button[aria-pressed='true'] {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
  }
  .origin {
    margin: 0;
    font-size: 0.875rem;
    color: var(--muted);
  }
  .error {
    color: var(--error-text);
  }
</style>
