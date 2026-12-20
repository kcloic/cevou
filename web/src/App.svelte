<script lang="ts">
  import { onDestroy } from 'svelte'
  import { core, type Photo, type ProfileInfo } from './lib/core'
  import { hasDirectAccess, pickNewFile, pickWithDirectAccess, readFile, watch, writeFile } from './lib/files'
  import { loadPhoto, photoFromFile, savePhoto } from './lib/photos'
  import Editor from './Editor.svelte'

  const direct = hasDirectAccess()

  let json = $state('')
  let info = $state<ProfileInfo | null>(null)
  let version = $state('')
  let template = $state('')
  let photo = $state<Photo | null>(null)
  let pages = $state<string[]>([])
  let error = $state('')
  let dirty = $state(false)
  let handle = $state<FileSystemFileHandle | null>(null)
  let conflict = $state(false)
  let pendingDiscard = $state<(() => void) | null>(null)
  let everywhere = $state(false)
  let offer = $state('')
  let onDisk = ''
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let stopWatching = () => {}

  onDestroy(() => (stopWatching(), clearTimeout(saveTimer)))

  $effect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  })

  function forget() {
    stopWatching()
    stopWatching = () => {}
    clearTimeout(saveTimer)
    handle = null
    conflict = false
  }

  async function load(text: string, reload = false) {
    let next: ProfileInfo
    try {
      next = core.profile(text)
    } catch (e) {
      error = String(e)
      if (!reload) {
        info = null
        pages = []
        json = ''
      }
      return
    }
    const kept = next.versions.find((v) => v.id === version)
    const chosen = kept ?? next.versions[0]
    template = chosen.template
    version = chosen.id
    if (next.photo !== info?.photo) photo = next.photo ? await loadPhoto(next.photo) : null
    json = core.withIds(text)
    info = next
    dirty = false
    refresh()
  }

  function guard(action: () => void) {
    if (dirty) pendingDiscard = action
    else action()
  }

  function edit(text: string, show?: string) {
    json = text
    dirty = true
    try {
      const next = core.profile(text)
      const chosen = next.versions.find((v) => v.id === (show ?? version)) ?? next.versions[0]
      template = chosen.template
      version = chosen.id
      info = next
    } catch {}
    refresh()
    clearTimeout(saveTimer)
    if (handle) saveTimer = setTimeout(() => save(false), 1000)
  }

  function normalized(): string | null {
    try {
      return core.normalize(json)
    } catch (e) {
      error = String(e)
      return null
    }
  }

  async function save(overwrite: boolean) {
    const text = normalized()
    if (text === null || !handle) return
    if (!overwrite && (await readFile(handle)) !== onDisk) {
      conflict = true
      return
    }
    const previous = onDisk
    onDisk = text
    try {
      await writeFile(handle, text)
      dirty = false
      conflict = false
    } catch (e) {
      onDisk = previous
      error = `Enregistrement impossible : ${e}`
    }
  }

  function follow(opened: FileSystemFileHandle) {
    handle = opened
    stopWatching = watch(
      opened,
      (text) => {
        if (text === onDisk) return
        if (dirty) conflict = true
        else {
          onDisk = text
          load(text, true)
        }
      },
      (message) => (error = message),
    )
  }

  async function reloadFromDisk() {
    conflict = false
    onDisk = await readFile(handle!)
    await load(onDisk, true)
  }

  async function saveAs() {
    try {
      const created = await pickNewFile()
      onDisk = await readFile(created)
      forget()
      handle = created
      await save(true)
      follow(created)
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') error = String(e)
    }
  }

  function downloadProfile() {
    const text = normalized()
    if (text === null) return
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'profile.json'
    link.click()
    URL.revokeObjectURL(url)
    dirty = false
  }

  function startNew() {
    forget()
    json = core.emptyProfile()
    info = {
      versions: [{ id: 'default', name: 'default', template: 'simple' }],
      templates: core.profile(core.example()).templates,
      photo: null,
    }
    version = 'default'
    template = 'simple'
    photo = null
    pages = []
    dirty = false
    refresh()
  }

  function refresh(candidate = photo): boolean {
    try {
      pages = core.preview(json, version, template, candidate)
      error = ''
      return true
    } catch (e) {
      error = String(e)
      return false
    }
  }

  async function openFile(input: HTMLInputElement, reload: boolean) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const text = await file.text()
    guard(() => (forget(), load(text, reload)))
  }

  async function openWithDirectAccess() {
    const opened = await pickWithDirectAccess()
    forget()
    onDisk = opened.text
    await load(opened.text)
    if (opened.handle && info) follow(opened.handle)
  }

  function chooseTemplate(select: HTMLSelectElement) {
    try {
      edit(core.setSetting(json, version, 'template', JSON.stringify(select.value), everywhere))
    } catch (e) {
      error = String(e)
      select.value = template
    }
  }

  function chooseVersion() {
    template = info!.versions.find((v) => v.id === version)!.template
    refresh()
  }

  async function choosePhoto(file: File | undefined) {
    if (!file || !info?.photo) return
    try {
      const candidate = await photoFromFile(file)
      if (!refresh(candidate)) return
      photo = candidate
      await savePhoto(info.photo, candidate)
    } catch (e) {
      error = String(e)
    }
  }

  function download() {
    try {
      const bytes = core.exportPdf(json, version, template, photo)
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = core.fileName(json, version)
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      error = String(e)
    }
  }

  function svgSource(page: string): string {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(page)
  }
</script>

<main>
  <header>
    <h1>cv-outil</h1>
    <div class="actions">
      {#if direct}
        <button onclick={() => guard(openWithDirectAccess)}>Ouvrir mon profil</button>
      {:else}
        <label class="button">
          Ouvrir mon profil
          <input type="file" accept=".json,application/json" onchange={(e) => openFile(e.currentTarget, false)} />
        </label>
        {#if info}
          <label class="button">
            Recharger le profil
            <input type="file" accept=".json,application/json" onchange={(e) => openFile(e.currentTarget, true)} />
          </label>
        {/if}
      {/if}
      <button onclick={() => guard(() => (forget(), load(core.example())))}>Essayer avec l'exemple</button>
      <button onclick={() => guard(startNew)}>Nouveau profil</button>
    </div>
  </header>

  <section
    class="drop"
    aria-label="Déposer un profil ici"
    ondragover={(e) => e.preventDefault()}
    ondrop={(e) => {
      e.preventDefault()
      const file = e.dataTransfer?.files[0]
      if (file) file.text().then((text) => guard(() => (forget(), load(text))))
    }}
  >
    {#if pendingDiscard}
      <div role="alertdialog" aria-label="Modifications non enregistrées" class="confirm">
        <p>Les modifications non enregistrées seront perdues. Continuer ?</p>
        <button onclick={() => (pendingDiscard!(), (pendingDiscard = null))}>Continuer</button>
        <button onclick={() => (pendingDiscard = null)}>Annuler</button>
      </div>
    {/if}
    {#if conflict}
      <div role="alertdialog" aria-label="Fichier modifié" class="confirm">
        <p>Le fichier a changé sur le disque.</p>
        <button onclick={() => save(true)}>Garder mes modifications</button>
        <button onclick={reloadFromDisk}>Recharger le fichier</button>
      </div>
    {/if}

    {#if !info}
      <p>Déposez votre fichier <code>profile.json</code> ici, ou utilisez « Ouvrir mon profil ».</p>
    {/if}

    {#if error}
      <p class="error" role="alert">{error}</p>
    {/if}

    {#if info}
      <div class="choices">
        <label>
          Version
          <select bind:value={version} onchange={chooseVersion}>
            {#each info.versions as v (v.id)}
              <option value={v.id}>{v.name}</option>
            {/each}
          </select>
        </label>
        <label>
          Modèle
          <select value={template} onchange={(e) => chooseTemplate(e.currentTarget)}>
            {#each info.templates as t (t.id)}
              <option value={t.id}>{t.name}</option>
            {/each}
          </select>
        </label>
        {#if info.photo}
          <label class="button">
            Choisir la photo « {info.photo} »
            <input
              type="file"
              accept="image/*"
              onchange={(e) => {
                const file = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                choosePhoto(file)
              }}
            />
          </label>
        {/if}
        <button onclick={download}>Télécharger le PDF</button>
        {#if !direct}
          <button onclick={downloadProfile}>Télécharger le profil</button>
        {:else if !handle}
          <button onclick={saveAs}>Enregistrer le profil</button>
        {/if}
        {#if dirty && !direct}
          <span class="note">Modifications non téléchargées</span>
        {:else if dirty && !handle}
          <span class="note">Modifications non enregistrées</span>
        {/if}
      </div>

      {#if info.photo && !photo}
        <p class="note">Photo « {info.photo} » non choisie : cliquez sur « Choisir la photo »</p>
      {/if}
      {#if pages.length > 1}
        <p class="warning">
          Le CV fait {pages.length} pages : un recruteur en attend une. Raccourcissez la version ou changez de modèle.
        </p>
      {/if}

      <div class="workspace">
        <Editor {json} {version} bind:everywhere bind:offer onchange={edit} />
        <div class="pages">
          {#each pages as page, i (i)}
            <img src={svgSource(page)} alt="Aperçu, page {i + 1}" />
          {/each}
        </div>
      </div>
    {/if}
  </section>
</main>

<style>
  :global(body) {
    margin: 0;
    font-family: system-ui, sans-serif;
    background: #eef0f3;
    color: #1d232b;
  }
  main {
    max-width: 96rem;
    margin: 0 auto;
    padding: 1rem;
  }
  header,
  .actions,
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
  }
  header {
    justify-content: space-between;
  }
  h1 {
    font-size: 1.4rem;
    margin: 0;
  }
  button,
  .button {
    font: inherit;
    padding: 0.45rem 0.9rem;
    border: 1px solid #1a4fa0;
    border-radius: 0.4rem;
    background: #1a4fa0;
    color: white;
    cursor: pointer;
  }
  .button input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .button:focus-within {
    outline: 2px solid #1a4fa0;
    outline-offset: 2px;
  }
  select {
    font: inherit;
    margin-left: 0.4rem;
    padding: 0.3rem;
  }
  .drop {
    margin-top: 1rem;
    padding: 1rem;
    min-height: 12rem;
    border: 2px dashed #9aa5b4;
    border-radius: 0.6rem;
    background: white;
  }
  .error {
    color: #8a1c1c;
    background: #fbe9e9;
    padding: 0.6rem;
    border-radius: 0.4rem;
  }
  .warning {
    color: #6b4700;
    background: #fff4d6;
    padding: 0.6rem;
    border-radius: 0.4rem;
  }
  .note {
    color: #4a5563;
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(20rem, 1fr) minmax(0, 1.2fr);
    gap: 1.5rem;
    margin-top: 1rem;
    align-items: start;
  }
  @media (max-width: 900px) {
    .workspace {
      grid-template-columns: 1fr;
    }
  }
  .pages {
    display: grid;
    gap: 1rem;
    position: sticky;
    top: 0.5rem;
  }
  .confirm {
    background: #fff4d6;
    padding: 0.6rem;
    border-radius: 0.4rem;
    margin-bottom: 0.75rem;
  }
  .pages img {
    width: 100%;
    box-shadow: 0 1px 6px rgb(0 0 0 / 0.15);
  }
</style>
