import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Check, Copy, LocateFixed, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { EnderecoIp, Ocupacao, PreviaExclusaoSubRede, ProximoIp } from '../api/tipos'
import { ehMonitoravel, tempoRelativo, useAgora } from '../atividade'
import { useAtualizacaoAtividade } from '../useAtualizacaoAtividade'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { DialogoConfirmacao } from '../components/DialogoConfirmacao'
import { DialogoExclusao } from '../components/DialogoExclusao'
import { DialogoIp } from '../components/DialogoIp'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { FichaIp } from '../components/FichaIp'
import { useDefinirDominioAtual, useRecarregarDominios } from '../contextoLayout'
import { MapaEnderecos } from '../components/MapaEnderecos'
import { SeloDominioVlan } from '../components/SeloDominioVlan'
import { SeloStatus } from '../components/SeloStatus'
import { formatarData } from '../formatar'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { useNovidades } from '../novidades'

interface EstadoDialogoIp {
  aberto: boolean
  ip: EnderecoIp | null
  endereco: string | null
}

const DIALOGO_FECHADO: EstadoDialogoIp = { aberto: false, ip: null, endereco: null }

function livres(ocupacao: Ocupacao): string {
  const restantes = BigInt(ocupacao.total) - BigInt(ocupacao.ocupados)
  return `${(restantes > 0n ? restantes : 0n).toLocaleString('pt-BR')} de ${BigInt(ocupacao.total).toLocaleString('pt-BR')}`
}

export function PaginaSubRede() {
  const { podeOperar, podeAdministrar } = useSessao()
  const navegar = useNavigate()
  const recarregarDominios = useRecarregarDominios()
  const { subRedeId } = useParams()
  const id = Number(subRedeId)

  // O IP com a ficha aberta fica na URL: dá para compartilhar o link da ficha.
  const [parametros, setParametros] = useSearchParams()
  const selecionado = parametros.get('ip')
  function selecionar(endereco: string | null) {
    const proximos = new URLSearchParams(parametros)
    if (endereco) proximos.set('ip', endereco)
    else proximos.delete('ip')
    setParametros(proximos, { replace: true })
  }

  const subRede = useCarregar(() => api.buscarSubRede(id), [id])
  useDefinirDominioAtual(subRede.dados?.dominioId)

  const ips = useCarregar(() => api.listarIpsDaSubRede(id), [id])
  const novidades = useNovidades(id, ips.dados ?? null)
  const filhas = useCarregar(() => api.listarFilhas(id), [id])
  const atividade = useCarregar(() => api.atividadeDaSubRede(id), [id])
  const agora = useAgora(60_000)

  // Endereço → atividade, para preencher as colunas da tabela sem buscar um a um.
  const vistos = useMemo(
    () => new Map((atividade.dados?.ips ?? []).map((a) => [a.endereco, a])),
    [atividade.dados],
  )
  const haColeta = atividade.dados?.ultimaColeta != null
  const enderecosVistos = useMemo(() => (haColeta ? new Set(vistos.keys()) : null), [haColeta, vistos])

  const paiId = subRede.dados?.paiId ?? null
  const pai = useCarregar(
    () => (paiId !== null ? api.buscarSubRede(paiId) : Promise.resolve(null)),
    [paiId],
  )

  const [proximo, setProximo] = useState<ProximoIp | null>(null)
  const [erroProximo, setErroProximo] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [filtro, setFiltro] = useState('')
  const [dialogoIp, setDialogoIp] = useState<EstadoDialogoIp>(DIALOGO_FECHADO)
  const [exclusao, setExclusao] = useState<EnderecoIp | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erroIps, setErroIps] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [previa, setPrevia] = useState<PreviaExclusaoSubRede | null>(null)

  // "Atualizar": recarrega tudo e, quando possível, consulta o FortiAnalyzer para esta sub-rede.
  const atualizacao = useAtualizacaoAtividade(id, subRede.dados?.cidr ?? null, atividade.dados ?? null, recarregarTudo)

  const ipsFiltrados = useMemo(() => {
    const lista = ips.dados ?? []
    const termo = filtro.trim().toLowerCase()
    if (!termo) return lista
    return lista.filter((ip) =>
      [ip.endereco, ip.hostname, ip.mac, ip.descricao, ip.responsavel]
        .some((valor) => valor?.toLowerCase().includes(termo)))
  }, [ips.dados, filtro])

  const gateway = ips.dados?.find((ip) => ip.gateway) ?? null

  async function sugerirProximo() {
    setErroProximo(null)
    setCopiado(false)
    try {
      setProximo(await api.proximoIpLivre(id))
    } catch (e) {
      setProximo(null)
      setErroProximo(mensagemDeErro(e))
    }
  }

  async function copiar(endereco: string) {
    try {
      await navigator.clipboard.writeText(endereco)
      setCopiado(true)
    } catch {
      setErroProximo('Não foi possível copiar. Selecione o endereço e copie manualmente.')
    }
  }

  function recarregarTudo() {
    subRede.recarregar()
    ips.recarregar()
    filhas.recarregar()
    atividade.recarregar()
  }

  function aposSalvar(salvo: EnderecoIp, eraEdicao: boolean) {
    setDialogoIp(DIALOGO_FECHADO)
    setProximo(null)
    setErroIps(null)
    if (!eraEdicao && salvo.subRedeId !== id) {
      setAviso(`O IP ${salvo.endereco} foi cadastrado na sub-rede ${salvo.subRedeCidr}, a mais específica que o contém.`)
    } else {
      setAviso(eraEdicao ? `O IP ${salvo.endereco} foi atualizado.` : `O IP ${salvo.endereco} foi cadastrado.`)
      if (!eraEdicao) selecionar(salvo.endereco)
    }
    ips.recarregar()
    subRede.recarregar()
  }

  async function excluirIp() {
    if (!exclusao) return
    try {
      await api.excluirIp(exclusao.id)
      setAviso(`O IP ${exclusao.endereco} foi excluído.`)
      if (selecionado === exclusao.endereco) selecionar(null)
      ips.recarregar()
      subRede.recarregar()
    } catch (e) {
      setErroIps(mensagemDeErro(e))
    } finally {
      setExclusao(null)
    }
  }

  // Visto por último e sessões. "Nunca visto" só quando a coleta procura esse IP:
  // gateway, reservado, IPv6 e IPs fora das faixas coletadas ficam com "—".
  function celulasAtividade(ip: EnderecoIp) {
    const visto = vistos.get(ip.endereco)
    if (visto) {
      return (
        <>
          <td className="celula-data" title={formatarData(visto.ultimoVisto)}>
            {tempoRelativo(visto.ultimoVisto, agora)}
          </td>
          <td className="celula-numero">{visto.sessoes.toLocaleString('pt-BR')}</td>
        </>
      )
    }
    return (
      <>
        <td>{haColeta && ehMonitoravel(ip) ? <span className="selo selo--nunca">Nunca visto</span> : '—'}</td>
        <td className="celula-numero">—</td>
      </>
    )
  }

  function textoUltimaColeta(): string {
    const dados = atividade.dados
    if (!dados) return '—'
    const ultima = dados.ultimaColeta
    if (!ultima) return dados.coletaHabilitada ? 'Nenhuma coleta concluída' : 'Coleta desligada'
    return `Coleta ${tempoRelativo(ultima.concluidaEm ?? ultima.iniciadaEm, agora)}`
  }

  async function abrirExclusao() {
    setPrevia(null)
    setExcluindo(true)
    try {
      setPrevia(await api.previaExclusaoSubRede(id))
    } catch (e) {
      setExcluindo(false)
      setErroIps(mensagemDeErro(e))
    }
  }

  if (subRede.erro) return <p className="alerta" role="alert">{subRede.erro}</p>
  if (!subRede.dados) {
    return (
      <>
        <EsqueletoTitulo />
        <EsqueletoTabela linhas={4} colunas={4} />
      </>
    )
  }

  const s = subRede.dados
  const proximoDestaSubRede = proximo?.subRedeId === id ? proximo : null
  const enderecosEmFilhas = (filhas.dados ?? []).reduce((soma, filha) => soma + BigInt(filha.ocupacao.total), 0n)

  return (
    <section>
      <nav className="migalhas" aria-label="Localização">
        <Link to="/dominios">Domínios</Link>
        <span aria-hidden="true">›</span>
        <Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link>
        {s.paiId !== null && (
          <>
            <span aria-hidden="true">›</span>
            <Link to={`/sub-redes/${s.paiId}`}>
              {pai.dados ? <Cidr cidr={pai.dados.cidr} /> : 'Sub-rede superior'}
            </Link>
          </>
        )}
        <span aria-hidden="true">›</span>
        <span aria-current="page"><Cidr cidr={s.cidr} /></span>
      </nav>

      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo titulo--cidr"><Cidr cidr={s.cidr} /></h1>
          <p className="subtitulo">{s.descricao ?? 'Sem descrição'}</p>
        </div>
        <div className="comandos__grupo">
          <button
            type="button"
            className="botao botao--sutil"
            onClick={atualizacao.atualizar}
            disabled={atualizacao.ocupado}
            title={atividade.dados?.coletaHabilitada
              ? 'Recarrega os dados e consulta o FortiAnalyzer para esta sub-rede'
              : 'Recarrega os dados'}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {atualizacao.ocupado ? 'Atualizando...' : 'Atualizar atividade'}
          </button>
          <button type="button" className="botao botao--sutil" onClick={sugerirProximo}>
            <LocateFixed size={16} aria-hidden="true" />
            Próximo IP livre
          </button>
          {podeAdministrar && (
            <button type="button" className="botao botao--sutil botao--sutil-perigo" onClick={abrirExclusao}>
              <Trash2 size={16} aria-hidden="true" />
              Excluir sub-rede
            </button>
          )}
          {podeOperar && (
            <button type="button" className="botao" onClick={() => setDialogoIp({ aberto: true, ip: null, endereco: null })}>
              <Plus size={16} aria-hidden="true" />
              Cadastrar IP
            </button>
          )}
        </div>
      </div>

      {proximoDestaSubRede && (
        <div className="mensagem" role="status">
          <span>
            Próximo IP livre:{' '}
            <output key={proximoDestaSubRede.endereco} className="mensagem__destaque">
              {proximoDestaSubRede.endereco}
            </output>
          </span>
          <button type="button" className="botao botao--sutil" onClick={() => copiar(proximoDestaSubRede.endereco)}>
            {copiado ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
          {podeOperar && (
            <button
              type="button"
              className="botao botao--sutil"
              onClick={() => setDialogoIp({ aberto: true, ip: null, endereco: proximoDestaSubRede.endereco })}
            >
              <Plus size={16} aria-hidden="true" />
              Cadastrar este IP
            </button>
          )}
        </div>
      )}
      {erroProximo && <p className="alerta" role="alert">{erroProximo}</p>}
      {atualizacao.mensagem && <p className="aviso" role="status">{atualizacao.mensagem}</p>}
      {atualizacao.erro && <p className="alerta" role="alert">{atualizacao.erro}</p>}

      <dl className="resumo-geral resumo-geral--compacto">
        <div className="resumo-geral__item">
          <dt>VLAN</dt>
          <dd>
            {s.vlanNumero !== null ? `${s.vlanNumero}, ${s.vlanNome}` : 'Não informada'}
            <SeloDominioVlan subRede={s} />
          </dd>
        </div>
        <div className="resumo-geral__item">
          <dt>Gateway</dt>
          <dd className={gateway ? 'valor-mono' : undefined}>{gateway ? gateway.endereco : 'Não definido'}</dd>
        </div>
        <div className="resumo-geral__item resumo-geral__item--largo">
          <dt>Ocupação</dt>
          <dd><BarraOcupacao ocupacao={s.ocupacao} /></dd>
        </div>
        <div className="resumo-geral__item">
          <dt>Livres</dt>
          <dd>{livres(s.ocupacao)}</dd>
        </div>
        <div className="resumo-geral__item">
          <dt>Atividade</dt>
          <dd>{textoUltimaColeta()}</dd>
        </div>
        <div className="resumo-geral__item">
          <dt>Cadastrada</dt>
          <dd title={`por ${s.criadoPor}`}>{formatarData(s.criadoEm)}</dd>
        </div>
      </dl>
      {enderecosEmFilhas > 0n && (
        <p className="nota resumo-geral__nota">
          A ocupação inclui {enderecosEmFilhas.toLocaleString('pt-BR')} endereços alocados às sub-redes contidas.
        </p>
      )}

      <div className="subrede-grade">
        <div className="subrede-grade__principal">
          <section className="quadro" aria-labelledby="titulo-mapa">
            <div className="quadro__cabecalho">
              <h2 id="titulo-mapa" className="quadro__titulo">Mapa de endereços</h2>
            </div>
            <div className="quadro__corpo">
              {ips.dados && filhas.dados && novidades.ehNovo ? (
                <MapaEnderecos
                  key={s.id}
                  subRede={s}
                  ips={ips.dados}
                  filhas={filhas.dados}
                  selecionado={selecionado}
                  vistos={enderecosVistos}
                  somenteLeitura={!podeOperar}
                  aoCadastrar={(endereco) => setDialogoIp({ aberto: true, ip: null, endereco })}
                  aoSelecionar={(ip) => selecionar(ip.endereco)}
                  ehNovo={novidades.ehNovo}
                />
              ) : (
                <EsqueletoTabela linhas={3} colunas={8} />
              )}
            </div>
          </section>

          {filhas.dados && filhas.dados.length > 0 && (
            <section className="quadro" aria-labelledby="titulo-filhas">
              <div className="quadro__cabecalho">
                <h2 id="titulo-filhas" className="quadro__titulo">
                  Sub-redes contidas<span className="quadro__contagem">{filhas.dados.length}</span>
                </h2>
              </div>
              <div className="tabela-rolagem tabela-rolagem--embutida">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Sub-rede</th>
                      <th scope="col">Descrição</th>
                      <th scope="col">Ocupação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filhas.dados.map((filha) => (
                      <tr key={filha.id}>
                        <td><Link to={`/sub-redes/${filha.id}`} className="cidr"><Cidr cidr={filha.cidr} /></Link></td>
                        <td>{filha.descricao ?? '—'}</td>
                        <td><BarraOcupacao ocupacao={filha.ocupacao} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="quadro" aria-labelledby="titulo-ips">
            <div className="quadro__cabecalho">
              <h2 id="titulo-ips" className="quadro__titulo">
                Endereços IP
                {ips.dados && <span className="quadro__contagem">{ips.dados.length.toLocaleString('pt-BR')} cadastrados</span>}
              </h2>
              {ips.dados && ips.dados.length > 0 && (
                <div className="quadro__ferramentas">
                  <label htmlFor="filtro-ips" className="visualmente-oculto">Filtrar endereços</label>
                  <input
                    id="filtro-ips"
                    type="search"
                    className="filtro-tabela"
                    value={filtro}
                    onChange={(e) => setFiltro(e.target.value)}
                    placeholder="Filtrar por endereço, hostname, MAC..."
                  />
                </div>
              )}
            </div>

            {aviso && <p className="aviso quadro__mensagem" role="status">{aviso}</p>}
            {erroIps && <p className="alerta quadro__mensagem" role="alert">{erroIps}</p>}
            {ips.erro && <p className="alerta quadro__mensagem" role="alert">{ips.erro}</p>}

            {ips.dados && ips.dados.length === 0 && (
              <p className="vazio quadro__mensagem">
                Nenhum endereço cadastrado diretamente nesta sub-rede.{podeOperar && ' Use "Cadastrar IP" para o primeiro.'}
              </p>
            )}
            {ips.dados && ips.dados.length > 0 && ipsFiltrados.length === 0 && (
              <p className="vazio quadro__mensagem">Nenhum endereço corresponde ao filtro "{filtro}".</p>
            )}

            {ipsFiltrados.length > 0 && (
              <div className="tabela-rolagem tabela-rolagem--embutida">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">IP</th>
                      <th scope="col">Hostname</th>
                      <th scope="col">Status</th>
                      <th scope="col">MAC</th>
                      <th scope="col">Responsável</th>
                      <th scope="col">Visto por último</th>
                      <th scope="col" className="celula-numero">Sessões</th>
                      {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {ipsFiltrados.map((ip) => (
                      <tr key={ip.id} className={ip.endereco === selecionado ? 'linha--selecionada' : undefined}>
                        <td>
                          <button
                            type="button"
                            className="botao-link valor-mono"
                            onClick={() => selecionar(ip.endereco)}
                            aria-current={ip.endereco === selecionado ? 'true' : undefined}
                          >
                            {ip.endereco}
                          </button>
                        </td>
                        <td>
                          {ip.hostname ?? <span className="texto-suave">sem hostname</span>}
                          {novidades.ehNovo(ip) && (
                            <span
                              className="selo selo--descoberto"
                              title="Cadastrado pela coleta desde a sua última visita."
                            >
                              Descoberto
                            </span>
                          )}
                        </td>
                        <td>
                          <SeloStatus status={ip.status} />
                          {ip.gateway && <span className="selo selo--gateway">Gateway</span>}
                        </td>
                        <td className="valor-mono">{ip.mac ?? '—'}</td>
                        <td>{ip.responsavel ?? '—'}</td>
                        {celulasAtividade(ip)}
                        {podeOperar && (
                          <td className="celula-acoes">
                            <button
                              type="button"
                              className="botao-icone"
                              onClick={() => setDialogoIp({ aberto: true, ip, endereco: null })}
                              aria-label={`Editar ${ip.endereco}`}
                              title="Editar"
                            >
                              <Pencil size={16} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="botao-icone"
                              onClick={() => setExclusao(ip)}
                              aria-label={`Excluir ${ip.endereco}`}
                              title="Excluir"
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {selecionado && (
          <aside className="subrede-grade__ficha" aria-label={`Ficha do IP ${selecionado}`}>
            <FichaIp
              key={selecionado}
              endereco={selecionado}
              emPainel
              aoFechar={() => selecionar(null)}
              aoAlterar={recarregarTudo}
            />
          </aside>
        )}
      </div>

      <DialogoIp
        aberto={dialogoIp.aberto}
        subRede={s}
        ip={dialogoIp.ip}
        enderecoSugerido={dialogoIp.endereco}
        aoFechar={() => setDialogoIp(DIALOGO_FECHADO)}
        aoSalvar={(salvo) => aposSalvar(salvo, dialogoIp.ip !== null)}
      />

      <DialogoConfirmacao
        aberto={exclusao !== null}
        titulo="Excluir endereço IP"
        mensagem={
          exclusao
            ? `O IP ${exclusao.endereco}${exclusao.hostname ? ` (${exclusao.hostname})` : ''} será excluído e o endereço ficará livre.`
            : ''
        }
        rotuloConfirmar="Excluir IP"
        aoConfirmar={excluirIp}
        aoFechar={() => setExclusao(null)}
      />

      {excluindo && (
        <DialogoExclusao
          titulo={`Excluir a sub-rede ${s.cidr}`}
          textoConfirmacao={s.cidr}
          carregando={previa === null}
          bloqueio={previa?.bloqueio ?? null}
          consequencias={previa && (
            <ul className="exclusao__lista">
              <li>
                {previa.ips === 0
                  ? 'Nenhum endereço IP cadastrado nela.'
                  : `${previa.ips.toLocaleString('pt-BR')} endereço(s) IP cadastrado(s).`}
              </li>
              {previa.filhas > 0 && (
                <li>
                  {previa.filhas} sub-rede(s) contida(s) passam para{' '}
                  {previa.destinoFilhas ?? 'o topo da hierarquia'}.
                </li>
              )}
              <li>A exclusão fica registrada no histórico, com o seu usuário.</li>
            </ul>
          )}
          excluir={async (motivo) => {
            await api.excluirSubRede(s.id, motivo)
            recarregarDominios()
            navegar(`/dominios/${s.dominioId}`)
          }}
          aoFechar={() => setExcluindo(false)}
        />
      )}
    </section>
  )
}