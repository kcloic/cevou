<script lang="ts">
  import { mainVersion } from './lib/versions'
  import { onDestroy } from 'svelte'
  import { core, type Photo, type ProfileInfo } from './lib/core'
  import { svgSource } from './lib/preview'
  import { hashOf, screenOf, type Tab, type View } from './lib/routes'
  import { CV_FILES, hasDirectAccess, isPdf, pickNewFile, pickWithDirectAccess, readFile, watch, writeFile } from './lib/files'
  import { importPdf } from './lib/import'
  import { loadPhoto, photoFromFile, savePhoto } from './lib/photos'
  import Editor from './editor/Editor.svelte'
  import Dialog from './components/Dialog.svelte'
  import ImportNotice from './components/ImportNotice.svelte'
  import Menu from './components/Menu.svelte'
  import Home from './views/Home.svelte'
  import Help from './views/Help.svelte'
  import Versions from './views/Versions.svelte'
  import VersionEditor from './editor/VersionEditor.svelte'

  const direct = hasDirectAccess()

  let json = $state('')
  let info = $state<ProfileInfo | null>(null)
  let version = $state('')
  let template = $state('')
  let named = $state(true)
  let photo = $state<Photo | null>(null)
  let pages = $state<string[]>([])
  let error = $state('')
  let downloaded = $state<{ file: string } | null>(null)
  let dirty = $state(false)
  let handle = $state<FileSystemFileHandle | null>(null)
  let conflict = $state(false)
  let pendingDiscard = $state<(() => void) | null>(null)
  let everywhere = $state(false)
  let dragging = $state(false)
  let view = $state<View>('home')
  let mobileView = $state<'edit' | 'preview'>('edit')
  let section = $state('basics')
  let tab = $state<Tab>('offer')
  let saveFailed = $state(false)
  let stored = $state(false)
  let leftovers = $state<string[] | null>(null)
  let importing = $state(false)

  const profileName = $derived<string>(json ? (JSON.parse(json).basics?.name ?? '').trim() : '')
  const saveState = $derived(
    !dirty
      ? stored
        ? 'Tout est enregistré'
        : 'Pas encore enregistré'
      : handle && !saveFailed
        ? 'Enregistrement…'
        : direct
          ? 'Modifications non enregistrées'
          : 'Modifications non téléchargées',
  )

  const saveTone = $derived(
    !dirty ? (stored ? 'saved' : 'unsaved') : handle && !saveFailed ? 'saving' : saveFailed && named ? 'failed' : 'unsaved',
  )

  const mustSave = $derived(named && dirty && !handle)

  $effect(() => {
    if (!downloaded || mustSave) return
    const timer = setTimeout(() => (downloaded = null), 5000)
    return () => clearTimeout(timer)
  })

  let onDisk = ''
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let stopWatching = () => {}

  onDestroy(() => (stopWatching(), clearTimeout(saveTimer)))

  function showAddress() {
    const shown = screenOf(location.hash)
    if (!shown || (!['home', 'help'].includes(shown.view) && !info)) {
      history.replaceState(history.state, '', '#/')
      view = 'home'
      return
    }
    if (
      (shown.view === 'version' && !info!.versions.some((v) => v.id === shown.version)) ||
      (shown.view === 'versions' && location.hash !== '#/versions')
    ) {
      history.replaceState(history.state, '', '#/versions')
      view = 'versions'
      return
    }
    view = shown.view
    if (shown.section) section = shown.section
    if (shown.tab) tab = shown.tab
    if (shown.version && shown.version !== version) {
      version = shown.version
      chooseVersion()
    }
  }
  showAddress()

  $effect(() => {
    const wanted = hashOf({ view, section, version, tab })
    const shown = screenOf(location.hash)
    if (shown && hashOf(shown) === wanted) return
    history.pushState({ depth: (history.state?.depth ?? 0) + 1 }, '', wanted)
  })

  function leaveHelp() {
    if ((history.state?.depth ?? 0) > 0) history.back()
    else {
      history.replaceState(null, '', '#/')
      view = 'home'
    }
  }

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

  async function load(text: string, reload = false, fromFile = true): Promise<boolean> {
    let next: ProfileInfo
    try {
      next = core.profile(text)
    } catch (e) {
      error = String(e)
      if (!reload) {
        info = null
        pages = []
        json = ''
        view = 'home'
      }
      return false
    }
    const kept = next.versions.find((v) => v.id === version)
    const chosen = kept ?? mainVersion(next.versions)
    template = chosen.template
    version = chosen.id
    if (next.photo !== info?.photo) photo = next.photo ? await loadPhoto(next.photo) : null
    json = core.withIds(text)
    info = next
    dirty = false
    stored = fromFile
    refresh()
    if (!reload) {
      leftovers = null
      view = 'versions'
    }
    else if (view === 'version' && !kept) view = 'versions'
    return true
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
      const chosen = next.versions.find((v) => v.id === (show ?? version)) ?? mainVersion(next.versions)
      template = chosen.template
      version = chosen.id
      info = next
    } catch {}
    refresh()
    clearTimeout(saveTimer)
    saveFailed = !named
    if (handle && named) saveTimer = setTimeout(() => save(false), 1000)
  }

  function normalized(): string | null {
    if (!named) {
      error = 'Écrivez votre nom dans « Mes informations » pour enregistrer le CV.'
      return null
    }
    try {
      return core.normalize(json)
    } catch (e) {
      error = String(e)
      return null
    }
  }

  async function save(overwrite: boolean) {
    const text = normalized()
    saveFailed = text === null
    if (text === null || !handle) return
    const previous = onDisk
    const saved = json
    try {
      if (!overwrite && (await readFile(handle)) !== onDisk) {
        conflict = true
        return
      }
      onDisk = text
      await writeFile(handle, text)
      dirty = json !== saved
      stored = true
      conflict = false
    } catch (e) {
      onDisk = previous
      saveFailed = true
      error = `Enregistrement impossible : ${e}`
    }
  }

  function follow(opened: FileSystemFileHandle) {
    handle = opened
    stopWatching = watch(
      opened,
      async (text) => {
        if (text === onDisk) return
        if (dirty) conflict = true
        else if (await load(text, true)) onDisk = text
      },
      (message) => (error = message),
    )
  }

  async function reloadFromDisk() {
    conflict = false
    const text = await readFile(handle!)
    if (await load(text, true)) onDisk = text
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
    link.download = 'mon-cv.json'
    link.click()
    URL.revokeObjectURL(url)
    dirty = false
    stored = true
  }

  function startNew(text = core.emptyProfile()) {
    forget()
    stored = false
    leftovers = null
    json = text
    info = {
      versions: [{ id: 'default', name: 'Version générale', template: 'simple' }],
      templates: core.profile(core.example()).templates,
      photo: null,
    }
    version = 'default'
    template = 'simple'
    photo = null
    pages = []
    dirty = false
    refresh()
    section = 'basics'
    view = 'info'
  }

  function refresh(candidate = photo): boolean {
    try {
      named = core.nameParts(json)[1].trim() !== ''
      if (!named) {
        pages = []
        error = ''
        return true
      }
      pages = core.preview(json, version, template, candidate)
      error = ''
      return true
    } catch (e) {
      error = String(e)
      return false
    }
  }

  async function startFrom(pdf: Promise<ArrayBuffer> | ArrayBuffer) {
    importing = true
    error = ''
    try {
      const before = json
      const imported = await importPdf(await pdf)
      const show = () => {
        startNew(imported.profile)
        dirty = true
        leftovers = imported.leftovers
      }
      if (json === before) show()
      else guard(show)
    } catch (e) {
      error = String(e)
    } finally {
      importing = false
    }
  }

  function openContent(file: File, reload = false) {
    file
      .text()
      .then((text) => {
        const pdf = isPdf(file.name, text)
        guard(() => (pdf ? startFrom(file.arrayBuffer()) : (forget(), load(text, reload))))
      })
      .catch((e) => (error = String(e)))
  }

  function openFile(input: HTMLInputElement, reload: boolean) {
    const file = input.files?.[0]
    input.value = ''
    if (file) openContent(file, reload)
  }

  async function openWithDirectAccess() {
    try {
      const opened = await pickWithDirectAccess()
      if ('pdf' in opened) return await startFrom(opened.pdf)
      forget()
      onDisk = opened.text
      await load(opened.text)
      if (info) follow(opened.handle)
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') error = String(e)
    }
  }

  function chooseVersion() {
    template = info!.versions.find((v) => v.id === version)!.template
    refresh()
  }

  async function choosePhoto(file: File | undefined) {
    if (!file || !info) return
    try {
      const candidate = await photoFromFile(file)
      if (!refresh(candidate)) return
      photo = candidate
      const name = info.photo ?? file.name
      if (!info.photo) {
        const d = JSON.parse(json)
        ;(d.basics ??= {}).image = name
        edit(JSON.stringify(d))
      }
      await savePhoto(name, candidate)
    } catch (e) {
      error = String(e)
    }
  }

  const versionName = $derived(info?.versions.find((v) => v.id === version)?.name ?? '')

  function download(id = version, chosen = template) {
    downloaded = null
    if (!named) {
      error = 'Écrivez votre nom dans « Mes informations » pour télécharger le PDF.'
      return
    }
    try {
      const bytes = core.exportPdf(json, id, chosen, photo)
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = core.fileName(json, id)
      link.click()
      URL.revokeObjectURL(url)
      downloaded = { file: link.download }
    } catch (e) {
      error = String(e)
    }
  }

</script>

<svelte:window
  onpopstate={showAddress}
  ondragenter={() => (dragging = true)}
  ondragover={(e) => e.preventDefault()}
  ondragleave={(e) => {
    if (!e.relatedTarget) dragging = false
  }}
  ondrop={(e) => {
    e.preventDefault()
    dragging = false
    const file = e.dataTransfer?.files[0]
    if (file) openContent(file)
  }}
/>

{#if dragging}
  <div class="drop-overlay">Déposez votre fichier CV ici</div>
{/if}

{#snippet saveButton()}
  <button class="btn btn-outline save" onclick={direct ? saveAs : downloadProfile}>Enregistrer mon CV</button>
{/snippet}

<header>
  <a
    class="brand"
    href="#/"
    onclick={(e) => {
      e.preventDefault()
      view = 'home'
    }}
  >
    <img src="logo.svg" alt="" width="40" height="40" />
    <span>Cévou</span>
  </a>
  {#if view === 'home'}
    <a
      class="btn btn-secondary help"
      href="#/aide"
      onclick={(e) => {
        e.preventDefault()
        view = 'help'
      }}>Comment ça marche ?</a
    >
  {/if}
  {#if info && ['info', 'versions', 'version'].includes(view)}
    <div class="document">
      <h1>{profileName || 'Nouveau CV'}</h1>
      <span class="save-state" data-state={saveTone}>{saveState}</span>
    </div>
    {#if mustSave}
      {@render saveButton()}
    {/if}
    <nav class="main-nav" aria-label="Navigation principale">
      <a
        href={hashOf({ view: 'info', section })}
        aria-current={view === 'info' ? 'page' : undefined}
        onclick={(e) => {
          e.preventDefault()
          view = 'info'
        }}>Mes informations</a
      >
      <a
        href="#/versions"
        aria-current={view === 'versions' || view === 'version' ? 'page' : undefined}
        onclick={(e) => {
          e.preventDefault()
          view = 'versions'
        }}>Mes versions</a
      >
    </nav>
    <Menu label="Fichier">
      {#snippet children(fromMenu)}
        {#if direct}
          <button class="menu-item" onclick={() => fromMenu(() => guard(openWithDirectAccess))}>Ouvrir mon CV</button>
        {:else}
          <label class="menu-item">
            Ouvrir mon CV
            <input type="file" accept={CV_FILES} onchange={(e) => fromMenu(() => openFile(e.currentTarget, false))} />
          </label>
          <label class="menu-item">
            Recharger mon CV
            <input type="file" accept=".json,application/json" onchange={(e) => fromMenu(() => openFile(e.currentTarget, true))} />
          </label>
        {/if}
        {#if !direct}
          <button class="menu-item" onclick={() => fromMenu(downloadProfile)}>Télécharger mon fichier CV</button>
        {:else if !handle && !mustSave}
          <button class="menu-item" onclick={() => fromMenu(saveAs)}>Enregistrer mon CV</button>
        {/if}
        <button class="menu-item" onclick={() => fromMenu(() => guard(() => startNew()))}>Nouveau CV</button>
        <button class="menu-item" onclick={() => fromMenu(() => guard(() => (forget(), load(core.example(), false, false))))}>Voir un exemple</button>
        <button class="menu-item" onclick={() => fromMenu(() => (view = 'help'))}>Comment ça marche ?</button>
      {/snippet}
    </Menu>
    {#if view !== 'versions'}
      <button
        class="btn btn-primary"
        aria-label="Télécharger le PDF de {versionName}"
        title="Version : {versionName}"
        onclick={() => download()}><span class="verb">Télécharger le</span> PDF</button
      >
    {/if}
  {/if}
</header>

<main>
    {#if pendingDiscard}
      <Dialog
        label="Modifications non enregistrées"
        safe={{ label: 'Annuler', run: () => (pendingDiscard = null) }}
        risky={{ label: 'Continuer', run: () => (pendingDiscard!(), (pendingDiscard = null)) }}
        danger
      >
        <p>Les modifications non enregistrées seront perdues. Continuer ?</p>
      </Dialog>
    {/if}
    {#if conflict}
      <Dialog
        label="Fichier modifié"
        safe={{ label: 'Garder mes modifications', run: () => save(true) }}
        risky={{ label: 'Recharger le fichier', run: reloadFromDisk }}
      >
        <p>Le fichier a changé sur le disque.</p>
      </Dialog>
    {/if}

    {#if importing}
      <p class="alert" role="status">Lecture du PDF…</p>
    {/if}
    {#if leftovers}
      <ImportNotice {leftovers} onclose={() => (leftovers = null)} />
    {/if}
    {#if error}
      <p class="alert alert-error" role="alert">{error}</p>
    {/if}
    {#if downloaded}
      <p class="alert" role="status">
        PDF « {downloaded.file} » téléchargé.
        {#if mustSave}
          <span>Enregistrez aussi votre CV pour pouvoir le modifier plus tard.</span>
          {@render saveButton()}
        {/if}
      </p>
    {/if}

    {#if view === 'help'}
      <Help onback={leaveHelp} />
    {:else if info && view === 'versions'}
      <Versions
        {json}
        versions={info.versions}
        templates={info.templates}
        {version}
        {photo}
        onopen={(id) => {
          version = id
          chooseVersion()
          tab = 'offer'
          view = 'version'
        }}
        onoffer={(id) => {
          version = id
          chooseVersion()
          tab = 'offer'
          view = 'version'
        }}
        onchange={edit}
        ondownload={download}
      />
    {:else if info && (view === 'info' || view === 'version')}
      {#snippet photoChoice()}
        <label class="btn btn-outline">
          {info?.photo ? `Choisir la photo « ${info.photo} »` : 'Choisir une photo'}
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
        {#if info?.photo && !photo}
          <p class="muted">Photo « {info.photo} » non choisie : cliquez sur « Choisir la photo »</p>
        {/if}
      {/snippet}

      <div class="workspace" data-view={mobileView}>
        {#if view === 'info'}
          <Editor {json} {version} versions={info.versions} bind:section {photoChoice} onchange={edit} onversions={() => (view = 'versions')} />
        {:else}
          <VersionEditor
            {json}
            {version}
            versions={info.versions}
            templates={info.templates}
            {photo}
            bind:tab
            bind:everywhere
            onversion={(id) => {
              version = id
              chooseVersion()
            }}
            onchange={edit}
          />
        {/if}
        <section class="pages" aria-labelledby="preview-title">
          <h2 id="preview-title" class="preview-title">Aperçu : {versionName}</h2>
          {#if pages.length > 1}
            <p class="alert alert-warning">
              Le CV fait {pages.length} pages : un recruteur en attend une. Raccourcissez la version ou changez de modèle.
            </p>
          {/if}
          {#if !named}
            <p class="empty-preview">L'aperçu s'affiche dès que votre nom est écrit.</p>
          {/if}
          {#each pages as page, i (i)}
            <img class="sheet" src={svgSource(page)} alt="Aperçu, page {i + 1}" />
          {/each}
        </section>
      </div>
      <div class="mobile-switch" role="group" aria-label="Affichage">
        <button class="btn" aria-pressed={mobileView === 'edit'} onclick={() => (mobileView = 'edit')}>Modifier</button>
        <button class="btn" aria-pressed={mobileView === 'preview'} onclick={() => (mobileView = 'preview')}>Aperçu</button>
      </div>
    {:else}
      <Home
        {direct}
        oncreate={() => guard(() => startNew())}
        onexample={() => guard(() => (forget(), load(core.example(), false, false)))}
        onopenfile={(input) => openFile(input, false)}
        onopendirect={() => guard(openWithDirectAccess)}
        resume={info ? profileName : undefined}
        onresume={() => (view = 'versions')}
      />
    {/if}
</main>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 15;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-height: 3.5rem;
    padding: var(--space-1) var(--space-4);
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-right: var(--space-3);
    color: var(--text);
    font-weight: 700;
    text-decoration: none;
  }
  .help {
    margin-left: auto;
    text-decoration: none;
  }
  .main-nav {
    display: flex;
    gap: var(--space-1);
  }
  .main-nav a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    color: var(--muted);
    font-weight: 500;
    text-decoration: none;
  }
  .main-nav a:hover {
    color: var(--text);
  }
  .main-nav a[aria-current='page'] {
    box-shadow: inset 0 -3px var(--accent);
    color: var(--text);
  }
  .preview-title {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--muted);
  }
  .document {
    display: grid;
    flex: 1 1 12rem;
    justify-items: start;
    min-width: 0;
    padding-left: var(--space-3);
    border-left: 1px solid var(--border);
  }
  header h1 {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .save-state {
    color: var(--muted);
    font-size: 0.75rem;
    white-space: nowrap;
  }
  .save-state[data-state='unsaved'] {
    color: var(--warning-text);
  }
  .save-state[data-state='failed'] {
    color: var(--danger);
  }
  .empty-preview {
    padding: var(--space-8) var(--space-4);
    border: 1px dashed var(--input);
    border-radius: var(--radius);
    color: var(--muted);
    text-align: center;
  }
  main > :global(.alert) {
    margin: var(--space-4) var(--space-6) 0;
  }
  main > :global(.notice) {
    margin-bottom: var(--space-4);
  }
  .drop-overlay {
    position: fixed;
    inset: var(--space-4);
    z-index: 30;
    display: grid;
    place-items: center;
    border: 2px dashed var(--primary);
    border-radius: var(--radius-xl);
    background: var(--info-bg);
    color: var(--info-text);
    font-size: 1.25rem;
    font-weight: 700;
    pointer-events: none;
  }
  header > .btn-primary {
    gap: var(--space-1);
  }
  @media (max-width: 900px) {
    header {
      position: static;
    }
    main > :global(.alert) {
      margin: var(--space-4) var(--space-4) 0;
    }
    header:has(.document) .brand {
      padding-right: 0;
    }
    header:has(.document) .brand span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .document {
      flex: 3 1 8rem;
    }
    .save-state {
      flex-shrink: 1;
      white-space: normal;
    }
    .main-nav {
      flex: 1 1 16rem;
      order: 1;
    }
    header > .btn-primary,
    header > .save {
      order: 2;
    }
    .verb {
      display: none;
    }
  }
</style>
