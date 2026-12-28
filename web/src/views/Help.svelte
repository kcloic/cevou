<script lang="ts">
  let { onback }: { onback: () => void } = $props()
</script>

<section class="help" aria-labelledby="help-title">
  <button class="btn btn-ghost" onclick={onback}>Retour</button>
  <h1 id="help-title">Comment ça marche ?</h1>

  <h3>Vos informations</h3>
  <p>
    Vos informations réunissent tout ce que vous voulez pouvoir montrer : identité, expériences, formations, projets,
    compétences, langues… Vous les remplissez une seule fois, rubrique par rubrique, dans « Mes informations ».
    Votre CV est gardé dans un fichier sur votre ordinateur, que vous rouvrez la fois suivante avec « Ouvrir mon CV ».
  </p>

  <p>
    Vous avez déjà un CV en PDF ? « Importez-le » depuis l'accueil : Cévou remplit ce qu'il reconnaît et vous montre le
    reste. Relisez chaque rubrique, car des erreurs sont possibles. Le PDF n'est envoyé nulle part.
  </p>

  <h3>Les versions</h3>
  <p>
    Une version, c'est votre CV préparé pour une candidature. Elle choisit quelles expériences et quels projets
    montrer, dans quel ordre, avec quel résumé et quelle mise en page. Une version peut reprendre une autre version et
    n'en changer que quelques points : vous ne refaites jamais tout. Retrouvez toutes vos versions dans « Mes versions » :
    ouvrez-en une pour l'adapter, avec ses onglets « Offre », « Contenu » et « Mise en page ».
  </p>

  <h3>Le score face à une offre</h3>
  <p>
    Beaucoup d'entreprises utilisent un logiciel qui trie les candidatures en cherchant dans le CV les compétences
    demandées par l'offre. Dans l'onglet « Offre » d'une version, collez le texte de l'annonce : vous voyez quelles compétences votre CV montre
    et lesquelles il oublie. Ajoutez seulement celles que vous avez vraiment, avec « Je l'ai ». Le bouton « Créer une version pour cette
    offre » prépare une version qui met en avant vos projets les plus proches.
  </p>

  <h3>Enregistrer votre travail</h3>
  <p>
    Quand votre CV n'est pas encore enregistré, le bouton « Enregistrer mon CV » s'affiche en haut de la page. Avec
    Chrome ou Edge, un seul clic suffit : vos modifications sont ensuite écrites toutes seules dans votre fichier CV,
    une seconde après votre dernière saisie. Avec les autres navigateurs, le bouton télécharge ce fichier : cliquez avant
    de fermer la page, et gardez le dernier fichier. L'état affiché en haut de la page vous dit s'il reste quelque chose à
    enregistrer.
  </p>

  <h3>Votre fichier CV</h3>
  <p>
    Vos informations sont gardées dans un fichier texte au format JSON, par exemple « mon-cv.json ». Il suit le
    standard <a href="https://jsonresume.org/schema" target="_blank" rel="noopener noreferrer">JSON Resume</a> : vous
    pouvez donc ouvrir ici un CV au format JSON Resume venu d'un autre outil, et Cévou y ajoute ses réglages
    (versions, mise en page) sans rien retirer. Gardez ce fichier : le PDF sert à postuler, mais le PDF ne peut pas
    être rouvert pour modifier votre CV.
  </p>

  <h3>La photo</h3>
  <p>
    Certains modèles affichent une photo. Choisissez-la dans la rubrique « Identité ». Elle reste sur votre
    ordinateur et n'est jamais mise dans votre fichier CV.
  </p>

  <h3>Vos données</h3>
  <p>
    Tout se passe dans votre navigateur : rien n'est envoyé sur Internet, et il n'y a pas de compte à créer. Votre
    fichier CV vous appartient : vous pouvez le copier, le garder ou le supprimer quand vous voulez.
  </p>

  <h3>Code et sources</h3>
  <p>
    Cévou est un logiciel libre, sous licence MIT :
    <a href="https://github.com/kcloic/cevou" target="_blank" rel="noopener noreferrer">voir le code</a>. Il utilise
    d'autres logiciels libres et des polices, chacun sous <a href="licences.txt" target="_blank">sa licence</a>. Les métiers et mots-clés viennent de
    <a href="https://www.data.gouv.fr/datasets/mots-cles-de-cv-par-metier" target="_blank" rel="noopener noreferrer"
      >JobAlign</a
    >, d'après le ROME 4.0 de France Travail (Licence Ouverte 2.0, mise à jour du 24 septembre 2026), et d'ESCO v1.2.1,
    dont nous n'avons repris qu'une partie, modifiée.
    <span lang="en">This service uses the ESCO classification of the European Commission.</span>
  </p>
</section>

<style>
  .help {
    display: grid;
    gap: var(--space-3);
    max-width: 42rem;
    margin: 0 auto;
    padding: var(--space-8) var(--space-6);
  }
  .help > button {
    justify-self: start;
    margin-left: -0.625rem;
  }
  h1 {
    font-size: 1.875rem;
    letter-spacing: -0.025em;
    margin-bottom: var(--space-2);
  }
  h3 {
    margin-top: var(--space-4);
    font-size: 1rem;
  }
  p {
    font-size: 0.9375rem;
    line-height: 1.7;
  }
  @media (max-width: 900px) {
    .help {
      padding: var(--space-6) var(--space-4);
    }
  }
</style>
