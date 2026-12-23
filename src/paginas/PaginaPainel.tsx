import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { TriangleAlert } from 'lucide-react'
import { api } from '../api/cliente'
import type { Ocupacao, TipoPendencia } from '../api/tipos'
import { BarraOcupacao, MiniBarra } from '../components/BarraOcupacao'
import { textoPercentual } from '../ocupacao'
import { Cidr } from '../components/Cidr'
import { EsqueletoTabela } from '../components/Esqueleto'
import { ORDEM_PENDENCIAS, PENDENCIAS } from '../pendencias'
import { useCarregar } from '../useCarregar'
import { GraficoHoras } from '../components/GraficoHoras'
import { tempoRelativo, useAgora } from '../atividade'
import { useSessao } from '../sessao'

const PENDENCIAS_ATIVIDADE = new Set<TipoPendencia>(['IPS_DESCOBERTOS', 'IPS_NUNCA_VISTOS', 'IPS_SEM_ATIVIDADE'])
// Problemas de estrutura da rede: ficam em âmbar quando existem.
const PENDENCIAS_ESTRUTURA = new Set<TipoPendencia>(['SUB_REDES_SEM_GATEWAY', 'SUB_REDES_SEM_VLAN'])

function livres(ocupacao: Ocupacao): string {
  const restantes = BigInt(ocupacao.total) - BigInt(ocupacao.ocupados)
  return (restantes > 0n ? restantes : 0n).toLocaleString('pt-BR')
}

export function PaginaPainel() {
  const resumo = useCarregar(() => api.resumo(), [])
  const qualidade = useCarregar(() => api.qualidade(), [])
  const [mostrarPequenas, setMostrarPequenas] = useState(false)
  const criticas = useCarregar(() => api.listarCriticas(mostrarPequenas), [mostrarPequenas])
  const redesVisiveis = criticas.dados ?? []
  const dominios = useCarregar(() => api.ocupacaoPorDominio(), [])
  const atividade = useCarregar(() => api.atividadePainel(), [])
  const { podeAdministrar } = useSessao()
  const agora = useAgora(60_000)
  const a = atividade.dados
  // Verde até 90 minutos desde a última coleta automática; âmbar depois disso.
  const estadoColeta = !a?.ultimaColetaEm
    ? 'sem'
    : agora - new Date(a.ultimaColetaEm).getTime() <= 90 * 60_000 ? 'ok' : 'atrasada'



  const totalPendencias = qualidade.dados
    ? Object.values(qualidade.dados).reduce((soma, valor) => soma + valor, 0)
    : null

  const maisOcupados = useMemo(
    () => [...(dominios.dados ?? [])]
      .sort((a, b) => b.ocupacao.percentual - a.ocupacao.percentual)
      .slice(0, 7),
    [dominios.dados],
  )

  const r = resumo.dados

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Painel</h1>
          <p className="subtitulo">Ocupação das redes em uso, incluindo IPs descobertos no tráfego</p>
        </div>
      </div>

      {resumo.erro && <p className="alerta" role="alert">{resumo.erro}</p>}

      {r && (
        <dl className="resumo-geral">
          <Link to="/dominios" className="resumo-geral__item">
            <dt>Domínios</dt>
            <dd>{r.dominios.toLocaleString('pt-BR')}</dd>
          </Link>
          <div className="resumo-geral__item">
            <dt>Sub-redes</dt>
            <dd>{r.subRedes.toLocaleString('pt-BR')}</dd>
          </div>
          <div className="resumo-geral__item">
            <dt>Endereços IP</dt>
            <dd>
              {r.enderecosIp.toLocaleString('pt-BR')}
              {qualidade.dados && qualidade.dados.ipsDescobertos > 0 && (
                <span className="resumo-geral__extra">
                  {qualidade.dados.ipsDescobertos.toLocaleString('pt-BR')} descobertos
                </span>
              )}
            </dd>
          </div>
          <div className="resumo-geral__item">
            <dt>VLANs</dt>
            <dd>{r.vlans.toLocaleString('pt-BR')}</dd>
          </div>
          <div className="resumo-geral__item">
            <dt>Ativos na última hora</dt>
            <dd>{a?.ativosUltimaHora !== undefined ? a.ativosUltimaHora.toLocaleString('pt-BR') : '—'}</dd>
          </div>
        </dl>
      )}

      <section className="atencao" aria-labelledby="titulo-atencao">
        <div className="atencao__cabecalho">
          <TriangleAlert size={18} aria-hidden="true" />
          <h2 id="titulo-atencao" className="atencao__titulo">Atenção</h2>
          {criticas.dados && totalPendencias !== null && (
            <span className="atencao__resumo">
              {redesVisiveis.length.toLocaleString('pt-BR')} sub-redes acima de 85% e{' '}
              {totalPendencias.toLocaleString('pt-BR')} pendências
            </span>
          )}
          <button
            type="button"
            className="botao botao--secundario atencao__filtro"
            aria-pressed={mostrarPequenas}
            onClick={() => setMostrarPequenas((v) => !v)}
          >
            {mostrarPequenas ? 'Ocultar redes /29 e /30' : 'Mostrar redes /29 e /30'}
          </button>
        </div>

        <div className="atencao__corpo">
          <div className="atencao__redes">
            {criticas.erro && <p className="alerta" role="alert">{criticas.erro}</p>}
            {!criticas.dados && !criticas.erro && <EsqueletoTabela linhas={5} colunas={5} />}
            {criticas.dados && redesVisiveis.length === 0 && (
              <p className="vazio atencao__vazio">Nenhuma sub-rede acima de 85% no momento.</p>
            )}
            {redesVisiveis.length > 0 && (
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Sub-rede acima de 85%</th>
                      <th scope="col">Domínio</th>
                      <th scope="col">VLAN</th>
                      <th scope="col">Ocupação</th>
                      <th scope="col" className="celula-numero">Livres</th>
                    </tr>
                  </thead>
                  <tbody>
                    {redesVisiveis.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <Link to={`/sub-redes/${s.id}`} className="cidr"><Cidr cidr={s.cidr} /></Link>
                        </td>
                        <td><Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link></td>
                        <td>{s.vlanNumero ?? '—'}</td>
                        <td><BarraOcupacao ocupacao={s.ocupacao} /></td>
                        <td className="celula-numero">{livres(s.ocupacao)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="atencao__pendencias">
            {qualidade.erro && <p className="alerta" role="alert">{qualidade.erro}</p>}
            {qualidade.dados && (
              <>
                {[false, true].map((atividade) => (
                  <div key={String(atividade)}>
                    <h3 className="pendencias-grupo__titulo">{atividade ? 'Atividade' : 'Cadastro'}</h3>
                    {ORDEM_PENDENCIAS.filter((t) => PENDENCIAS_ATIVIDADE.has(t) === atividade).map((tipo) => {
                      const { rotulo, explicacao, campo } = PENDENCIAS[tipo]
                      const valor = qualidade.dados![campo]
                      const alerta = valor > 0 && PENDENCIAS_ESTRUTURA.has(tipo)
                      return (
                        <Link key={tipo} to={`/pendencias?tipo=${tipo}`} className="pendencia" title={explicacao}>
                          <span>{rotulo}</span>
                          <span className={alerta ? 'pendencia__valor pendencia__valor--alerta' : 'pendencia__valor'}>
                            {valor.toLocaleString('pt-BR')}
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      <div className="painel-inferior">
        <section className="quadro painel-inferior__grafico" aria-labelledby="titulo-ativos">
          <div className="quadro__cabecalho">
            <h2 id="titulo-ativos" className="quadro__titulo">IPs ativos nas últimas 24 horas</h2>
            {a && (
              <span className={`status-coleta status-coleta--${estadoColeta}`} title="Coleta automática, de hora em hora">
                {a.ultimaColetaEm
                  ? `Última coleta ${tempoRelativo(a.ultimaColetaEm, agora)}`
                  : 'Nenhuma coleta automática concluída'}
              </span>
            )}
          </div>
          {atividade.erro && <p className="alerta" role="alert">{atividade.erro}</p>}
          {a && <GraficoHoras horas={a.porHora} />}
        </section>

        <section className="quadro" aria-labelledby="titulo-por-dominio">
          <div className="quadro__cabecalho">
            <h2 id="titulo-por-dominio" className="quadro__titulo">Ocupação por domínio</h2>
            <Link to="/dominios" className="quadro__nota">Ver todos</Link>
          </div>
          {dominios.erro && <p className="alerta" role="alert">{dominios.erro}</p>}
          <ul className="ocupacao-dominios">
            {maisOcupados.map((d) => (
              <li key={d.dominioId}>
                <Link to={`/dominios/${d.dominioId}`} className="ocupacao-dominio">
                  <span className="ocupacao-dominio__nome">{d.nome}</span>
                  <MiniBarra
                    percentual={d.ocupacao.percentual}
                    rotulo={`${d.subRedes.toLocaleString('pt-BR')} sub-redes, ${textoPercentual(d.ocupacao.percentual, 0)}% ocupado`}
                  />
                  <span className="ocupacao-dominio__valor">{textoPercentual(d.ocupacao.percentual, 0)}%</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="quadro" aria-labelledby="titulo-movimento">
          <div className="quadro__cabecalho">
            <h2 id="titulo-movimento" className="quadro__titulo">Movimento recente</h2>
            {podeAdministrar && <Link to="/ajustes?aba=coletas" className="quadro__nota">Ver coletas</Link>}
          </div>
          {a && (
            <dl className="movimento">
              <div>
                <dt>Descobertos na última coleta</dt>
                <dd className="movimento__positivo">
                  {a.descobertosUltimaColeta !== undefined ? `+${a.descobertosUltimaColeta.toLocaleString('pt-BR')}` : '—'}
                </dd>
              </div>
              <div>
                <dt>Expirados em 24 horas</dt>
                <dd>{a.expirados24h > 0 ? `−${a.expirados24h.toLocaleString('pt-BR')}` : '0'}</dd>
              </div>
              <div>
                <dt>Coletas concluídas em 24 horas</dt>
                <dd className={a.coletasConcluidas24h < a.coletas24h ? 'movimento__alerta' : undefined}>
                  {a.coletasConcluidas24h} de {a.coletas24h}
                </dd>
              </div>
              <div>
                <dt>Consultas na última coleta</dt>
                <dd>{a.consultasUltimaColeta?.toLocaleString('pt-BR') ?? '—'}</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </section>
  )
}