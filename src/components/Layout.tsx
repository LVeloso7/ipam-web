import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Layers, LayoutDashboard, LayoutGrid, LogOut, Moon, PanelLeftClose, PanelLeftOpen,
  Search, Sun, TriangleAlert, Settings,
} from 'lucide-react'
import type { ContextoLayout } from '../contextoLayout'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { useTema } from '../useTema'
import { BarraDominios } from './BarraDominios'
import { Marca } from './Marcas'
import { api } from '../api/cliente'
import { useCarregar } from '../useCarregar'

const CHAVE_MENU = 'ipam-menu'

// A escolha de recolher o menu fica no navegador de cada pessoa.
function menuRecolhidoSalvo(): boolean {
  try {
    return localStorage.getItem(CHAVE_MENU) === 'recolhido'
  } catch {
    return false
  }
}


const classeItem = (ativo: boolean) => (ativo ? 'menu__item menu__item--ativo' : 'menu__item')

export function Layout() {
  const { tema, alternar } = useTema()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const { usuario, perfil, podeAdministrar, sair } = useSessao()
  const [termo, setTermo] = useState('')
  const [dominioAtual, setDominioAtual] = useState<number | null>(null)
  const [versaoDominios, setVersaoDominios] = useState(0)
  const [recolhido, setRecolhido] = useState(menuRecolhidoSalvo)
  const principalRef = useRef<HTMLElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)
  const qualidade = useCarregar(() => api.qualidade(), [versaoDominios])
  const totalPendencias = qualidade.dados
    ? Object.values(qualidade.dados).reduce((soma, valor) => soma + valor, 0)
    : 0
  const naSecaoDominios = pathname.startsWith('/dominios') || pathname.startsWith('/sub-redes')

  function alternarMenu() {
    setRecolhido((atual) => {
      const novo = !atual
      try {
        localStorage.setItem(CHAVE_MENU, novo ? 'recolhido' : 'aberto')
      } catch {
        // Sem armazenamento (modo privado restrito): vale só nesta sessão.
      }
      return novo
    })
  }

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const texto = termo.trim()
    if (texto.length >= 2) {
      navegar(`/busca?q=${encodeURIComponent(texto)}`)
    }
  }

  // A rolagem é do <main>, não da janela: volta ao topo a cada página.
  useEffect(() => {
    principalRef.current?.scrollTo(0, 0)
  }, [pathname])

  // "/" leva à busca, exceto quando a pessoa está digitando em outro campo.
  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== '/' || evento.ctrlKey || evento.metaKey || evento.altKey) return
      const alvo = evento.target as HTMLElement | null
      const digitando = alvo?.closest('input, textarea, select, [contenteditable="true"]')
      if (digitando) return
      evento.preventDefault()
      buscaRef.current?.focus()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  const proximoTema = tema === 'claro' ? 'escuro' : 'claro'
  const contexto: ContextoLayout = {
    definirDominioAtual: setDominioAtual,
    recarregarDominios: () => setVersaoDominios((v) => v + 1),
  }

  return (
    <div className="app">
      <nav className={recolhido ? 'menu menu--recolhido' : 'menu'} aria-label="Principal">
        <div className="menu__topo">
          {!recolhido && (
            <Link to="/" className="menu__marca">
              <Marca />
              <span>IPAM</span>
            </Link>
          )}
          <button
            type="button"
            className="menu__alternar"
            onClick={alternarMenu}
            aria-expanded={!recolhido}
            aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
            title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          >
            {recolhido
              ? <PanelLeftOpen size={18} aria-hidden="true" />
              : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </div>

        <div className="menu__secoes">
          <NavLink to="/" end className={({ isActive }) => classeItem(isActive)} title="Painel">
            <LayoutDashboard size={18} aria-hidden="true" />
            <span className="menu__rotulo">Painel</span>
          </NavLink>
          <NavLink to="/dominios" className={() => classeItem(naSecaoDominios)} title="Domínios">
            <LayoutGrid size={18} aria-hidden="true" />
            <span className="menu__rotulo">Domínios</span>
          </NavLink>
          <NavLink to="/vlans-padrao" className={({ isActive }) => classeItem(isActive)} title="VLANs padrão">
            <Layers size={18} aria-hidden="true" />
            <span className="menu__rotulo">VLANs padrão</span>
          </NavLink>
          <NavLink to="/pendencias" className={({ isActive }) => classeItem(isActive)} title="Pendências">
            <TriangleAlert size={18} aria-hidden="true" />
            <span className="menu__rotulo">
              Pendências
              {totalPendencias > 0 && <span className="visualmente-oculto">: {totalPendencias} abertas</span>}
            </span>
            {totalPendencias > 0 && (
              <>
                <span className="menu__contagem" aria-hidden="true">{totalPendencias.toLocaleString('pt-BR')}</span>
                <span className="menu__marcador" aria-hidden="true" />
              </>
            )}
          </NavLink>
        </div>

        {!recolhido && <BarraDominios dominioAtual={dominioAtual} versao={versaoDominios} />}

        {podeAdministrar && (
          <div className="menu__secoes menu__secoes--fim">
            <NavLink to="/ajustes" className={({ isActive }) => classeItem(isActive)} title="Ajustes">
              <Settings size={18} aria-hidden="true" />
              <span className="menu__rotulo">Ajustes</span>
            </NavLink>
          </div>
        )}

        <div className="menu__rodape">
          <span className="menu__avatar" aria-hidden="true">
            {usuario.slice(0, 2).toUpperCase()}
          </span>
          {!recolhido && (
            <span className="menu__usuario">
              <span className="menu__usuario-nome" title={usuario}>{usuario}</span>
              <span className="menu__usuario-perfil">{ROTULOS_PERFIL[perfil]}</span>
            </span>
          )}
          <button
            type="button"
            className="menu__botao"
            onClick={alternar}
            aria-label={`Ativar tema ${proximoTema}`}
            title={`Ativar tema ${proximoTema}`}
          >
            {tema === 'claro' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>
          <button type="button" className="menu__botao" onClick={sair} aria-label="Sair" title="Sair">
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <div className="principal">
        <div className="barra-busca">
          <form className="busca" role="search" onSubmit={buscar}>
            <Search size={16} className="busca__icone" aria-hidden="true" />
            <label htmlFor="campo-busca" className="visualmente-oculto">
              Buscar IP, CIDR, hostname ou descrição
            </label>
            <input
              ref={buscaRef}
              id="campo-busca"
              type="search"
              value={termo}
              onChange={(evento) => setTermo(evento.target.value)}
              placeholder="Buscar IP, CIDR, hostname ou descrição"
            />
            <kbd className="busca__tecla" aria-hidden="true">/</kbd>
          </form>
        </div>
        <main className="painel" ref={principalRef}>
          <Outlet context={contexto} />
        </main>
      </div>
    </div>
  )
}