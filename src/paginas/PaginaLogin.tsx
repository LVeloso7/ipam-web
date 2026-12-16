import { type FormEvent, useState } from 'react'
import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import { Campo } from '../components/Campo'
import { useTema } from '../useTema'
import type { Usuario } from '../api/tipos'

interface Props {
  aoEntrar: (usuario: Usuario) => void
  // Motivo de uma sessão encerrada pelo servidor (acesso não liberado ou desativado).
  aviso?: string | null
}

export function PaginaLogin({ aoEntrar, aviso = null }: Props) {
  const { tema, alternar } = useTema()
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  // A tela é montada de novo a cada saída, então o aviso entra como valor inicial.
  const [erro, setErro] = useState<string | null>(aviso)
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const resposta = await api.entrar(usuario.trim(), senha)
      aoEntrar(resposta)
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === 'DESATIVADO') {
        // Usuário e senha corretos, mas sem cadastro ativo no IPAM.
        setErro(e.message)
      } else if (e instanceof ErroApi && e.status === 400) {
        setErro('Informe o usuário e a senha.')
      } else if (e instanceof ErroApi && e.status === 401) {
        setErro('Usuário ou senha inválidos.')
      } else {
        setErro(mensagemDeErro(e))
      }
      setSenha('')
    } finally {
      setEnviando(false)
    }
  }

  const proximoTema = tema === 'claro' ? 'escuro' : 'claro'

  return (
    <div className="login">
      <button
        type="button"
        className="tema-alternar login__tema"
        onClick={alternar}
        aria-label={`Ativar tema ${proximoTema}`}
        title={`Ativar tema ${proximoTema}`}
      >
        {tema === 'claro' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
      </button>

      <main className="login__painel">
        <svg className="login__marca" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
          <rect x="3" y="4" width="16" height="10" rx="2" />
          <path d="M11 14v26M11 23h11M11 40h11" />
          <rect x="22" y="18" width="23" height="10" rx="2" />
          <rect x="22" y="35" width="23" height="10" rx="2" />
        </svg>

        <h1 className="login__titulo">IPAM</h1>
        <p className="login__subtitulo">Endereçamento de rede</p>

        <form className="formulario login__formulario" onSubmit={entrar} noValidate>
          {erro && <p className="alerta" role="alert">{erro}</p>}

          <Campo id="login-usuario" rotulo="Usuário">
            <input
              id="login-usuario"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              autoComplete="username"
              autoFocus
              maxLength={100}
            />
          </Campo>

          <Campo id="login-senha" rotulo="Senha">
            <div className="campo-senha">
              <input
                id="login-senha"
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                maxLength={200}
              />
              <button
                type="button"
                className="botao-icone"
                onClick={() => setMostrarSenha(!mostrarSenha)}
                aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={mostrarSenha}
              >
                {mostrarSenha ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </Campo>

          <button type="submit" className="botao login__entrar" disabled={enviando}>
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </main>

      <p className="login__rodape">Acesso restrito à TI.</p>
    </div>
  )
}
