<script lang="ts">
  import { core } from '../lib/core'
  import { svgSource } from '../lib/preview'
  import Highlighted, { type Segment } from '../components/Highlighted.svelte'

  let {
    direct,
    oncreate,
    onexample,
    onopenfile,
    onopendirect,
    onhelp,
    resume,
    onresume,
  }: {
    direct: boolean
    oncreate: () => void
    onexample: () => void
    onopenfile: (input: HTMLInputElement) => void
    onopendirect: () => void
    onhelp: () => void
    resume?: string
    onresume: () => void
  } = $props()

  const STEPS = [
    {
      title: 'Mes informations, une seule fois',
      text: 'Identité, expériences, formations, projets, compétences : vous les saisissez une fois pour toutes.',
    },
    {
      title: 'Mes versions : une par candidature',
      text: 'Pour chaque offre, une version choisit ce qu’il faut montrer, dans quel ordre et avec quelle mise en page.',
    },
    {
      title: "L'offre, puis le PDF",
      text: 'Ouvrez une version : dans « Offre », collez l’annonce et voyez ce que votre CV montre ou oublie ; ajustez « Contenu » et « Mise en page », puis téléchargez le PDF.',
    },
  ]

  const EXCERPT = 'Stage développeur : Java, Docker et Kubernetes.'

  type Found = { label: string }
  type Showcase = {
    hero: string
    thumbnail: string
    excerpt: Segment[]
    score: { percentage: number; present: Found[]; missing: Found[] }
    templates: { name: string; src: string }[]
  }

  const showcase = $derived.by<Showcase | null>(
    () => {
      try {
        const example = core.example()
        const info = core.profile(example)
        const first = info.versions[0]
        const page = (template: string) => svgSource(core.preview(example, first.id, template, null)[0])
        return {
          hero: page('doux'),
          thumbnail: page(first.template),
          excerpt: JSON.parse(core.offerMarks(example, first.id, EXCERPT)),
          score: JSON.parse(core.coverageOf(example, first.id, EXCERPT)),
          templates: info.templates.slice(0, 6).map((t) => ({ name: t.name, src: page(t.id) })),
        }
      } catch {
        return null
      }
    },
  )

  const labels = (list: Found[]) => list.map((f) => f.label).join(', ')
</script>

<div class="home">
  <section class="intro" aria-labelledby="home-title">
    <h1 id="home-title">Un CV clair, adapté à <mark>chaque candidature</mark></h1>
    <p class="lead">Remplissez vos informations une fois, puis préparez une version de votre CV pour chaque offre.</p>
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
      Déjà un fichier CV (.json) ?
      {#if direct}
        <button class="btn-link" aria-label="Ouvrir mon CV" onclick={onopendirect}>Ouvrez-le</button>
      {:else}
        <label class="btn-link file-link"
          >Ouvrez-le<input
            type="file"
            accept=".json,application/json"
            aria-label="Ouvrir mon CV"
            onchange={(e) => onopenfile(e.currentTarget)}
          /></label
        >
      {/if}
      ou déposez-le sur la page.
    </p>
    <p class="hint">Votre CV est gardé dans un fichier sur votre ordinateur : gardez-le pour le rouvrir la prochaine fois.</p>
    <a
      href="#/aide"
      onclick={(e) => {
        e.preventDefault()
        onhelp()
      }}>Comment ça marche ?</a
    >
  </section>

  {#if showcase}
    <div class="hero">
      <img class="sheet" src={showcase.hero} alt="Exemple de CV" />
      <figure class="excerpt" aria-label="Extrait d'une offre, surligné">
        <figcaption>Extrait d'une offre</figcaption>
        <p><Highlighted segments={showcase.excerpt} /></p>
      </figure>
    </div>
  {/if}

  <ol class="how" aria-label="Comment ça se passe">
    {#each STEPS as step, i (step.title)}
      <li>
        <div class="step-image">
          {#if showcase && i === 0}
            <img class="sheet" src={showcase.thumbnail} alt="Vos informations en haut du CV d’exemple" />
          {:else if showcase && i === 1}
            <div class="gallery">
              {#each showcase.templates as t (t.name)}
                <img class="sheet" src={t.src} alt="Modèle {t.name}" />
              {/each}
            </div>
          {:else if showcase}
            <figure class="excerpt" aria-label="Exemple de score">
              <p class="percentage">{showcase.score.percentage} % des compétences de l'offre</p>
              <p><mark>Dans votre CV</mark> : {labels(showcase.score.present)}</p>
              <p><mark data-mark="missing">Absent de votre CV</mark> : {labels(showcase.score.missing)}</p>
            </figure>
          {/if}
        </div>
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
    gap: var(--space-4);
    justify-items: start;
  }
  .intro h1 {
    max-width: 18ch;
    font-size: 2.5rem;
    line-height: 1.25;
    letter-spacing: -0.035em;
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
    gap: var(--space-4);
    margin-top: var(--space-2);
  }
  .file {
    margin-top: var(--space-2);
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
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .facts li {
    padding: 0.125rem var(--space-2);
    border: 1px solid var(--border);
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 500;
  }
  .hint {
    max-width: 34rem;
    color: var(--muted);
  }
  .how {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-8);
    margin: 0;
    padding: var(--space-8) 0 0;
    border-top: 1px solid var(--border);
    list-style: none;
  }
  .how li {
    display: grid;
    grid-template-rows: 13rem auto auto;
    gap: var(--space-2);
    align-content: start;
  }
  .how p {
    color: var(--muted);
  }
  .hero {
    position: relative;
  }
  .hero .excerpt {
    position: absolute;
    bottom: var(--space-8);
    left: calc(-1 * var(--space-8));
    width: 18rem;
    margin: 0;
  }
  .step-image {
    display: grid;
    grid-template-columns: minmax(0, 22rem);
    justify-content: center;
    align-items: start;
    margin-bottom: var(--space-2);
    overflow: hidden;
    padding: var(--space-4) var(--space-4) 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--subtle);
  }
  .gallery {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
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
  }
  .excerpt {
    align-self: center;
    margin: 0 0 var(--space-4);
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
  .excerpt .percentage {
    color: var(--text);
    font-weight: 700;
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
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--subtle);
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
