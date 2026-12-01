import { useState } from 'react'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  titulo: string
  mensagem: string
  rotuloConfirmar: string
  aoConfirmar: () => Promise<void>
  aoFechar: () => void
}

export function DialogoConfirmacao({ aberto, titulo, mensagem, rotuloConfirmar, aoConfirmar, aoFechar }: Props) {
  const [enviando, setEnviando] = useState(false)

  async function confirmar() {
    setEnviando(true)
    try {
      await aoConfirmar()
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialogo aberto={aberto} titulo={titulo} aoFechar={aoFechar}>
      <div className="formulario">
        <p className="confirmacao__mensagem">{mensagem}</p>
        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao--perigo" onClick={confirmar} disabled={enviando}>
            {rotuloConfirmar}
          </button>
        </div>
      </div>
    </Dialogo>
  )
}