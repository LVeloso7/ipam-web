import { type FormEvent, useId, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { Dominio } from '../api/tipos'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  // Com um domínio, o diálogo edita; sem, cria um novo.
  // Para editar, monte o diálogo só quando abrir ({editando && <DialogoNovoDominio ... />}):
  // assim os campos já começam com os dados atuais.
  dominio?: Dominio
  aoFechar: () => void
  // Recebe o domínio salvo (criado ou editado).
  aoCriar: (dominio: Dominio) => void
}

export function DialogoNovoDominio({ aberto, dominio, aoFechar, aoCriar }: Props) {
  const id = useId()
  const editando = dominio !== undefined
  const [nome, setNome] = useState(dominio?.nome ?? '')
  const [descricao, setDescricao] = useState(dominio?.descricao ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function limpar() {
    setNome(dominio?.nome ?? '')
    setDescricao(dominio?.descricao ?? '')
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
    const dados = { nome, descricao: descricao.trim() || null }
    try {
      const salvo = editando
        ? await api.atualizarDominio(dominio.id, dados)
        : await api.criarDominio(dados)
      limpar()
      aoCriar(salvo)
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
    <Dialogo aberto={aberto} titulo={editando ? `Editar ${dominio.nome}` : 'Novo domínio'} aoFechar={fechar}>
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
          dica="A empresa ou o ambiente que este domínio representa."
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
            {enviando ? 'Salvando...' : editando ? 'Salvar' : 'Criar domínio'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}