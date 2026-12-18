import { type FormEvent, useId, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { Perfil } from '../api/tipos'
import { ROTULOS_PERFIL } from '../sessao'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aoFechar: () => void
  aoCadastrar: (email: string) => void
}

const PERFIS: Perfil[] = ['LEITURA', 'OPERACAO', 'ADMINISTRACAO']

// Montado só quando abre ({cadastrando && <DialogoNovoUsuario ... />}): cada abertura começa limpa.
export function DialogoNovoUsuario({ aoFechar, aoCadastrar }: Props) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [perfil, setPerfil] = useState<Perfil>('LEITURA')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)
    try {
      const salvo = await api.cadastrarUsuario(email.trim(), perfil)
      aoCadastrar(salvo.login)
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
    <Dialogo aberto titulo="Cadastrar usuário" aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <Campo
          id={`${id}-email`}
          rotulo="E-mail"
          obrigatorio
          dica="E-mail corporativo: @acocearense.com.br ou @sinobras.com.br."
          erro={erros.email}
        >
          <input
            id={`${id}-email`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={255}
            aria-invalid={Boolean(erros.email)}
            aria-describedby={`${id}-email-mensagem`}
          />
        </Campo>

        <Campo
          id={`${id}-perfil`}
          rotulo="Perfil"
          dica="Na dúvida, comece por Leitura; dá para mudar depois."
          erro={erros.perfil}
        >
          <select
            id={`${id}-perfil`}
            value={perfil}
            onChange={(e) => setPerfil(e.target.value as Perfil)}
            aria-describedby={`${id}-perfil-mensagem`}
          >
            {PERFIS.map((opcao) => (
              <option key={opcao} value={opcao}>{ROTULOS_PERFIL[opcao]}</option>
            ))}
          </select>
        </Campo>

        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Cadastrando...' : 'Cadastrar'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}