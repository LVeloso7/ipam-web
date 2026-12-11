import { useMemo, useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import { api } from '../api/cliente'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { DialogoNovoDominio } from './DialogoNovoDominio'

// Mesmas faixas das marcas de escala da barra de ocupação (70% e 85%).

export function BarraDominios({ dominioAtual, versao }: { dominioAtual: number | null; versao: number }) {
  const dominios = useCarregar(() => api.ocupacaoPorDominio(), [versao])
  const { podeAdministrar } = useSessao()
  const navegar = useNavigate()
  const [filtro, setFiltro] = useState('')
  const [novoAberto, setNovoAberto] = useState(false)

  const visiveis = useMemo(() => {
    const busca = filtro.trim().toLocaleLowerCase('pt-BR')
    return (dominios.dados ?? []).filter((dominio) =>
      dominio.nome.toLocaleLowerCase('pt-BR').includes(busca))
  }, [dominios.dados, filtro])

  return (
    <aside className="lateral" aria-labelledby="titulo-dominios">
      <div className="lateral__cabecalho">
        <h2 id="titulo-dominios" className="lateral__titulo">
          Domínios
          {dominios.dados && <span className="lateral__contagem">{dominios.dados.length}</span>}
        </h2>
        {podeAdministrar && (
          <button
            type="button"
            className="botao-icone"
            onClick={() => setNovoAberto(true)}
            aria-label="Criar novo domínio"
            title="Criar novo domínio"
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="filtro">
        <label htmlFor="filtro-dominios" className="visualmente-oculto">Filtrar domínios por nome</label>
        <input
          id="filtro-dominios"
          type="search"
          value={filtro}
          onChange={(evento) => setFiltro(evento.target.value)}
          placeholder="Filtrar domínios"
        />
      </div>

      {dominios.erro && <p className="alerta" role="alert">{dominios.erro}</p>}

      <nav aria-label="Lista de domínios">
        <ul className="dominios">
          {visiveis.map((dominio) => {
            return (
              <li key={dominio.dominioId}>
                <NavLink
                  to={`/dominios/${dominio.dominioId}`}
                  className={({ isActive }) =>
                    isActive || dominio.dominioId === dominioAtual ? 'dominio dominio--ativa' : 'dominio'}
                  title={dominio.nome}
                >
                  <span className="dominio__nome">{dominio.nome}</span>
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      {dominios.dados && visiveis.length === 0 && (
        <p className="lateral__vazio">Nenhum domínio encontrado.</p>
      )}

      <DialogoNovoDominio
        aberto={novoAberto}
        aoFechar={() => setNovoAberto(false)}
        aoCriar={(dominio) => {
          setNovoAberto(false)
          dominios.recarregar()
          navegar(`/dominios/${dominio.id}`)
        }}
      />
    </aside>
  )
}