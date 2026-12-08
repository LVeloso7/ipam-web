import { type FormEvent, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { LayoutDashboard, Moon, Network, Plus, Search, Sun, LogOut, UserRound, Layers, UserCog } from 'lucide-react'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { api } from '../api/cliente'
import { useCarregar } from '../useCarregar'
import { useTema } from '../useTema'
import { DialogoNovoDominio } from './DialogoNovoDominio'

export function Layout() {
  const dominios = useCarregar(() => api.listarDominios(), [])
  const { tema, alternar } = useTema()
  const navegar = useNavigate()
  const [filtro, setFiltro] = useState('')
  const [termo, setTermo] = useState('')
  const [novoDominioAberto, setNovoDominioAberto] = useState(false)
  const { usuario, perfil, podeAdministrar, sair } = useSessao()


  const visiveis = useMemo(() => {
    const busca = filtro.trim().toLocaleLowerCase('pt-BR')
    return (dominios.dados ?? []).filter((dominio) =>
      dominio.nome.toLocaleLowerCase('pt-BR').includes(busca))
  }, [dominios.dados, filtro])

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const texto = termo.trim()
    if (texto.length >= 2) {
      navegar(`/busca?q=${encodeURIComponent(texto)}`)
    }
  }

  const proximoTema = tema === 'claro' ? 'escuro' : 'claro'

  return (
    <div className="app">
      <header className="topo">
        <Link to="/" className="topo__nome">IPAM</Link>
        <span className="topo__descricao">Endereçamento de rede</span>

        <form className="busca" role="search" onSubmit={buscar}>
          <Search size={16} className="busca__icone" aria-hidden="true" />
          <label htmlFor="campo-busca" className="visualmente-oculto">
            Buscar IP, CIDR, hostname ou descrição
          </label>
          <input
            id="campo-busca"
            type="search"
            value={termo}
            onChange={(evento) => setTermo(evento.target.value)}
            placeholder="IP, CIDR, hostname ou descrição"
          />
        </form>

        <button
          type="button"
          className="tema-alternar"
          onClick={alternar}
          aria-label={`Ativar tema ${proximoTema}`}
          title={`Ativar tema ${proximoTema}`}
        >
          {tema === 'claro'
            ? <Moon size={18} aria-hidden="true" />
            : <Sun size={18} aria-hidden="true" />}
        </button>
        <span className="topo__usuario">
          <UserRound size={16} aria-hidden="true" />
          {usuario}
          <span className="topo__perfil">{ROTULOS_PERFIL[perfil]}</span>
        </span>
        <button
          type="button"
          className="tema-alternar"
          onClick={sair}
          aria-label="Sair"
          title="Sair"
        >
          <LogOut size={18} aria-hidden="true" />
        </button>
      </header>

      <aside className="lateral">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            isActive ? 'lateral__link lateral__link--ativo' : 'lateral__link'}
        >
          <LayoutDashboard size={16} aria-hidden="true" />
          Visão geral
        </NavLink>

        <NavLink
          to="/vlans-padrao"
          className={({ isActive }) =>
            isActive ? 'lateral__link lateral__link--ativo' : 'lateral__link'}
        >
          <Layers size={16} aria-hidden="true" />
          VLANs padrão
        </NavLink>

        {podeAdministrar && (
          <NavLink
            to="/usuarios"
            className={({ isActive }) =>
              isActive ? 'lateral__link lateral__link--ativo' : 'lateral__link'}
          >
            <UserCog size={16} aria-hidden="true" />
            Usuários
          </NavLink>
        )}

        <div className="lateral__cabecalho">
          <span className="lateral__titulo">
            <Network size={16} aria-hidden="true" />
            Unidades
          </span>
          {podeAdministrar && (
            <button
              type="button"
              className="botao-icone"
              onClick={() => setNovoDominioAberto(true)}
              aria-label="Criar novo domínio"
              title="Criar novo domínio"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="filtro">
          <label htmlFor="filtro-dominios" className="visualmente-oculto">Filtrar seções por nome</label>
          <input
            id="filtro-dominios"
            type="search"
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
            placeholder="Filtrar por nome"
          />
        </div>

        {dominios.erro && <p className="alerta" role="alert">{dominios.erro}</p>}

        <nav aria-label="Seções">
          <ul className="dominios">
            {visiveis.map((dominio) => (
              <li key={dominio.id}>
                <NavLink
                  to={`/dominios/${dominio.id}`}
                  className={({ isActive }) => (isActive ? 'dominio dominio--ativa' : 'dominio')}
                >
                  {dominio.nome}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <main className="painel">
        <Outlet />
      </main>

      <DialogoNovoDominio
        aberto={novoDominioAberto}
        aoFechar={() => setNovoDominioAberto(false)}
        aoCriar={(dominio) => {
          setNovoDominioAberto(false)
          dominios.recarregar()
          navegar(`/dominios/${dominio.id}`)
        }}
      />
    </div>
  )
}