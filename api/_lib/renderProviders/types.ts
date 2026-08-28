// Abstraction des moteurs de rendu : le handler /api/render compose le prompt
// et valide les entrées ; le provider ne fait que générer l'essayage.

import type { RenderErreurCode } from '../../../src/types/ai.js'

export interface RenderProviderInput {
  /** Photo ORIGINALE du visiteur — le modèle l'ÉDITE, il ne la recrée pas. */
  photoDataUrl: string
  /** Visuels produits, dans l'ordre annoncé par le prompt (références de fidélité). */
  articleDataUrls: string[]
  /** Prompt complet (cadre verrouillé + consignes de réalisme éditables). */
  promptText: string
}

export type RenderProviderResult =
  | { ok: true; imageDataUrl: string }
  /**
   * `code` qualifie l'échec pour l'endpoint, qui le transmet au widget : c'est
   * lui qui décide du message lu par le visiteur et de la présence d'un
   * « Réessayer ». Le provider est le seul à voir l'erreur du fournisseur.
   */
  | { ok: false; error: string; code: RenderErreurCode }

export interface RenderProvider {
  render(input: RenderProviderInput): Promise<RenderProviderResult>
}
