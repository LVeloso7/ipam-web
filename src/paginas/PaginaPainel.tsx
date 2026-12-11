import { Link } from 'react-router'
import { api } from '../api/cliente'
import { ORDEM_PENDENCIAS, PENDENCIAS } from '../pendencias'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { useCarregar } from '../useCarregar'

export function PaginaPainel() {
  const resumo = useCarregar(() => api.resumo(), [])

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

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Painel</h1>
          <p className="subtitulo">Redes que pedem atenção e pendências de cadastro.</p>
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

        <section className="quadro quadro--largo" aria-labelledby="titulo-criticas">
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

        <section className="quadro" aria-labelledby="titulo-qualidade">
          <div className="quadro__cabecalho">
            <h2 id="titulo-qualidade" className="quadro__titulo">Pendências</h2>
            <Link to="/pendencias" className="quadro__nota">Ver todas</Link>
          </div>
          {qualidade.erro && <p className="alerta" role="alert">{qualidade.erro}</p>}
          {qualidade.dados && (
            <ul className="indicadores">
              {ORDEM_PENDENCIAS.map((tipo) => {
                const { rotulo, explicacao, campo } = PENDENCIAS[tipo]
                const valor = qualidade.dados![campo]
                return (
                  <li key={tipo} className={valor > 0 ? 'indicador indicador--pendente' : 'indicador'}>
                    <Link to={`/pendencias?tipo=${tipo}`} className="indicador__link">
                      <span className="indicador__valor">{valor.toLocaleString('pt-BR')}</span>
                      <span>
                        <span className="indicador__rotulo">{rotulo}</span>
                        <span className="indicador__explicacao">{explicacao}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </section>
  )
}