import { type ReactNode, useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

interface Props {
  aberto: boolean
  titulo: string
  aoFechar: () => void
  children: ReactNode
  // "centro": formulários e confirmações. "lateral": detalhes que pedem espaço (ficha do IP).
  variante?: 'centro' | 'lateral'
}

export function Dialogo({ aberto, titulo, aoFechar, children, variante = 'centro' }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return

    if (aberto && !dialogo.open) {
      dialogo.showModal()
      // Leva o foco direto ao primeiro campo, e não ao botão de fechar.
      dialogo.querySelector<HTMLElement>('input, select, textarea')?.focus()
    }
    if (!aberto && dialogo.open) {
      dialogo.close()
    }
  }, [aberto])

  return (
    <dialog
      ref={ref}
      className={variante === 'lateral' ? 'dialogo dialogo--lateral' : 'dialogo'}
      aria-labelledby={idTitulo}
      onClose={aoFechar}
    >
      <div className="dialogo__cabecalho">
        <h2 id={idTitulo} className="dialogo__titulo">{titulo}</h2>
        <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}