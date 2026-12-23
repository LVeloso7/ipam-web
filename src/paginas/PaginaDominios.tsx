import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import { api } from '../api/cliente'
import type { DominioOcupacao } from '../api/tipos'
import { textoPercentual } from '../ocupacao'
import { DialogoNovoDominio } from '../components/DialogoNovoDominio'
import { EsqueletoTabela } from '../components/Esqueleto'
import { FaixaSubRedes, LegendaFaixa } from '../components/FaixaSubRedes'
import { useRecarregarDominios } from '../contextoLayout'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { BotaoFavorito } from '../components/BotaoFavorito'

type Ordem = 'ocupacao' | 'nome' | 'tamanho'

const ORDENS: { ordem: Ordem; rotulo: string }[] = [
  { ordem: 'ocupacao', rotulo: 'Ocupação' },
  { ordem: 'nome', rotulo: 'Nome' },
  { ordem: 'tamanho', rotulo: 'Tamanho' },
]

const fmt = (n: number) => n.toLocaleString('pt-BR')

function comparar(ordem: Ordem) {
  return (a: DominioOcupacao, b: DominioOcupacao) => {
    if (ordem === 'nome') return a.nome.localeCompare(b.nome, 'pt-BR')
    if (ordem === 'tamanho') return b.subRedes - a.subRedes || a.nome.localeCompare(b.nome, 'pt-BR')
    return b.acimaDe85 - a.acimaDe85 || b.ocupacao.percentual - a.ocupacao.percentual
  }
}

export function PaginaDominios() {
  const { podeAdministrar } = useSessao()
  const navegar = useNavigate()
  const recarregarDominios = useRecarregarDominios()
  const dominios = useCarregar(() => api.ocupacaoPorDominio(), [])
  const [filtro, setFiltro] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('ocupacao')
  const [novoAberto, setNovoAberto] = useState(false)

  const visiveis = useMemo(() => {
    const termo = filtro.trim().toLocaleLowerCase('pt-BR')
    return (dominios.dados ?? [])
      .filter((d) => !termo
        || d.nome.toLocaleLowerCase('pt-BR').includes(termo)
        || (d.descricao ?? '').toLocaleLowerCase('pt-BR').includes(termo))
      .sort(comparar(ordem))
  }, [dominios.dados, filtro, ordem])

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Domínios</h1>
          <p className="subtitulo">A largura de cada bloco é o tamanho da sub-rede; a cor, a ocupação</p>
        </div>
        {podeAdministrar && (
          <button type="button" className="botao" onClick={() => setNovoAberto(true)}>
            <Plus size={16} aria-hidden="true" />
            Novo domínio
          </button>
        )}
      </div>

      <div className="comandos">
        <div className="comandos__grupo">
          <label htmlFor="filtro-dominios" className="visualmente-oculto">Filtrar domínios</label>
          <input
            id="filtro-dominios"
            type="search"
            className="filtro-tabela"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Filtrar por nome ou descrição"
          />
          <div className="segmentos" role="group" aria-label="Ordenar por">
            {ORDENS.map((o) => (
              <button
                key={o.ordem}
                type="button"
                className={ordem === o.ordem ? 'segmentos__opcao segmentos__opcao--ativa' : 'segmentos__opcao'}
                aria-pressed={ordem === o.ordem}
                onClick={() => setOrdem(o.ordem)}
              >
                {o.rotulo}
              </button>
            ))}
          </div>
        </div>
        <LegendaFaixa />
      </div>

      {dominios.erro && <p className="alerta" role="alert">{dominios.erro}</p>}
      {!dominios.dados && !dominios.erro && <EsqueletoTabela linhas={4} colunas={3} />}

      {dominios.dados && dominios.dados.length === 0 && (
        <p className="vazio">
          Nenhum domínio cadastrado.{podeAdministrar && ' Use "Novo domínio" para criar o primeiro.'}
        </p>
      )}
      {dominios.dados && dominios.dados.length > 0 && visiveis.length === 0 && (
        <p className="vazio">Nenhum domínio corresponde ao filtro "{filtro}".</p>
      )}

      <ul className="cartoes-dominio">
        {visiveis.map((d) => {
          const resumo = `${fmt(d.subRedes)} sub-redes, `
            + (d.acimaDe85 > 0 ? `${fmt(d.acimaDe85)} acima de 85%` : 'nenhuma acima de 85%')
          return (
            <li key={d.dominioId} className="cartao-dominio">
              <div className="cartao-dominio__topo">
                <h2 className="cartao-dominio__nome">
                  {/* O link cobre o cartão inteiro (::after); a estrela e as pendências ficam por cima. */}
                  <Link to={`/dominios/${d.dominioId}`} className="cartao-dominio__link">{d.nome}</Link>
                </h2>
                <BotaoFavorito dominioId={d.dominioId} nome={d.nome} />
              </div>
              <p className="cartao-dominio__descricao">{d.descricao ?? 'Sem descrição'}</p>

              <FaixaSubRedes blocos={d.mapa} rotulo={resumo} />

              <dl className="cartao-dominio__numeros">
                <div><dt>sub-redes</dt><dd>{fmt(d.subRedes)}</dd></div>
                <div><dt>IPs</dt><dd>{fmt(d.enderecosIp)}</dd></div>
                <div><dt>VLANs</dt><dd>{fmt(d.vlans)}</dd></div>
                <div><dt>ocupado</dt><dd>{textoPercentual(d.ocupacao.percentual, 0)}%</dd></div>
              </dl>

              <div className="cartao-dominio__rodape">
                <span className={d.acimaDe85 > 0 ? 'cartao-dominio__alerta' : undefined}>
                  {d.acimaDe85 > 0
                    ? `${fmt(d.acimaDe85)} sub-rede${d.acimaDe85 > 1 ? 's' : ''} acima de 85%`
                    : 'Nenhuma acima de 85%'}
                </span>
                <Link to={`/pendencias?dominio=${d.dominioId}`} className="cartao-dominio__pendencias">
                  Pendências
                </Link>
              </div>
            </li>
          )
        })}
      </ul>

      <DialogoNovoDominio
        aberto={novoAberto}
        aoFechar={() => setNovoAberto(false)}
        aoCriar={(dominio) => {
          setNovoAberto(false)
          recarregarDominios()
          navegar(`/dominios/${dominio.id}`)
        }}
      />
    </section>
  )
}