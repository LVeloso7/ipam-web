import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { ErroApi, mensagemDeErro } from '../api/cliente'
import type { Perfil } from '../api/tipos'
import { ROTULOS_PERFIL } from '../sessao'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  titulo: string
  descricao: ReactNode
  // Cadastro: pede o login e o perfil de um usuário novo.
  pedirPerfil: boolean
  perfilAtual: Perfil
  rotuloConfirmar: string
  perigo?: boolean
  salvar: (perfil: Perfil, motivo: string) => Promise<unknown>
  aoSalvar: () => void
  aoFechar: () => void
}

const PERFIS: Perfil[] = ['LEITURA', 'OPERACAO', 'ADMINISTRACAO']

/*
 * Quem usa o diálogo o monta só quando ele abre ({acao && <DialogoAcessoUsuario ... />}).
 * Assim cada abertura começa com o estado inicial, sem um useEffect para limpar o formulário.
 */
export function DialogoAcessoUsuario({
  aberto, titulo, descricao, pedirPerfil, perfilAtual, rotuloConfirmar, perigo = false,
  salvar, aoSalvar, aoFechar,
}: Props) {
  const id = useId()
  const [perfil, setPerfil] = useState<Perfil>(perfilAtual)
  const [motivo, setMotivo] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)
    try {
      await salvar(perfil, motivo.trim())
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

  // Na alteração de perfil, só libera o botão quando o perfil muda de fato.
  const podeConfirmar = !pedirPerfil || perfil !== perfilAtual

  return (
    <Dialogo aberto={aberto} titulo={titulo} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <p className="confirmacao__mensagem">{descricao}</p>


        {pedirPerfil && (
          <Campo id={`${id}-perfil`} rotulo="Novo perfil" erro={erros.perfil}>
            <select
              id={`${id}-perfil`}
              value={perfil}
              onChange={(e) => setPerfil(e.target.value as Perfil)}
              aria-describedby={`${id}-perfil-mensagem`}
            >
              {PERFIS.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {ROTULOS_PERFIL[opcao]}{opcao === perfilAtual ? ' (atual)' : ''}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo
          id={`${id}-motivo`}
          rotulo="Justificativa"
          obrigatorio
          dica="Fica registrada no histórico de acessos, junto com o seu usuário e a data."
          erro={erros.motivo}
        >
          <textarea
            id={`${id}-motivo`}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={500}
            aria-invalid={Boolean(erros.motivo)}
            aria-describedby={`${id}-motivo-mensagem`}
          />
        </Campo>

        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="submit"
            className={perigo ? 'botao botao--perigo' : 'botao'}
            disabled={enviando || !podeConfirmar}
          >
            {enviando ? 'Salvando...' : rotuloConfirmar}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}
