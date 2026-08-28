// Client des endpoints IA — timeouts stricts, caches par hash (1 analyse par
// demande, 1 rendu par photo×tenue, idempotent y compris en StrictMode),
// et échec silencieux : null → le widget dégrade vers le comportement code.

import type {
  AnalyseResult,
  AnalyzeRequest,
  AnalyzeResponse,
  BriefRequest,
  BriefResponse,
  BriefResult,
  RenderErreurCode,
  RenderRequest,
  RenderResponse
} from '../types/ai'
import { asRenderErreurCode, sanitizeAnalyse, sanitizeBrief } from '../types/ai'
import { sha256 } from './image'

// L'analyse et le brief sont deux appels texte courts ; le rendu image est le
// seul long, sous la limite de 60 s des fonctions Vercel.
const ANALYSE_TIMEOUT_MS = 25_000
const BRIEF_TIMEOUT_MS = 25_000
const RENDU_TIMEOUT_MS = 55_000

const cacheAnalyse = new Map<string, AnalyseResult>()
const cacheBrief = new Map<string, BriefResult>()
const cacheRendu = new Map<string, string>()
// Requêtes en vol : un second appel identique attend la première réponse.
const enVol = new Map<string, Promise<unknown>>()

/**
 * Les endpoints répondent TOUJOURS en JSON, y compris en erreur : le corps d'un
 * 4xx/5xx porte la raison de l'échec, on ne le jette donc pas sur le seul
 * `res.ok` — c'est ce qui privait le widget de toute explication. null reste
 * réservé à ce qui n'a produit aucune réponse lisible.
 */
async function postJson<T>(url: string, body: unknown, timeoutMs: number): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    })
    return (await res.json()) as T
  } catch {
    return null // réseau coupé, timeout, JSON invalide → dégradation gracieuse
  }
}

/** Déduplique les appels identiques en vol (StrictMode monte deux fois). */
async function unique<T>(cle: string, executer: () => Promise<T | null>): Promise<T | null> {
  const enCours = enVol.get(cle) as Promise<T | null> | undefined
  if (enCours) return enCours
  const promesse = executer()
  enVol.set(cle, promesse)
  try {
    return await promesse
  } finally {
    enVol.delete(cle)
  }
}

/**
 * Extraction d'intention depuis la demande libre. Renvoie null en cas d'échec
 * (le classement continue alors sur la seule intention détectée en code).
 */
export async function analyser(req: AnalyzeRequest): Promise<AnalyseResult | null> {
  const cle = `analyse:${await sha256(req.demande)}`
  const connue = cacheAnalyse.get(cle)
  if (connue) return connue

  return unique(cle, async () => {
    const json = await postJson<AnalyzeResponse>('/api/analyze', req, ANALYSE_TIMEOUT_MS)
    if (!json || !json.ok) return null
    // Re-validation côté client : ne jamais faire confiance au réseau.
    const propre = sanitizeAnalyse(json.result)
    if (propre) cacheAnalyse.set(cle, propre)
    return propre
  })
}

/**
 * Reformulation du besoin. Renvoie null en cas d'échec (l'écran retombe alors
 * sur la reformulation 100 % code, `lib/brief.ts`).
 */
export async function reformuler(req: BriefRequest): Promise<BriefResult | null> {
  const cle = `brief:${await sha256(JSON.stringify([req.demande, req.criteres, req.categories]))}`
  const connue = cacheBrief.get(cle)
  if (connue) return connue

  return unique(cle, async () => {
    const json = await postJson<BriefResponse>('/api/brief', req, BRIEF_TIMEOUT_MS)
    if (!json || !json.ok) return null
    const propre = sanitizeBrief(json.result)
    if (propre) cacheBrief.set(cle, propre)
    return propre
  })
}

/** Issue d'un essayage : l'image, ou la raison de son absence. */
export type ResultatRendu = { ok: true; image: string } | { ok: false; code: RenderErreurCode }

/**
 * Essayage virtuel : la photo du visiteur + les pièces de sa tenue.
 * Renvoie la dataURL de l'image générée, ou le code de l'échec (la planche de
 * la tenue prend alors le relais, et le code décide de ce que le visiteur lit).
 * Un seul rendu par photo × composition de tenue.
 */
export async function rendre(req: RenderRequest): Promise<ResultatRendu> {
  const cle = `rendu:${await sha256(
    JSON.stringify([req.photo, req.articles.map((a) => [a.slots, a.description]), req.notes])
  )}`
  const connue = cacheRendu.get(cle)
  if (connue) return { ok: true, image: connue }

  const issue = await unique(cle, async (): Promise<ResultatRendu> => {
    const json = await postJson<RenderResponse>('/api/render', req, RENDU_TIMEOUT_MS)
    // Pas de réponse lisible : coupure, expiration du délai, 500 en HTML.
    if (!json) return { ok: false, code: 'reseau' }
    if (!json.ok) return { ok: false, code: asRenderErreurCode(json.code) }
    // Une réponse ok: true sans image exploitable est un échec de modèle.
    if (typeof json.image !== 'string' || !json.image.startsWith('data:image/')) {
      return { ok: false, code: 'modele' }
    }
    cacheRendu.set(cle, json.image)
    return { ok: true, image: json.image }
  })
  // `unique` type son retour nullable ; ici l'exécuteur ne rend jamais null.
  return issue ?? { ok: false, code: 'reseau' }
}
