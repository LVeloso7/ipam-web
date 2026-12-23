import { Fragment, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/cliente'
import type { TipoBusca } from '../api/tipos'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { EsqueletoTabela } from '../components/Esqueleto'
import { FichaIp } from '../components/FichaIp'
import { SeloStatus } from '../components/SeloStatus'
import { useNovidades } from '../novidades'
import { useCarregar } from '../useCarregar'

const EXPLICACOES: Record<TipoBusca, string> = {
  IP: 'Endereço exato em todas as VRFs, e as sub-redes que o contêm.',
  CIDR: 'Sub-redes iguais ou contidas neste bloco.',
  PREFIXO: 'Endereços e sub-redes que começam com o termo.',
  TEXTO: 'Hostnames e descrições de sub-redes que contêm o termo.',
}

// Marca no texto as ocorrências do termo buscado (sem regex: o termo vem do usuário).
function Destaque({ texto, termo }: { texto: string; termo: string }) {
  const alvo = termo.toLocaleLowerCase('pt-BR')
  const base = texto.toLocaleLowerCase('pt-BR')
  if (!alvo || !base.includes(alvo)) return <>{texto}</>
  const partes = []
  let inicio = 0
  let achado = base.indexOf(alvo)
  while (achado !== -1) {
    if (achado > inicio) partes.push(texto.slice(inicio, achado))
    partes.push(<mark key={achado} className="destaque">{texto.slice(achado, achado + alvo.length)}</mark>)
    inicio = achado + alvo.length
    achado = base.indexOf(alvo, inicio)
  }
  partes.push(texto.slice(inicio))
  return <>{partes}</>
}

export function PaginaBusca() {
  const [parametros] = useSearchParams()
  const termo = parametros.get('q')?.trim() ?? ''

  const busca = useCarregar(
    () => (termo.length >= 2 ? api.buscar(termo) : Promise.resolve(null)),
    [termo],
  )
  const novidades = useNovidades()

  // IP com a ficha aberta logo abaixo da linha. Vale só para o termo em que foi aberto:
  // uma busca nova começa com tudo fechado. Por id: o mesmo endereço pode estar em duas VRFs.
  const [aberto, setAberto] = useState<{ termo: string; id: number } | null>(null)
  const idAberto = aberto?.termo === termo ? aberto.id : null

  function alternar(id: number) {
    setAberto(idAberto === id ? null : { termo, id })
  }

  if (termo.length < 2) {
    return <p className="vazio">Digite ao menos 2 caracteres no campo de busca.</p>
  }
  if (busca.erro) return <p className="alerta" role="alert">{busca.erro}</p>

  const dados = busca.carregando ? null : busca.dados

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Resultados para <span className="titulo__termo">{termo}</span></h1>
          {dados && (
            <p className="subtitulo">
              {dados.subRedes.length.toLocaleString('pt-BR')} sub-redes e{' '}
              {dados.enderecos.length.toLocaleString('pt-BR')} endereços IP. {EXPLICACOES[dados.tipo]}
            </p>
          )}
        </div>
      </div>

      {!dados && <EsqueletoTabela linhas={4} colunas={4} />}

      {dados && dados.subRedes.length === 0 && dados.enderecos.length === 0 && (
        <p className="vazio">
          Nenhum resultado. Tente outra forma: um IP completo, um CIDR como 10.0.5.0/24,
          o início de um endereço ou parte de um hostname.
        </p>
      )}

      {dados && dados.enderecos.length > 0 && (() => {
        const variasVrfs = new Set(dados.enderecos.map((ip) => ip.vrfId)).size > 1
        const colunas = variasVrfs ? 6 : 5
        return (
          <section className="quadro" aria-labelledby="titulo-enderecos">
            <div className="quadro__cabecalho">
              <h2 id="titulo-enderecos" className="quadro__titulo">
                Endereços IP<span className="quadro__contagem">{dados.enderecos.length}</span>
              </h2>
              <span className="quadro__nota">Clique no IP para ver a ficha</span>
            </div>
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">IP</th>
                    <th scope="col">Hostname</th>
                    <th scope="col">Sub-rede</th>
                    {variasVrfs && <th scope="col">VRF</th>}
                    <th scope="col">Status</th>
                    <th scope="col">Responsável</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.enderecos.map((ip) => {
                    const estaAberto = ip.id === idAberto
                    return (
                      <Fragment key={ip.id}>
                        <tr className={estaAberto ? 'linha--selecionada' : undefined}>
                          <td>
                            <button
                              type="button"
                              className="botao-link valor-mono"
                              onClick={() => alternar(ip.id)}
                              aria-expanded={estaAberto}
                            >
                              <Destaque texto={ip.endereco} termo={termo} />
                            </button>
                          </td>
                          <td>
                            {ip.hostname
                              ? <Destaque texto={ip.hostname} termo={termo} />
                              : <span className="texto-suave">sem hostname</span>}
                            {novidades.ehNovo(ip) && <span className="selo selo--descoberto">Descoberto</span>}
                          </td>
                          <td>
                            <Link to={`/sub-redes/${ip.subRedeId}?ip=${encodeURIComponent(ip.endereco)}`} className="cidr">
                              {ip.subRedeCidr}
                            </Link>
                          </td>
                          {variasVrfs && <td>{ip.vrfNome}</td>}
                          <td>
                            <SeloStatus status={ip.status} />
                            {ip.gateway && <span className="selo selo--gateway">Gateway</span>}
                          </td>
                          <td>{ip.responsavel ?? '—'}</td>
                        </tr>
                        {estaAberto && (
                          <tr className="linha-ficha">
                            <td colSpan={colunas}>
                              <FichaIp
                                key={ip.endereco}
                                endereco={ip.endereco}
                                aoFechar={() => setAberto(null)}
                                aoAlterar={busca.recarregar}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      })()}

      {dados && dados.subRedes.length > 0 && (() => {
        const variasVrfs = new Set(dados.subRedes.map((s) => s.vrfId)).size > 1
        return (
          <section className="quadro" aria-labelledby="titulo-subredes">
            <div className="quadro__cabecalho">
              <h2 id="titulo-subredes" className="quadro__titulo">
                Sub-redes<span className="quadro__contagem">{dados.subRedes.length}</span>
              </h2>
            </div>
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">Domínio</th>
                    {variasVrfs && <th scope="col">VRF</th>}
                    <th scope="col">Ocupação</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.subRedes.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link to={`/sub-redes/${s.id}`} className="cidr"><Destaque texto={s.cidr} termo={termo} /></Link>
                      </td>
                      <td className="celula-descricao">
                        {s.descricao ? <Destaque texto={s.descricao} termo={termo} /> : '—'}
                      </td>
                      <td><Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link></td>
                      {variasVrfs && <td>{s.vrfNome}</td>}
                      <td><BarraOcupacao ocupacao={s.ocupacao} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })()}
    </section>
  )
}