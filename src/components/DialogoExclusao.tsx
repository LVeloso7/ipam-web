import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { mensagemDeErro } from '../api/cliente'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  titulo: string
  textoConfirmacao: string
  carregando: boolean
  consequencias: ReactNode
  bloqueio: string | null
  excluir: (motivo: string | null) => Promise<void>
  aoFechar: () => void
}

// Montado só enquanto aberto: cada abertura começa com os campos vazios.
export function DialogoExclusao({
  titulo, textoConfirmacao, carregando, consequencias, bloqueio, excluir, aoFechar,
}: Props) {
  const id = useId()
  const [digitado, setDigitado] = useState('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const confirmado = digitado.trim() === textoConfirmacao

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!confirmado || enviando) return
    setEnviando(true)
    setErro(null)
    try {
      await excluir(motivo.trim() || null)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setEnviando(false)
    }
  }

  return (
    <Dialogo aberto titulo={titulo} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erro && <p className="alerta" role="alert">{erro}</p>}

        {carregando ? (
          <p className="vazio">Verificando o que será afetado...</p>
        ) : (
          <>
            <div className="exclusao__consequencias">{consequencias}</div>

            {bloqueio ? (
              <p className="alerta" role="alert">{bloqueio}</p>
            ) : (
              <>
                <Campo
                  id={`${id}-motivo`}
                  rotulo="Motivo"
                  dica="Opcional. Fica registrado no histórico de exclusões."
                >
                  <textarea
                    id={`${id}-motivo`}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    maxLength={500}
                    aria-describedby={`${id}-motivo-mensagem`}
                  />
                </Campo>
                <Campo id={`${id}-confirmacao`} rotulo={`Digite ${textoConfirmacao} para confirmar`} obrigatorio>
                  <input
                    id={`${id}-confirmacao`}
                    value={digitado}
                    onChange={(e) => setDigitado(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby={`${id}-confirmacao-mensagem`}
                  />
                </Campo>
              </>
            )}
          </>
        )}

        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            {bloqueio ? 'Fechar' : 'Cancelar'}
          </button>
          {!carregando && !bloqueio && (
            <button type="submit" className="botao botao--perigo" disabled={!confirmado || enviando}>
              {enviando ? 'Excluindo...' : 'Excluir definitivamente'}
            </button>
          )}
        </div>
      </form>
    </Dialogo>
  )
}