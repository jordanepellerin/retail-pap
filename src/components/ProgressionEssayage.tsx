import { useEffect, useState } from 'react'

/**
 * Attente d'un essayage, avec un pourcentage.
 *
 * `/api/render` répond une image, jamais un avancement : il n'y a AUCUNE mesure
 * réelle à afficher. Ce pourcentage est donc une estimation assumée — une
 * courbe d'attente, pas une mesure. Elle en respecte les règles :
 *
 * - elle ne recule jamais et ne s'arrête jamais, sinon l'attente passe pour une
 *   panne ;
 * - elle monte vite au début, puis ralentit — c'est ce qui donne le sentiment
 *   que « ça avance » sans promettre une fin datée ;
 * - elle PLAFONNE à 99 % : le 100 % appartient à l'image, qui remplace ce bloc
 *   quand elle arrive. Un compteur qui atteint 100 % et attend encore ment.
 *
 * Le composant démarre son compte à son montage et s'arrête à son démontage :
 * il ne doit donc être rendu que pendant l'attente.
 */

/**
 * Constante de temps de la courbe. Un essayage dure une vingtaine de secondes
 * (plafond de la fonction serverless : 60 s), soit ~66 % à 10 s, ~89 % à 20 s,
 * ~95 % à 30 s.
 */
const TAU_MS = 9000
/** Plafond de l'estimation — le 100 % est réservé au résultat. */
const PLAFOND = 99
/** Cadence d'affichage : assez fine pour que le nombre vive, assez lâche pour ne rien coûter. */
const PAS_MS = 200

const TAILLE = 64
const RAYON = 28
const CIRCONFERENCE = 2 * Math.PI * RAYON

interface ProgressionEssayageProps {
  /** Texte sous l'anneau. */
  libelle?: string
  /** Classe du libellé — les deux appelants n'ont pas tout à fait le même gris. */
  classeLibelle?: string
}

export default function ProgressionEssayage({
  libelle = 'Essayage en cours…',
  classeLibelle = 'text-gris-texte'
}: ProgressionEssayageProps) {
  const [pourcentage, setPourcentage] = useState(0)

  useEffect(() => {
    const depart = Date.now()
    const tick = () => {
      const ecoule = Date.now() - depart
      setPourcentage(Math.min(PLAFOND, Math.round(PLAFOND * (1 - Math.exp(-ecoule / TAU_MS)))))
    }
    const id = setInterval(tick, PAS_MS)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex flex-col items-center">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pourcentage}
        aria-label={libelle}
        className="relative"
        style={{ width: TAILLE, height: TAILLE }}
      >
        {/* -90° : l'anneau se remplit depuis midi, dans le sens des aiguilles. */}
        <svg
          width={TAILLE}
          height={TAILLE}
          viewBox={`0 0 ${TAILLE} ${TAILLE}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={TAILLE / 2}
            cy={TAILLE / 2}
            r={RAYON}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="text-noir-encre/12"
          />
          <circle
            cx={TAILLE / 2}
            cy={TAILLE / 2}
            r={RAYON}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={CIRCONFERENCE}
            strokeDashoffset={CIRCONFERENCE * (1 - pourcentage / 100)}
            // La transition couvre le pas d'affichage : l'anneau glisse au lieu
            // d'avancer par à-coups.
            style={{ transition: `stroke-dashoffset ${PAS_MS}ms linear` }}
            className="text-sable"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-sans text-[13px] font-medium tabular-nums text-noir-encre">
          {pourcentage}&nbsp;%
        </span>
      </div>

      <p
        className={`mt-4 font-sans text-[11px] font-light uppercase tracking-[0.16em] ${classeLibelle}`}
      >
        {libelle}
      </p>
    </div>
  )
}
