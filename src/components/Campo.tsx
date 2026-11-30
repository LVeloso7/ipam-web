import type { ReactNode } from 'react'

interface Props {
  id: string
  rotulo: string
  obrigatorio?: boolean
  dica?: string
  erro?: string
  children: ReactNode
}

export function Campo({ id, rotulo, obrigatorio = false, dica, erro, children }: Props) {
  return (
    <div className="campo">
      <label htmlFor={id} className="campo__rotulo">
        {rotulo}
        {obrigatorio && <span className="campo__obrigatorio"> (obrigatório)</span>}
      </label>
      {children}
      {erro ? (
        <p id={`${id}-mensagem`} className="campo__erro">{erro}</p>
      ) : (
        dica && <p id={`${id}-mensagem`} className="campo__dica">{dica}</p>
      )}
    </div>
  )
}