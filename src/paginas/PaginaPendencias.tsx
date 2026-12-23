import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { AtivoNaoCadastrado, EnderecoIp, SubRede, TipoPendencia } from '../api/tipos'
import { listaCurta, tempoRelativo, useAgora } from '../atividade'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { DialogoFichaIp } from '../components/DialogoFichaIp'
import { DialogoIp } from '../components/DialogoIp'
import { EsqueletoTabela } from '../components/Esqueleto'
import { SeloDominioVlan } from '../components/SeloDominioVlan'
import { formatarData } from '../formatar'
import { ORDEM_PENDENCIAS, PENDENCIAS, ehTipoPendencia } from '../pendencias'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'

const ATIVIDADE = new Set<TipoPendencia>(['IPS_DESCOBERTOS', 'IPS_NUNCA_VISTOS', 'IPS_SEM_ATIVIDADE'])
const ESTRUTURA = new Set<TipoPendencia>(['SUB_REDES_SEM_GATEWAY', 'SUB_REDES_SEM_VLAN'])

// Editar um IP cadastrado ou cadastrar um IP visto no tráfego: o diálogo é o mesmo.
interface Edicao {
  ip: EnderecoIp | null
  endereco: string | null
  subRede: SubRede
}

export function PaginaPendencias() {
  const { podeOperar } = useSessao()
  const [parametros, setParametros] = useSearchParams()
  const agora = useAgora(60_000)

  // Tudo vem da URL: dá para compartilhar o link de uma lista filtrada.
  const tipoUrl = parametros.get('tipo')
  const tipo: TipoPendencia = ehTipoPendencia(tipoUrl) ? tipoUrl : 'SUB_REDES_SEM_GATEWAY'
  const dominioUrl = Number(parametros.get('dominio'))
  const dominioId = Number.isInteger(dominioUrl) && dominioUrl > 0 ? dominioUrl : null
  const paginaUrl = Number(parametros.get('pagina'))
  const pagina = Number.isInteger(paginaUrl) && paginaUrl > 0 ? paginaUrl : 0

  const dominios = useCarregar(() => api.listarDominios(), [])
  const qualidade = useCarregar(() => api.qualidade(), [])
  const pendencias = useCarregar(
    () => api.listarPendencias(tipo, dominioId, pagina),
    [tipo, dominioId, pagina],
  )

  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [ficha, setFicha] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [filtroDominio, setFiltroDominio] = useState('')

  const dominiosVisiveis = useMemo(() => {
    const busca = filtroDominio.trim().toLocaleLowerCase('pt-BR')
    return (dominios.dados ?? [])
      .filter((d) => d.nome.toLocaleLowerCase('pt-BR').includes(busca))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [dominios.dados, filtroDominio])
  const nomeDominio = dominios.dados?.find((d) => d.id === dominioId)?.nome ?? null

  const info = PENDENCIAS[tipo]
  const dados = pendencias.dados
  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.tamanhoPagina)) : 1
  const total = qualidade.dados
    ? Object.values(qualidade.dados).reduce((soma, valor) => soma + valor, 0)
    : null

  function mudar(novos: Record<string, string | null>) {
    const proximos = new URLSearchParams(parametros)
    for (const [chave, valor] of Object.entries(novos)) {
      if (valor === null) proximos.delete(chave)
      else proximos.set(chave, valor)
    }
    setAviso(null)
    setParametros(proximos)
  }

  function linkTipo(t: TipoPendencia): string {
    const proximos = new URLSearchParams()
    proximos.set('tipo', t)
    if (dominioId !== null) proximos.set('dominio', String(dominioId))
    return `?${proximos}`
  }

  // Trocar de domínio mantém o tipo e volta para a primeira página.
  function linkDominio(id: number | null): string {
    const proximos = new URLSearchParams()
    proximos.set('tipo', tipo)
    if (id !== null) proximos.set('dominio', String(id))
    return `?${proximos}`
  }

  function irPara(p: number) {
    mudar({ pagina: p > 0 ? String(p) : null })
  }

  // O diálogo de IP precisa da sub-rede inteira; busca só quando for usar.
  async function abrirDialogo(subRedeId: number, ip: EnderecoIp | null, endereco: string | null) {
    setErro(null)
    try {
      setEdicao({ ip, endereco, subRede: await api.buscarSubRede(subRedeId) })
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  const editar = (ip: EnderecoIp) => abrirDialogo(ip.subRedeId, ip, null)
  const cadastrar = (ativo: AtivoNaoCadastrado) => abrirDialogo(ativo.subRedeId, null, ativo.endereco)

  function itemMenu(t: TipoPendencia) {
    const valor = qualidade.dados?.[PENDENCIAS[t].campo]
    const ativo = t === tipo
    return (
      <Link
        key={t}
        to={linkTipo(t)}
        className={ativo ? 'menu-pendencias__item menu-pendencias__item--ativo' : 'menu-pendencias__item'}
        aria-current={ativo ? 'page' : undefined}
      >
        <span>{PENDENCIAS[t].rotulo}</span>
        {/* Com filtro de domínio, as contagens gerais enganariam: só a do tipo aberto, vinda da lista. */}
        {dominioId === null && valor !== undefined && (
          <span className={valor > 0 && ESTRUTURA.has(t) ? 'texto-atencao' : 'texto-suave'}>
            {valor.toLocaleString('pt-BR')}
          </span>
        )}
      </Link>
    )
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Pendências</h1>
          <p className="subtitulo">
            {total !== null ? `${total.toLocaleString('pt-BR')} itens para revisar` : 'Itens para revisar'}
          </p>
        </div>
      </div>

      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {erro && <p className="alerta" role="alert">{erro}</p>}

      <div className="grade-lateral">
        <div className="grade-lateral__lado pendencias-lado">
          <nav className="quadro menu-pendencias" aria-label="Tipos de pendência">
            <h2 className="menu-pendencias__grupo">Cadastro</h2>
            {ORDEM_PENDENCIAS.filter((t) => !ATIVIDADE.has(t)).map(itemMenu)}
            <h2 className="menu-pendencias__grupo">Atividade</h2>
            {ORDEM_PENDENCIAS.filter((t) => ATIVIDADE.has(t)).map(itemMenu)}
          </nav>

          <nav className="quadro menu-pendencias" aria-label="Domínio">
            <h2 className="menu-pendencias__grupo">Domínio</h2>
            {(dominios.dados?.length ?? 0) > 8 && (
              <div className="menu-pendencias__filtro">
                <label htmlFor="filtro-dominio-pendencias" className="visualmente-oculto">Filtrar domínios</label>
                <input
                  id="filtro-dominio-pendencias"
                  type="search"
                  className="filtro-tabela"
                  value={filtroDominio}
                  onChange={(e) => setFiltroDominio(e.target.value)}
                  placeholder="Filtrar domínios"
                />
              </div>
            )}
            <div className="menu-pendencias__lista">
              <Link
                to={linkDominio(null)}
                className={dominioId === null ? 'menu-pendencias__item menu-pendencias__item--ativo' : 'menu-pendencias__item'}
                aria-current={dominioId === null ? 'true' : undefined}
              >
                Todos os domínios
              </Link>
              {dominiosVisiveis.map((d) => (
                <Link
                  key={d.id}
                  to={linkDominio(d.id)}
                  className={d.id === dominioId ? 'menu-pendencias__item menu-pendencias__item--ativo' : 'menu-pendencias__item'}
                  aria-current={d.id === dominioId ? 'true' : undefined}
                  title={d.nome}
                >
                  <span className="menu-pendencias__nome">{d.nome}</span>
                </Link>
              ))}
              {dominios.dados && dominiosVisiveis.length === 0 && (
                <p className="menu-pendencias__vazio">Nenhum domínio encontrado.</p>
              )}
            </div>
          </nav>
        </div>

        <section className="quadro grade-lateral__principal" aria-labelledby="titulo-lista">
          <div className="quadro__cabecalho">
            <h2 id="titulo-lista" className="quadro__titulo">
              {info.rotulo}
              {dados && <span className="quadro__contagem">{dados.total.toLocaleString('pt-BR')}</span>}
              {nomeDominio && <span className="quadro__contagem">em {nomeDominio}</span>}
            </h2>
            {dados && totalPaginas > 1 && (
              <nav className="quadro__ferramentas paginacao-compacta" aria-label="Páginas da lista">
                <button
                  type="button"
                  className="botao-icone"
                  disabled={pagina === 0}
                  onClick={() => irPara(pagina - 1)}
                  aria-label="Página anterior"
                  title="Página anterior"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span>
                  {(pagina * dados.tamanhoPagina + 1).toLocaleString('pt-BR')}–
                  {Math.min((pagina + 1) * dados.tamanhoPagina, dados.total).toLocaleString('pt-BR')} de{' '}
                  {dados.total.toLocaleString('pt-BR')}
                </span>
                <button
                  type="button"
                  className="botao-icone"
                  disabled={pagina + 1 >= totalPaginas}
                  onClick={() => irPara(pagina + 1)}
                  aria-label="Próxima página"
                  title="Próxima página"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
          <p className="nota quadro__mensagem">{info.explicacao}</p>

          {pendencias.erro && <p className="alerta quadro__mensagem" role="alert">{pendencias.erro}</p>}

          {!dados ? (
            <EsqueletoTabela />
          ) : dados.total === 0 ? (
            <p className="vazio quadro__mensagem">Nenhuma pendência deste tipo{dominioId !== null && ' neste domínio'}.</p>
          ) : dados.subRedes.length > 0 ? (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Domínio</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">VLAN</th>
                    <th scope="col">Ocupação</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.subRedes.map((s) => (
                    <tr key={s.id}>
                      <td><Link to={`/sub-redes/${s.id}`} className="cidr">{s.cidr}</Link></td>
                      <td><Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link></td>
                      <td className="celula-descricao">{s.descricao ?? '—'}</td>
                      <td>
                        {s.vlanNumero !== null ? `${s.vlanNumero} (${s.vlanNome})` : '—'}
                        <SeloDominioVlan subRede={s} />
                      </td>
                      <td><BarraOcupacao ocupacao={s.ocupacao} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : dados.ativos.length > 0 ? (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Endereço</th>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Visto por último</th>
                    <th scope="col" className="celula-numero">Sessões</th>
                    <th scope="col">MAC</th>
                    <th scope="col">Tipo de dispositivo</th>
                    {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {dados.ativos.map((a) => (
                    <tr key={a.endereco}>
                      <td>
                        <button type="button" className="botao-link valor-mono" onClick={() => setFicha(a.endereco)}>
                          {a.endereco}
                        </button>
                      </td>
                      <td><Link to={`/sub-redes/${a.subRedeId}`} className="cidr">{a.subRedeCidr}</Link></td>
                      <td title={formatarData(a.ultimoVisto)}>{tempoRelativo(a.ultimoVisto, agora)}</td>
                      <td className="celula-numero">{a.sessoes.toLocaleString('pt-BR')}</td>
                      <td className="valor-mono" title={a.macs.join(', ') || undefined}>{listaCurta(a.macs)}</td>
                      <td title={a.tiposDispositivo.join(', ') || undefined}>{listaCurta(a.tiposDispositivo)}</td>
                      {podeOperar && (
                        <td className="celula-acoes">
                          <button type="button" className="botao botao--sutil" onClick={() => cadastrar(a)}>
                            <Plus size={16} aria-hidden="true" />
                            Cadastrar
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">IP</th>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Hostname</th>
                    <th scope="col">Responsável</th>
                    <th scope="col">Descrição</th>
                    {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {dados.ips.map((ip) => (
                    <tr key={ip.id}>
                      <td>
                        <button type="button" className="botao-link valor-mono" onClick={() => setFicha(ip.endereco)}>
                          {ip.endereco}
                        </button>
                      </td>
                      <td>
                        <Link to={`/sub-redes/${ip.subRedeId}?ip=${encodeURIComponent(ip.endereco)}`} className="cidr">
                          {ip.subRedeCidr}
                        </Link>
                      </td>
                      <td>{ip.hostname ?? <span className="texto-suave">sem hostname</span>}</td>
                      <td>{ip.responsavel ?? '—'}</td>
                      <td className="celula-descricao">{ip.descricao ?? '—'}</td>
                      {podeOperar && (
                        <td className="celula-acoes">
                          <button
                            type="button"
                            className="botao-icone"
                            onClick={() => editar(ip)}
                            aria-label={`Editar ${ip.endereco}`}
                            title="Editar"
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {dados && totalPaginas > 1 && (
            <nav className="paginacao quadro__rodape" aria-label="Paginação">
              <button
                type="button"
                className="botao botao--sutil"
                disabled={pagina === 0}
                onClick={() => mudar({ pagina: pagina - 1 > 0 ? String(pagina - 1) : null })}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Anterior
              </button>
              <span className="paginacao__posicao">Página {pagina + 1} de {totalPaginas}</span>
              <button
                type="button"
                className="botao botao--sutil"
                disabled={pagina + 1 >= totalPaginas}
                onClick={() => mudar({ pagina: String(pagina + 1) })}
              >
                Próxima
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>
      </div>

      {ficha && (
        <DialogoFichaIp
          key={ficha}
          endereco={ficha}
          aoFechar={() => setFicha(null)}
          aoAlterar={() => {
            pendencias.recarregar()
            qualidade.recarregar()
          }}
        />
      )}

      {edicao && (
        <DialogoIp
          aberto
          subRede={edicao.subRede}
          ip={edicao.ip}
          enderecoSugerido={edicao.endereco}
          aoFechar={() => setEdicao(null)}
          aoSalvar={(salvo) => {
            setEdicao(null)
            setAviso(edicao.ip ? `O IP ${salvo.endereco} foi atualizado.` : `O IP ${salvo.endereco} foi cadastrado.`)
            pendencias.recarregar()
            qualidade.recarregar()
          }}
        />
      )}
    </section>
  )
}