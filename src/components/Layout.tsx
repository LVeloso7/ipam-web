import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router'
import { LogOut, Moon, Network, Search, Sun } from 'lucide-react'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { useTema } from '../useTema'
import { BarraDominios } from './BarraDominios'

interface ContextoLayout {
  definirDominioAtual: (id: number | null) => void
  recarregarDominios: () => void
}

// Páginas fora da rota /dominios/:id (como a da sub-rede) usam isto para
// destacar, na barra lateral, o domínio ao qual pertencem.
export function useDefinirDominioAtual(id: number | null | undefined) {
  const { definirDominioAtual } = useOutletContext<ContextoLayout>()
  useEffect(() => {
    definirDominioAtual(id ?? null)
    return () => definirDominioAtual(null)
  }, [id, definirDominioAtual])
}
export function useRecarregarDominios() {
  return useOutletContext<ContextoLayout>().recarregarDominios
}

const classeSecao = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'topo__secao topo__secao--ativa' : 'topo__secao'

export function Layout() {
  const { tema, alternar } = useTema()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const { usuario, perfil, podeAdministrar, sair } = useSessao()
  const [termo, setTermo] = useState('')
  const [dominioAtual, setDominioAtual] = useState<number | null>(null)
  const [versaoDominios, setVersaoDominios] = useState(0)

  // A lista de domínios só aparece onde ajuda a navegar entre eles.
  const naSecaoDominios = pathname.startsWith('/dominios') || pathname.startsWith('/sub-redes')

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const texto = termo.trim()
    if (texto.length >= 2) {
      navegar(`/busca?q=${encodeURIComponent(texto)}`)
    }
  }
  const principalRef = useRef<HTMLElement>(null)

  // A rolagem agora é do <main>, não da janela: volta ao topo a cada página.
  useEffect(() => {
    principalRef.current?.scrollTo(0, 0)
  }, [pathname])

  const proximoTema = tema === 'claro' ? 'escuro' : 'claro'
    const contexto: ContextoLayout = {
    definirDominioAtual: setDominioAtual,
    recarregarDominios: () => setVersaoDominios((v) => v + 1),
  }

  return (
    <div className="app">
      <header className="topo">
        <Link to="/" className="topo__marca">
          <Network size={20} aria-hidden="true" />
          <span className="topo__nome">IPAM</span>
          <span className="topo__descricao">Grupo Aço Cearense</span>
        </Link>

        <nav className="topo__secoes" aria-label="Seções">
          <NavLink
            to="/"
            end
            className={() =>
              pathname === '/' || pathname.startsWith('/pendencias')
                ? 'topo__secao topo__secao--ativa'
                : 'topo__secao'}
          >
            Painel
          </NavLink>
          <NavLink
            to="/dominios"
            className={() => (naSecaoDominios ? 'topo__secao topo__secao--ativa' : 'topo__secao')}
          >
            Domínios
          </NavLink>
          <NavLink to="/vlans-padrao" className={classeSecao}>VLANs padrão</NavLink>
          {podeAdministrar && (
            <NavLink to="/usuarios" className={classeSecao}>Administração</NavLink>
          )}
        </nav>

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
            placeholder="Buscar IP, CIDR, hostname ou descrição"
          />
        </form>

        <div className="topo__acoes">
          <button
            type="button"
            className="topo__botao"
            onClick={alternar}
            aria-label={`Ativar tema ${proximoTema}`}
            title={`Ativar tema ${proximoTema}`}
          >
            {tema === 'claro' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>

          <span className="topo__usuario">
            <span className="topo__avatar" aria-hidden="true">{usuario.slice(0, 2).toUpperCase()}</span>
            <span className="topo__usuario-nome">{usuario}</span>
            <span className="topo__perfil">{ROTULOS_PERFIL[perfil]}</span>
          </span>

          <button type="button" className="topo__botao" onClick={sair} aria-label="Sair" title="Sair">
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="corpo">
        {naSecaoDominios && <BarraDominios dominioAtual={dominioAtual} versao={versaoDominios} />}
        <main className="painel" ref={principalRef}>
          <Outlet context={contexto} />
        </main>
      </div>
    </div>
  )
}