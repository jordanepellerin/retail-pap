// Ce que le visiteur lit quand l'essayage n'aboutit pas.
//
// Le repli lui-même ne change pas : la planche « flat lay » de sa tenue
// s'affiche, personne ne repart sur une page d'erreur. Ce qui change, c'est la
// phrase et le droit de réessayer — un « Réessayer » offert contre un crédit
// épuisé relance la cascade entière de modèles pour réafficher, une minute plus
// tard, exactement le même écran.
//
// Les deux parcours d'essayage (widget et modale de la fiche produit) partagent
// ce texte : ils ont le même repli, ils doivent avoir la même explication.

import { estReessayable, type RenderErreurCode } from '../types/ai'

export interface AvisEchecEssayage {
  /** Phrase adressée au visiteur, sans jargon ni détail d'infrastructure. */
  texte: string
  /** Proposer « Réessayer » ? Faux quand la cause ne peut pas avoir changé. */
  reessayable: boolean
}

/**
 * @param code Cause remontée par /api/render.
 * @param planche Nom du repli tel qu'il s'appelle dans ce parcours — le widget
 *   compose « votre tenue », la modale de la fiche « votre look ».
 */
export function avisEchecEssayage(
  code: RenderErreurCode,
  planche: 'tenue' | 'look'
): AvisEchecEssayage {
  const repli = `voici la planche de votre ${planche}.`
  const texte =
    code === 'quota' || code === 'config'
      ? // Rien à tenter de son côté : la panne est chez nous, et elle dure.
        `Essayage momentanément indisponible — ${repli}`
      : code === 'modele'
        ? // Une autre photo, mieux cadrée ou mieux éclairée, peut aboutir.
          `L'essayage n'a pas abouti sur cette photo — ${repli}`
        : `Essayage indisponible — ${repli}`
  return { texte, reessayable: estReessayable(code) }
}
