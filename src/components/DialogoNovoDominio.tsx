import { type FormEvent, useId, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { Dominio } from '../api/tipos'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  aoFechar: () => void
  aoCriar: (dominio: Dominio) => void
}

export function DialogoNovoDominio({ aberto, aoFechar, aoCriar }: Props) {
  const id = useId()
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function limpar() {
    setNome('')
    setDescricao('')
    setErros({})
    setErroGeral(null)
  }

  function fechar() {
    limpar()
    aoFechar()
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)
    try {
      const dominio = await api.criarDominio({ nome, descricao: descricao.trim() || null })
      limpar()
      aoCriar(dominio)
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
    <Dialogo aberto={aberto} titulo="Nova seção" aoFechar={fechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <Campo id={`${id}-nome`} rotulo="Nome" obrigatorio erro={erros.nome}>
          <input
            id={`${id}-nome`}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={100}
            aria-invalid={Boolean(erros.nome)}
            aria-describedby={`${id}-nome-mensagem`}
          />
        </Campo>

        <Campo
          id={`${id}-descricao`}
          rotulo="Descrição"
          dica="A empresa, unidade ou ambiente que esta seção representa."
          erro={erros.descricao}
        >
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
          <button type="button" className="botao botao--secundario" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Criando...' : 'Criar seção'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}