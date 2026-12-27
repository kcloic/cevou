<script lang="ts">
  import { CV_FILES } from '../lib/files'
  import { core } from '../lib/core'
  import { renderInTurn, svgSource } from '../lib/preview'
  import Highlighted, { type Segment } from '../components/Highlighted.svelte'

  let {
    direct,
    oncreate,
    onexample,
    onopenfile,
    onopendirect,
    resume,
    onresume,
  }: {
    direct: boolean
    oncreate: () => void
    onexample: () => void
    onopenfile: (input: HTMLInputElement) => void
    onopendirect: () => void
    resume?: string
    onresume: () => void
  } = $props()

  const STEPS = [
    {
      title: 'Mes informations, une seule fois',
      text: 'Votre parcours, écrit une fois pour toutes.',
    },
    {
      title: 'Mes versions : une par candidature',
      text: 'Choisissez ce que chaque offre doit voir.',
    },
    {
      title: "L'offre, puis le PDF",
      text: 'Collez l’annonce, voyez ce qui manque, téléchargez.',
    },
  ]

  const EXCERPT = 'Stage développeur : Java, Docker et Kubernetes.'

  const showcase = $derived.by<{ sheet: string; excerpt: Segment[] } | null>(() => {
    try {
      const example = core.example()
      const { id } = core.profile(example).versions[0]
      return {
        sheet: svgSource(core.preview(example, id, 'doux', null)[0]),
        excerpt: JSON.parse(core.offerMarks(example, id, EXCERPT)),
      }
    } catch {
      return null
    }
  })

  let models = $state<{ name: string; src: string }[]>([])
  let ready = $state(false)

  $effect(() => {
    if (!showcase) return
    const example = core.example()
    const { versions, templates } = core.profile(example)
    return renderInTurn(
      templates.map((t) => t.id),
      (template) => core.preview(example, versions[0].id, template, null)[0],
      (id, src) => {
        if (src) models.push({ name: templates.find((t) => t.id === id)!.name, src })
        if (id === templates.at(-1)!.id) ready = true
      },
    )
  })

  let strip = $state<HTMLElement>()
  let touched = $state(false)

  $effect(() => {
    if (!strip || !ready || touched || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const el = strip
    const from = el.scrollLeft
    let frame = 0
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        const start = performance.now()
        frame = requestAnimationFrame(function step(now) {
          const part = Math.min(Math.max(now - start, 0) / 4500, 1)
          el.scrollLeft = from + 600 * part * part * (3 - 2 * part)
          if (part < 1) frame = requestAnimationFrame(step)
        })
      },
      { threshold: 0.5 },
    )
    seen.observe(el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
    }
  })
</script>

<div class="home">
  <section class="intro" aria-labelledby="home-title">
    <h1 id="home-title">Un CV clair, adapté à <mark>chaque candidature</mark></h1>
    <p class="lead">Vos informations une seule fois, une version par offre.</p>
    <div class="entries">
      {#if resume !== undefined}
        <button class="btn btn-secondary btn-lg" onclick={onresume}>
          {resume ? `Reprendre « ${resume} »` : 'Reprendre mon CV'}
        </button>
      {/if}
      <button class="btn btn-primary btn-lg" onclick={oncreate}>Créer mon CV</button>
      <button class="btn btn-link" onclick={onexample}>Voir un exemple</button>
    </div>
    <ul class="facts" aria-label="En bref">
      <li>Gratuit</li>
      <li>Sans compte</li>
      <li>Rien n'est envoyé sur Internet</li>
    </ul>
    <p class="file">
      Déjà un CV ?
      {#if direct}
        <button class="btn-link" aria-label="Ouvrir mon CV" onclick={onopendirect}>Importez-le</button>
      {:else}
        <label class="btn-link file-link"
          >Importez-le<input
            type="file"
            accept={CV_FILES}
            aria-label="Ouvrir mon CV"
            onchange={(e) => onopenfile(e.currentTarget)}
          /></label
        >
      {/if}
    </p>
  </section>

  {#if showcase}
    <div class="hero">
      <img class="sheet" src={showcase.sheet} alt="Exemple de CV" />
      <figure class="excerpt" aria-label="Extrait d'une offre, surligné">
        <figcaption>Extrait d'une offre</figcaption>
        <p><Highlighted segments={showcase.excerpt} /></p>
      </figure>
    </div>
  {/if}

  {#if models.length}
    <section class="models" aria-labelledby="models-title">
      <h2 id="models-title">Changez de modèle en un clic</h2>
      <ul
        class="strip"
        aria-labelledby="models-title"
        bind:this={strip}
        onpointerenter={() => (touched = true)}
        onfocusin={() => (touched = true)}
      >
        {#each models as m (m.name)}
          <li><img class="sheet" src={m.src} alt="Modèle {m.name}" /><span aria-hidden="true">{m.name}</span></li>
        {/each}
      </ul>
    </section>
  {/if}

  <ol class="how" aria-label="Comment ça se passe">
    {#each STEPS as step, i (step.title)}
      <li>
        <div class="step-title">
          <span class="step-number" aria-hidden="true">{i + 1}</span>
          <h3>{step.title}</h3>
        </div>
        <p>{step.text}</p>
      </li>
    {/each}
  </ol>
</div>

<style>
  .home {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(18rem, 26rem);
    column-gap: 4rem;
    row-gap: 4rem;
    align-items: center;
    max-width: 72rem;
    margin: 0 auto;
    padding: 3rem var(--space-6);
  }
  .intro {
    display: grid;
    gap: var(--space-6);
    justify-items: start;
  }
  .intro h1 {
    max-width: 18ch;
    font-size: 2.5rem;
    line-height: 1.25;
    letter-spacing: -0.035em;
  }
  .intro mark {
    padding: 0;
    border-radius: 0;
    background: linear-gradient(var(--tint), var(--tint)) 0 95% / 100% 0.14em no-repeat;
  }
  .lead {
    max-width: 34rem;
    font-size: 1.125rem;
    color: var(--muted);
  }
  .entries {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-6);
  }
  .file {
    color: var(--muted);
  }
  .file-link {
    display: inline;
    cursor: pointer;
  }
  .file-link input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .file-link:focus-within {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    color: var(--muted);
    list-style: none;
  }
  .facts li:not(:last-child)::after {
    content: '·';
    margin-left: var(--space-1);
  }
  .models {
    grid-column: 1 / -1;
    min-width: 0;
    padding: var(--space-8) 0;
    border-radius: var(--radius-xl);
    background: var(--subtle);
  }
  .models h2 {
    padding: 0 var(--space-6);
  }
  .strip {
    display: flex;
    gap: var(--space-6);
    overflow-x: auto;
    margin: 0;
    padding: 3.5rem var(--space-6) var(--space-4);
    list-style: none;
    scrollbar-width: thin;
    scrollbar-color: var(--muted) transparent;
  }
  .strip li {
    display: grid;
    flex: 0 0 11rem;
    gap: var(--space-3);
  }
  .strip .sheet {
    transform-origin: bottom;
    transition: transform 0.15s;
  }
  .strip li:hover .sheet {
    position: relative;
    z-index: 1;
    transform: scale(1.2);
  }
  @media (prefers-reduced-motion: reduce) {
    .strip .sheet {
      transition: none;
    }
  }
  .how {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-8);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .how li {
    display: grid;
    gap: var(--space-2);
    align-content: start;
  }
  .how p {
    color: var(--muted);
  }
  .hero {
    position: relative;
    padding: var(--space-8);
    border-radius: var(--radius-xl);
    background: var(--tint);
  }
  .hero .excerpt {
    position: absolute;
    bottom: var(--space-6);
    left: calc(-1 * var(--space-8));
    width: 18rem;
    margin: 0;
  }
  .step-title {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  .step-number {
    flex: none;
    display: inline-grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 999px;
    background: var(--primary);
    color: var(--on-primary);
    font-size: 0.75rem;
    font-weight: 700;
  }
  .excerpt {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow:
      0 0 0 1px var(--hairline),
      var(--shadow-lg);
  }
  .excerpt figcaption {
    margin-bottom: var(--space-1);
    color: var(--muted);
    font-size: 0.75rem;
  }
  .excerpt p {
    font-size: 0.9375rem;
    line-height: 1.7;
  }
  @media (max-width: 900px) {
    .home {
      grid-template-columns: minmax(0, 1fr);
      row-gap: var(--space-8);
      padding: var(--space-6) var(--space-4);
    }
    .intro h1 {
      font-size: 1.875rem;
    }
    .hero {
      display: grid;
      grid-template-columns: minmax(0, 22rem);
      justify-content: center;
      height: 16rem;
      overflow: hidden;
      padding: var(--space-4) var(--space-4) 0;
    }
    .hero .excerpt {
      right: var(--space-8);
      bottom: var(--space-4);
      left: var(--space-8);
      width: auto;
      max-width: 18rem;
      margin: 0 auto;
    }
    .how {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
