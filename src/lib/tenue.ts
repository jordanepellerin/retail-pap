// Garde-fous de composition de tenue.
//
// Principe : chaque article revendique un ou plusieurs EMPLACEMENTS (`Slot`).
// Deux articles qui revendiquent le même emplacement ne peuvent pas être portés
// ensemble — c'est ce qui interdit deux pantalons ou deux paires de chaussures.
// À l'inverse, deux accessoires d'emplacements différents (cravate, pochette,
// ceinture) SE CUMULENT : rien ici ne limite le nombre d'accessoires retenus.
//
// Deux régimes, et un seul critère pour les départager :
//
// - REMPLACEMENT (le cas courant) — le nouvel article prend la place de celui
//   qui tenait l'emplacement. Le dernier geste du visiteur gagne, l'interface
//   explique ce qui a bougé. Bloquer un clic sans dire pourquoi est la
//   meilleure façon de perdre le visiteur.
// - REFUS (le costume face au dépareillé) — l'ajout n'a pas lieu et le visiteur
//   lit pourquoi. Un costume complet n'est pas « une pièce de plus » : c'est
//   une autre façon de s'habiller, et évincer silencieusement la veste et le
//   pantalon déjà retenus ferait disparaître deux choix d'un seul clic.

import type { Article, Categorie, Slot } from '../types'
import { TENUE_MAX } from '../types'
import { LIBELLES_SLOT } from '../data/catalogue'

export interface ResolutionAjout {
  tenue: Article[]
  /** Articles évincés par l'ajout — la notice affichée s'appuie dessus. */
  retires: Article[]
  /**
   * Motif de refus, quand l'ajout n'a PAS eu lieu (`null` sinon). Un refus
   * laisse la tenue strictement inchangée : c'est au visiteur de retirer
   * lui-même la pièce qui bloque.
   */
  refus: string | null
}

/** Deux articles se disputent-ils au moins un emplacement ? */
function enConflit(a: Article, b: Article): boolean {
  return a.slots.some((s) => b.slots.includes(s))
}

/** Familles dépareillées qu'un costume complet rend caduques, et réciproquement. */
const FAMILLES_DEPAREILLEES: Categorie[] = ['veste', 'pantalon']

/**
 * Motif de refus d'un ajout, ou `null` si l'article peut entrer dans la tenue.
 *
 * Un seul cas bloquant, dans les deux sens : le costume complet et les pièces
 * dépareillées (veste, pantalon) s'excluent. Tout le reste relève du
 * remplacement — y compris un costume qui en remplace un autre.
 */
export function refusAjout(tenue: Article[], article: Article): string | null {
  if (article.categorie === 'costume') {
    const depareillees = tenue.filter((a) => FAMILLES_DEPAREILLEES.includes(a.categorie))
    if (depareillees.length === 0) return null
    const noms = depareillees.map((a) => `« ${a.nom} »`).join(' et ')
    const pluriel = depareillees.length > 1
    return `Vous avez déjà ${noms} dans votre tenue. Un costume complet vient avec sa veste et son pantalon : retirez ${
      pluriel ? 'ces pièces' : 'cette pièce'
    } avant de choisir « ${article.nom} ».`
  }

  if (!FAMILLES_DEPAREILLEES.includes(article.categorie)) return null
  const costume = tenue.find((a) => a.categorie === 'costume')
  if (!costume) return null
  const separee = article.categorie === 'veste' ? 'une veste séparée' : 'un pantalon séparé'
  return `« ${costume.nom} » est déjà sélectionné : ce costume complet comprend sa veste et son pantalon. Retirez-le pour choisir ${separee}.`
}

/**
 * Ajoute un article à la tenue en évinçant ceux qui occupent les mêmes
 * emplacements. Ajouter un article déjà présent le retire (bascule).
 *
 * Le retrait n'est jamais refusé : on peut toujours défaire son propre choix,
 * c'est même la sortie de secours d'un refus.
 */
export function basculerArticle(tenue: Article[], article: Article): ResolutionAjout {
  if (tenue.some((a) => a.id === article.id)) {
    return { tenue: tenue.filter((a) => a.id !== article.id), retires: [], refus: null }
  }
  const refus = refusAjout(tenue, article)
  if (refus) return { tenue, retires: [], refus }

  const retires = tenue.filter((a) => enConflit(a, article))
  const restants = tenue.filter((a) => !retires.includes(a))
  // Plafond de sécurité : une tenue plus longue que ça n'a plus de sens, et le
  // rendu ne saurait pas quoi en faire. Il se dit, lui aussi : un clic sans
  // effet et sans explication passe pour une panne.
  if (restants.length >= TENUE_MAX) {
    return {
      tenue,
      retires: [],
      refus: `Votre tenue compte déjà ${TENUE_MAX} pièces — retirez-en une pour en ajouter une autre.`
    }
  }
  return { tenue: [...restants, article], retires, refus: null }
}

/**
 * L'article apporterait-il une pièce de PLUS à la tenue, ou ne ferait-il que
 * remplacer une pièce de sa propre famille ?
 *
 * C'est ce qui distingue « Accessoires » des autres familles : une cravate
 * retenue n'épuise pas la famille — restent la pochette et la ceinture, qui
 * occupent d'autres emplacements. Une chemise retenue, elle, épuise la sienne.
 * Sert à décider quelles familles rester proposables au visiteur.
 */
export function enrichitLaTenue(tenue: Article[], article: Article): boolean {
  if (tenue.some((a) => a.id === article.id)) return false
  return !tenue.some((a) => a.categorie === article.categorie && enConflit(a, article))
}

/** Retire un article de la tenue. */
export function retirerArticle(tenue: Article[], id: string): Article[] {
  return tenue.filter((a) => a.id !== id)
}

/**
 * Notice expliquant un remplacement, à la première personne du conseiller.
 * Renvoie null s'il n'y a rien à signaler.
 *
 * Ne couvre que les remplacements : le costume face à une veste ou un pantalon
 * ne passe plus par ici, il est refusé (`refusAjout`).
 */
export function noticeRemplacement(ajoute: Article, retires: Article[]): string | null {
  if (retires.length === 0) return null
  const noms = retires.map((a) => `« ${a.nom} »`).join(' et ')
  const pluriel = retires.length > 1
  const remplace = pluriel ? 'ont été remplacés' : 'a été remplacé'
  if (retires.every((a) => a.categorie === ajoute.categorie)) {
    return `${noms} ${remplace} — on ne porte qu'une pièce par emplacement.`
  }
  return `${noms} ${remplace} par « ${ajoute.nom} ».`
}

/** Emplacements couverts par la tenue. */
export function slotsOccupes(tenue: Article[]): Set<Slot> {
  return new Set(tenue.flatMap((a) => a.slots))
}

/**
 * Avertissements doux affichés au récapitulatif : des pièces qui ne « tiennent »
 * qu'accompagnées. Jamais bloquants — libre au visiteur de les ignorer.
 */
export function alertesTenue(tenue: Article[]): string[] {
  const slots = slotsOccupes(tenue)
  const alertes: string[] = []
  if (slots.has('poche') && !slots.has('torse-exterieur')) {
    alertes.push('Une pochette sans veste ni costume ne sera pas visible sur le rendu.')
  }
  if (slots.has('cou') && !slots.has('torse-interieur')) {
    alertes.push('Une cravate se porte sur une chemise — pensez à en ajouter une.')
  }
  if (slots.has('taille') && !slots.has('jambes')) {
    alertes.push('Une ceinture demande un pantalon pour se voir.')
  }
  if (slots.has('torse-exterieur') && !slots.has('jambes')) {
    alertes.push('Il manque un bas à votre tenue — pantalon ou costume complet.')
  }
  return alertes
}

/** Total de la tenue, en euros. */
export function totalTenue(tenue: Article[]): number {
  return tenue.reduce((somme, a) => somme + a.prix, 0)
}

/**
 * Emplacements listés en clair, pour expliquer au visiteur ce que le rendu va
 * remplacer sur sa photo.
 */
export function resumeSlots(tenue: Article[]): string {
  const libelles = [...slotsOccupes(tenue)].map((s) => LIBELLES_SLOT[s])
  if (libelles.length === 0) return ''
  if (libelles.length === 1) return libelles[0]
  return `${libelles.slice(0, -1).join(', ')} et ${libelles[libelles.length - 1]}`
}
