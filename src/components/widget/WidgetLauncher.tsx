import { CloseIcon, ConseillerIcon } from '../icons'

interface WidgetLauncherProps {
  open: boolean
  onToggle: () => void
}

/**
 * Pastille flottante du conseiller : pictogramme seul, dans le registre d'un
 * lanceur de conversation. Volontairement discrète pour ne pas concurrencer la
 * page produit — l'intitulé complet reste porté par l'aria-label et l'infobulle.
 */
export default function WidgetLauncher({ open, onToggle }: WidgetLauncherProps) {
  const label = open
    ? 'Fermer le conseiller André Laurent'
    : 'Trouver ma tenue avec le conseiller André Laurent'

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={label}
      title={label}
      className={[
        'fixed bottom-5 right-5 z-50 h-12 w-12 items-center justify-center rounded-full',
        'border border-noir-encre bg-noir-encre text-white shadow-[0_6px_20px_rgba(0,0,0,0.22)]',
        'transition-all duration-200 hover:bg-black hover:shadow-[0_8px_26px_rgba(0,0,0,0.3)]',
        'sm:bottom-6 sm:right-6 sm:h-14 sm:w-14',
        // Ouvert : la croix reste accessible sur desktop, le panneau mobile
        // occupant tout l'écran avec sa propre fermeture.
        open ? 'hidden sm:flex' : 'flex'
      ].join(' ')}
    >
      {open ? (
        <CloseIcon className="h-5 w-5 sm:h-6 sm:w-6" />
      ) : (
        <ConseillerIcon className="h-6 w-6 text-sable sm:h-7 sm:w-7" />
      )}
    </button>
  )
}
