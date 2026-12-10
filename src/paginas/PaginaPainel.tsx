import { Link } from 'react-router'
import { api } from '../api/cliente'
import type { Qualidade } from '../api/tipos'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { useCarregar } from '../useCarregar'

const ITENS_QUALIDADE: { chave: keyof Qualidade; rotulo: string; explicacao: string }[] = [
  {
    chave: 'subRedesSemGateway',
    rotulo: 'Sub-redes sem gateway',
    explicacao: 'Não contam links /30, /31 nem endereços de host.',
  },
  {
    chave: 'subRedesSemVlan',
    rotulo: 'Sub-redes sem VLAN',
    explicacao: 'Sem a VLAN, não dá para saber em que segmento físico a rede está.',
  },
  {
    chave: 'ipsSemHostname',
    rotulo: 'IPs sem hostname',
    explicacao: 'Endereços em uso sem identificação do equipamento.',
  },
  {
    chave: 'ipsSemResponsavel',
    rotulo: 'IPs sem responsável',
    explicacao: 'Ninguém a quem perguntar se o endereço ainda é usado.',
  },
  {
    chave: 'ipsParaRevisar',
    rotulo: 'Registros importados para revisar',
    explicacao: 'Hostnames do phpIPAM fora do padrão, guardados na descrição.',
  },
]

export function PaginaPainel() {
  const resumo = useCarregar(() => api.resumo(), [])
  const dominios = useCarregar(() => api.ocupacaoPorDominio(), [])
  const qualidade = useCarregar(() => api.qualidade(), [])
  const criticas = useCarregar(() => api.listarCriticas(), [])

  const cartoes = resumo.dados
    ? [
        { rotulo: 'Domínios', valor: resumo.dados.dominios },
        { rotulo: 'Sub-redes', valor: resumo.dados.subRedes },
        { rotulo: 'Endereços IP', valor: resumo.dados.enderecosIp },
        { rotulo: 'VLANs', valor: resumo.dados.vlans },
      ]
    : []

  // Os mais ocupados primeiro: é o que pede atenção.
  const porOcupacao = [...(dominios.dados ?? [])]
    .sort((a, b) => b.ocupacao.percentual - a.ocupacao.percentual)

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Painel</h1>
          <p className="subtitulo">Capacidade e qualidade do endereçamento cadastrado.</p>
        </div>
      </div>

      {resumo.erro && <p className="alerta" role="alert">{resumo.erro}</p>}

      <dl className="cartoes">
        {cartoes.map(({ rotulo, valor }) => (
          <div key={rotulo} className="cartao">
            <dt>{rotulo}</dt>
            <dd>{valor.toLocaleString('pt-BR')}</dd>
          </div>
        ))}
      </dl>

      <div className="painel-grade">
        <section className="quadro quadro--largo" aria-labelledby="titulo-ocupacao">
          <div className="quadro__cabecalho">
            <h2 id="titulo-ocupacao" className="quadro__titulo">Ocupação por domínio</h2>
            <span className="quadro__nota">Somente IPv4</span>
          </div>
          {dominios.erro && <p className="alerta" role="alert">{dominios.erro}</p>}
          {dominios.dados && (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Domínio</th>
                    <th scope="col" className="numerico">Sub-redes</th>
                    <th scope="col" className="numerico">IPs</th>
                    <th scope="col">Ocupação</th>
                  </tr>
                </thead>
                <tbody>
                  {porOcupacao.map((d) => (
                    <tr key={d.dominioId}>
                      <td><Link to={`/dominios/${d.dominioId}`}>{d.nome}</Link></td>
                      <td className="numerico">{d.subRedes.toLocaleString('pt-BR')}</td>
                      <td className="numerico">{d.enderecosIp.toLocaleString('pt-BR')}</td>
                      <td>
                        {d.ocupacao.total === '0'
                          ? <span className="vazio">Sem sub-redes IPv4</span>
                          : <BarraOcupacao ocupacao={d.ocupacao} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="quadro" aria-labelledby="titulo-qualidade">
          <div className="quadro__cabecalho">
            <h2 id="titulo-qualidade" className="quadro__titulo">Qualidade dos dados</h2>
          </div>
          {qualidade.erro && <p className="alerta" role="alert">{qualidade.erro}</p>}
          {qualidade.dados && (
            <ul className="indicadores">
              {ITENS_QUALIDADE.map(({ chave, rotulo, explicacao }) => {
                const valor = qualidade.dados![chave]
                return (
                  <li key={chave} className={valor > 0 ? 'indicador indicador--pendente' : 'indicador'}>
                    <span className="indicador__valor">{valor.toLocaleString('pt-BR')}</span>
                    <span>
                      <span className="indicador__rotulo">{rotulo}</span>
                      <span className="indicador__explicacao">{explicacao}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="quadro" aria-labelledby="titulo-criticas">
        <div className="quadro__cabecalho">
          <h2 id="titulo-criticas" className="quadro__titulo">Sub-redes acima de 85% de ocupação</h2>
          {criticas.dados && (
            <span className="quadro__nota">{criticas.dados.length.toLocaleString('pt-BR')} sub-redes</span>
          )}
        </div>

        {criticas.erro && <p className="alerta" role="alert">{criticas.erro}</p>}
        {criticas.dados && criticas.dados.length === 0 && (
          <p className="vazio">Nenhuma sub-rede acima do limite no momento.</p>
        )}

        {criticas.dados && criticas.dados.length > 0 && (
          <div className="tabela-rolagem tabela-rolagem--embutida">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Sub-rede</th>
                  <th scope="col">Domínio</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Ocupação</th>
                </tr>
              </thead>
              <tbody>
                {criticas.dados.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/sub-redes/${s.id}`} className="cidr">
                        <Cidr cidr={s.cidr} />
                      </Link>
                    </td>
                    <td><Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link></td>
                    <td>{s.descricao ?? '—'}</td>
                    <td><BarraOcupacao ocupacao={s.ocupacao} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}