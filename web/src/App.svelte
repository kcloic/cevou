<script lang="ts">
  import { onDestroy } from 'svelte'
  import { core, type Photo, type ProfileInfo } from './lib/core'
  import { hasDirectAccess, pickWithDirectAccess, watch } from './lib/files'
  import { loadPhoto, photoFromFile, savePhoto } from './lib/photos'

  const direct = hasDirectAccess()

  let json = $state('')
  let info = $state<ProfileInfo | null>(null)
  let version = $state('')
  let template = $state('')
  let photo = $state<Photo | null>(null)
  let pages = $state<string[]>([])
  let error = $state('')
  let stopWatching = () => {}

  onDestroy(() => stopWatching())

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
    template = kept && next.templates.some((t) => t.id === template) ? template : chosen.template
    version = chosen.id
    if (next.photo !== info?.photo) photo = next.photo ? await loadPhoto(next.photo) : null
    json = text
    info = next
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
    stopWatching()
    if (file) await load(await file.text(), reload)
  }

  async function openWithDirectAccess() {
    const opened = await pickWithDirectAccess()
    stopWatching()
    await load(opened.text)
    if (opened.handle)
      stopWatching = watch(
        opened.handle,
        (text) => load(text, true),
        (message) => (error = message),
      )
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
        <button onclick={openWithDirectAccess}>Ouvrir mon profil</button>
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
      <button onclick={() => (stopWatching(), load(core.example()))}>Essayer avec l'exemple</button>
    </div>
  </header>

  <section
    class="drop"
    aria-label="Déposer un profil ici"
    ondragover={(e) => e.preventDefault()}
    ondrop={(e) => {
      e.preventDefault()
      const file = e.dataTransfer?.files[0]
      stopWatching()
      if (file) file.text().then((text) => load(text))
    }}
  >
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
              <option value={v.id}>{v.id}</option>
            {/each}
          </select>
        </label>
        <label>
          Modèle
          <select bind:value={template} onchange={() => refresh()}>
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
      </div>

      {#if info.photo && !photo}
        <p class="note">Photo « {info.photo} » non choisie : cliquez sur « Choisir la photo »</p>
      {/if}
      {#if pages.length > 1}
        <p class="warning">
          Le CV fait {pages.length} pages : un recruteur en attend une. Raccourcissez la version ou changez de modèle.
        </p>
      {/if}

      <div class="pages">
        {#each pages as page, i (i)}
          <img src={svgSource(page)} alt="Aperçu, page {i + 1}" />
        {/each}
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
    max-width: 60rem;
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
  .pages {
    display: grid;
    gap: 1rem;
    margin-top: 1rem;
  }
  .pages img {
    width: 100%;
    box-shadow: 0 1px 6px rgb(0 0 0 / 0.15);
  }
</style>
