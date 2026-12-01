import type { ReactNode } from 'react'

interface Props {
  id: string
  rotulo: string
  obrigatorio?: boolean
  dica?: string
  aviso?: string | null
  erro?: string
  children: ReactNode
}

// Abaixo do campo aparece, em ordem de prioridade: o erro, o aviso ou a dica.
export function Campo({ id, rotulo, obrigatorio = false, dica, aviso, erro, children }: Props) {
  let mensagem: ReactNode = null
  if (erro) {
    mensagem = <p id={`${id}-mensagem`} className="campo__erro">{erro}</p>
  } else if (aviso) {
    mensagem = <p id={`${id}-mensagem`} className="campo__aviso">{aviso}</p>
  } else if (dica) {
    mensagem = <p id={`${id}-mensagem`} className="campo__dica">{dica}</p>
  }

  return (
    <div className="campo">
      <label htmlFor={id} className="campo__rotulo">
        {rotulo}
        {obrigatorio && <span className="campo__obrigatorio"> (obrigatório)</span>}
      </label>
      {children}
      {mensagem}
    </div>
  )
}