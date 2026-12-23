import { useMemo } from 'react'
import { Link, NavLink } from 'react-router'
import { api } from '../api/cliente'
import { useFavoritos } from '../favoritos'
import { useCarregar } from '../useCarregar'

// Atalhos para os domínios marcados como favoritos, dentro do menu lateral aberto.
export function BarraDominios({ dominioAtual, versao }: { dominioAtual: number | null; versao: number }) {
  const dominios = useCarregar(() => api.listarDominios(), [versao])
  const { favoritos } = useFavoritos()

  // Um favorito de domínio excluído some sozinho: só aparece o que ainda existe.
  const visiveis = useMemo(
    () => (dominios.dados ?? [])
      .filter((dominio) => favoritos.has(dominio.id))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [dominios.dados, favoritos],
  )

  return (
    <section className="atalhos" aria-labelledby="titulo-atalhos">
      <div className="atalhos__cabecalho">
        <h2 id="titulo-atalhos" className="visualmente-oculto">Domínios favoritos</h2>
        <span aria-hidden="true">Favoritos</span>
      </div>

      {dominios.erro && <p className="atalhos__vazio" role="alert">{dominios.erro}</p>}

      <div className="atalhos__lista">
        {visiveis.map((dominio) => (
          <NavLink
            key={dominio.id}
            to={`/dominios/${dominio.id}`}
            className={({ isActive }) =>
              isActive || dominio.id === dominioAtual ? 'atalho atalho--ativo' : 'atalho'}
            title={dominio.nome}
          >
            <span className="atalho__nome">{dominio.nome}</span>
          </NavLink>
        ))}

        {dominios.dados && visiveis.length === 0 && (
          <p className="atalhos__vazio">
            Marque domínios com a estrela na página <Link to="/dominios">Domínios</Link> para vê-los aqui.
          </p>
        )}
      </div>
    </section>
  )
}