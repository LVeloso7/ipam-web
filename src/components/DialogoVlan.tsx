import { type FormEvent, useEffect, useId, useState } from 'react'
import { ErroApi, mensagemDeErro } from '../api/cliente'
import type { DadosVlan } from '../api/tipos'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  titulo: string
  inicial?: DadosVlan
  salvar: (dados: DadosVlan) => Promise<unknown>
  aoSalvar: () => void
  aoFechar: () => void
}

export function DialogoVlan({ aberto, titulo, inicial, salvar, aoSalvar, aoFechar }: Props) {
  const id = useId()
  const [numero, setNumero] = useState('')
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Ao abrir: preenche com os dados da VLAN (edição) ou limpa (criação).
  useEffect(() => {
    if (!aberto) return
    setNumero(inicial?.numero != null ? String(inicial.numero) : '')
    setNome(inicial?.nome ?? '')
    setDescricao(inicial?.descricao ?? '')
    setErros({})
    setErroGeral(null)
  }, [aberto, inicial])

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)
    try {
      await salvar({
        numero: numero.trim() === '' ? null : Number(numero),
        nome,
        descricao: descricao.trim() || null,
      })
      aoSalvar()
    } catch (e) {
      if (e instanceof ErroApi && e.erros) {
        setErros(e.erros)
      } else {
        setErroGeral(mensagemDeErro(e))
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialogo aberto={aberto} titulo={titulo} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <div className="formulario__linha formulario__linha--estreita">
          <Campo id={`${id}-numero`} rotulo="Número" obrigatorio dica="De 1 a 4094." erro={erros.numero}>
            <input
              id={`${id}-numero`}
              type="number"
              inputMode="numeric"
              min={1}
              max={4094}
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              aria-invalid={Boolean(erros.numero)}
              aria-describedby={`${id}-numero-mensagem`}
            />
          </Campo>

          <Campo id={`${id}-nome`} rotulo="Nome" obrigatorio erro={erros.nome}>
            <input
              id={`${id}-nome`}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={100}
              autoComplete="off"
              aria-invalid={Boolean(erros.nome)}
              aria-describedby={`${id}-nome-mensagem`}
            />
          </Campo>
        </div>

        <Campo id={`${id}-descricao`} rotulo="Descrição" erro={erros.descricao}>
          <textarea
            id={`${id}-descricao`}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            maxLength={2000}
            aria-invalid={Boolean(erros.descricao)}
            aria-describedby={`${id}-descricao-mensagem`}
          />
        </Campo>

        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}