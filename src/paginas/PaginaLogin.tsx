import { type FormEvent, useState } from 'react'
import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { Usuario } from '../api/tipos'
import { Campo } from '../components/Campo'
import { GradeEnderecos } from '../components/GradeEnderecos'
import { Marca } from '../components/Marcas'
import { useTema } from '../useTema'

interface Props {
  aoEntrar: (usuario: Usuario) => void
  // Motivo de uma sessão encerrada pelo servidor (acesso não liberado ou desativado).
  aviso?: string | null
}

/*
 * Produção: só o Entra ID. Desenvolvimento: usuário e senha locais.
 * Para forçar um modo: VITE_MODO_LOGIN=senha npm run build (ou =entra npm run dev).
 * Atenção: até a fase do Entra, o build de produção mostra um botão que ainda não funciona.
 */
const MODO: 'senha' | 'entra' =
  import.meta.env.VITE_MODO_LOGIN ?? (import.meta.env.PROD ? 'entra' : 'senha')

// Endereço padrão do Spring Security para iniciar o login OAuth2; "entra" é o
// registro que será configurado no backend na fase do Entra ID.
const URL_ENTRA = '/oauth2/authorization/entra'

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
      aoEntrar(await api.entrar(usuario.trim(), senha))
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === 'DESATIVADO') {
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
    <div className="entrada">
      <GradeEnderecos />

      <button
        type="button"
        className="menu__botao entrada__tema"
        onClick={alternar}
        aria-label={`Ativar tema ${proximoTema}`}
        title={`Ativar tema ${proximoTema}`}
      >
        {tema === 'claro' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
      </button>

      <main className="entrada__centro">
        <div className="entrada__cabeca">
          <Marca tamanho={52} />
          <h1 className="entrada__nome">IPAM</h1>
          <p className="entrada__subtitulo">Gerenciamento de Endereços IP</p>
        </div>

        {erro && <p className="alerta entrada__alerta" role="alert">{erro}</p>}

        {MODO === 'entra' ? (
          // Um link, não um botão: o login acontece numa navegação para a Microsoft e de volta.
          <a className="botao entrada__entra" href={URL_ENTRA}>
            <img src="/microsoft.svg" alt="" width={18} height={18} />
            Login com Entra ID
          </a>
        ) : (
          <>
            <form className="formulario entrada__formulario" onSubmit={entrar} noValidate>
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

              <button type="submit" className="botao entrada__botao" disabled={enviando}>
                {enviando ? 'Entrando...' : 'Entrar'}
              </button>
            </form>
            <p className="entrada__nota">Ambiente de desenvolvimento: login local.</p>
          </>
        )}
      </main>
    </div>
  )
}