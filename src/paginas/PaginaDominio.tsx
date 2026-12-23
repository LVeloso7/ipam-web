import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { Ocupacao, PreviaExclusaoDominio } from '../api/tipos'
import { achatar, montarArvore } from '../arvore'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { textoPercentual } from '../ocupacao'
import { Cidr } from '../components/Cidr'
import { ConectorArvore } from '../components/ConectorArvore'
import { DialogoExclusao } from '../components/DialogoExclusao'
import { DialogoNovaSubRede } from '../components/DialogoNovaSubRede'
import { DialogoNovoDominio } from '../components/DialogoNovoDominio'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { useRecarregarDominios } from '../contextoLayout'
import { SeloDominioVlan } from '../components/SeloDominioVlan'
import { VlansDoDominio } from '../components/VlansDoDominio'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { BotaoFavorito } from '../components/BotaoFavorito'

const fmt = (n: number) => n.toLocaleString('pt-BR')

function emUso(ocupacao: Ocupacao): string {
  return `${BigInt(ocupacao.ocupados).toLocaleString('pt-BR')} de ${BigInt(ocupacao.total).toLocaleString('pt-BR')}`
}

export function PaginaDominio() {
  const { dominioId } = useParams()
  const id = Number(dominioId)

  const { podeOperar, podeAdministrar } = useSessao()
  const navegar = useNavigate()
  const recarregarDominios = useRecarregarDominios()

  const dominio = useCarregar(() => api.buscarDominio(id), [id])
  const subRedes = useCarregar(() => api.listarSubRedesDaDominio(id), [id])
  // Números do resumo e o mapa: a mesma resposta da grade de domínios.
  const ocupacoes = useCarregar(() => api.ocupacaoPorDominio(), [id])
  const info = ocupacoes.dados?.find((d) => d.dominioId === id) ?? null

  const [novaSubRedeAberta, setNovaSubRedeAberta] = useState(false)
  const [editandoDominio, setEditandoDominio] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [previa, setPrevia] = useState<PreviaExclusaoDominio | null>(null)
  const [erroExclusao, setErroExclusao] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  // O filtro pertence ao domínio em que foi digitado: ao trocar de domínio, começa vazio.
  const [filtro, setFiltro] = useState({ dominioId: id, texto: '' })
  const textoFiltro = filtro.dominioId === id ? filtro.texto : ''
  const termo = textoFiltro.trim().toLowerCase()

  const linhas = useMemo(
    () => (subRedes.dados ? achatar(montarArvore(subRedes.dados)) : []),
    [subRedes.dados],
  )

  // Com filtro, a árvore vira uma lista simples: os conectores perderiam o sentido.
  const visiveis = useMemo(() => {
    if (!termo) return linhas
    return linhas.filter(({ subRede }) =>
      [subRede.cidr, subRede.descricao, subRede.vlanNome, subRede.vlanNumero?.toString()]
        .some((valor) => valor?.toLowerCase().includes(termo)))
  }, [linhas, termo])

  const variasVrfs = new Set(subRedes.dados?.map((s) => s.vrfId)).size > 1
  const vrfSugeridaId = subRedes.dados?.[0]?.vrfId ?? null

  function atualizarPagina() {
    dominio.recarregar()
    subRedes.recarregar()
    ocupacoes.recarregar()
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    setAviso(`Dados atualizados às ${hora}.`)
  }

  async function abrirExclusao() {
    setPrevia(null)
    setErroExclusao(null)
    setExcluindo(true)
    try {
      setPrevia(await api.previaExclusaoDominio(id))
    } catch (e) {
      setExcluindo(false)
      setErroExclusao(mensagemDeErro(e))
    }
  }

  if (dominio.erro) return <p className="alerta" role="alert">{dominio.erro}</p>
  if (!dominio.dados) {
    return (
      <>
        <EsqueletoTitulo />
        <EsqueletoTabela />
      </>
    )
  }

  const d = dominio.dados

  return (
    <section>
      <nav className="migalhas" aria-label="Localização">
        <Link to="/dominios">Domínios</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{d.nome}</span>
      </nav>

      <div className="cabecalho-pagina">
        <div>
          <div className="titulo-com-acao">
            <h1 className="titulo">{d.nome}</h1>
            <BotaoFavorito dominioId={d.id} nome={d.nome} />
          </div>
          <p className="subtitulo">{d.descricao ?? 'Sem descrição'}</p>
        </div>
        <div className="comandos__grupo">
          {podeAdministrar && (
            <>
              <button type="button" className="botao botao--sutil" onClick={() => setEditandoDominio(true)}>
                <Pencil size={16} aria-hidden="true" />
                Editar domínio
              </button>
              <button type="button" className="botao botao--sutil botao--sutil-perigo" onClick={abrirExclusao}>
                <Trash2 size={16} aria-hidden="true" />
                Excluir domínio
              </button>
            </>
          )}
          {podeOperar && (
            <button type="button" className="botao" onClick={() => setNovaSubRedeAberta(true)}>
              <Plus size={16} aria-hidden="true" />
              Nova sub-rede
            </button>
          )}
        </div>
      </div>

      {erroExclusao && <p className="alerta" role="alert">{erroExclusao}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {info && (
        <dl className="resumo-geral">
          <div className="resumo-geral__item"><dt>Sub-redes</dt><dd>{fmt(info.subRedes)}</dd></div>
          <div className="resumo-geral__item"><dt>Endereços IP</dt><dd>{fmt(info.enderecosIp)}</dd></div>
          <div className="resumo-geral__item"><dt>VLANs</dt><dd>{fmt(info.vlans)}</dd></div>
          <div className="resumo-geral__item">
            <dt>Ocupação</dt>
            <dd>{textoPercentual(info.ocupacao.percentual, 0)}%</dd>
          </div>
          <div className="resumo-geral__item">
            <dt>Acima de 85%</dt>
            <dd className={info.acimaDe85 > 0 ? 'resumo-geral__alerta' : undefined}>{fmt(info.acimaDe85)}</dd>
          </div>
          <Link to={`/pendencias?dominio=${id}`} className="resumo-geral__item">
            <dt>Pendências</dt>
            <dd className="resumo-geral__link">Ver lista</dd>
          </Link>
        </dl>
      )}

      <div className="dominio-grade">
        <section className="quadro dominio-grade__subredes" aria-labelledby="titulo-subredes">
          <div className="quadro__cabecalho">
            <h2 id="titulo-subredes" className="quadro__titulo">
              Sub-redes
              {subRedes.dados && <span className="quadro__contagem">{fmt(subRedes.dados.length)}</span>}
            </h2>
            <div className="quadro__ferramentas">
              {linhas.length > 0 && (
                <>
                  <label htmlFor="filtro-sub-redes" className="visualmente-oculto">Filtrar sub-redes</label>
                  <input
                    id="filtro-sub-redes"
                    type="search"
                    className="filtro-tabela"
                    value={textoFiltro}
                    onChange={(e) => setFiltro({ dominioId: id, texto: e.target.value })}
                    placeholder="Filtrar por CIDR, descrição ou VLAN"
                  />
                </>
              )}
              <button
                type="button"
                className="botao-icone"
                onClick={atualizarPagina}
                disabled={subRedes.carregando}
                aria-label="Atualizar dados do domínio"
                title="Atualizar"
              >
                <RefreshCw size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          {subRedes.erro && <p className="alerta quadro__mensagem" role="alert">{subRedes.erro}</p>}

          {subRedes.carregando && !subRedes.dados ? (
            <EsqueletoTabela />
          ) : linhas.length === 0 ? (
            <p className="vazio quadro__mensagem">
              Nenhuma sub-rede neste domínio.{podeOperar && ' Use "Nova sub-rede" para cadastrar a primeira.'}
            </p>
          ) : visiveis.length === 0 ? (
            <p className="vazio quadro__mensagem">Nenhuma sub-rede corresponde ao filtro "{textoFiltro}".</p>
          ) : (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">VLAN</th>
                    {variasVrfs && <th scope="col">VRF</th>}
                    <th scope="col">Ocupação</th>
                    <th scope="col" className="celula-numero">IPs em uso</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map(({ subRede, nivel, ultima, continuacoes }) => (
                    <tr key={subRede.id}>
                      <td className="celula-arvore">
                        {!termo && <ConectorArvore nivel={nivel} ultima={ultima} continuacoes={continuacoes} />}
                        <Link
                          to={`/sub-redes/${subRede.id}`}
                          className="cidr"
                          style={{ paddingLeft: termo ? 0 : `${nivel * 1.25}rem` }}
                        >
                          <Cidr cidr={subRede.cidr} />
                        </Link>
                      </td>
                      <td className="celula-descricao">{subRede.descricao ?? '—'}</td>
                      <td>
                        {subRede.vlanNumero !== null ? (
                          <>
                            <span className="vlan__numero">{subRede.vlanNumero}</span>{' '}
                            <span className="vlan__nome">{subRede.vlanNome}</span>
                            <SeloDominioVlan subRede={subRede} />
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      {variasVrfs && <td>{subRede.vrfNome}</td>}
                      <td><BarraOcupacao ocupacao={subRede.ocupacao} /></td>
                      <td className="celula-numero">{emUso(subRede.ocupacao)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <VlansDoDominio
          dominio={d}
          aoAlterar={() => {
            ocupacoes.recarregar()
            subRedes.recarregar()
          }}
        />
      </div>

      <DialogoNovaSubRede
        aberto={novaSubRedeAberta}
        dominio={d}
        vrfSugeridaId={vrfSugeridaId}
        aoFechar={() => setNovaSubRedeAberta(false)}
        aoCriar={() => {
          setNovaSubRedeAberta(false)
          subRedes.recarregar()
          ocupacoes.recarregar()
          recarregarDominios()
        }}
      />
      {editandoDominio && (
        <DialogoNovoDominio
          aberto
          dominio={d}
          aoFechar={() => setEditandoDominio(false)}
          aoCriar={(salvo) => {
            setEditandoDominio(false)
            setAviso(`Domínio salvo como "${salvo.nome}".`)
            dominio.recarregar()
            ocupacoes.recarregar()
            recarregarDominios()   // os atalhos do menu também mostram o nome
          }}
        />
      )}
      {excluindo && (
        <DialogoExclusao
          titulo={`Excluir o domínio ${d.nome}`}
          textoConfirmacao={d.nome}
          carregando={previa === null}
          bloqueio={previa?.bloqueio ?? null}
          consequencias={previa && (
            <>
              <ul className="exclusao__lista">
                <li>
                  {previa.subRedes === 0
                    ? 'Nenhuma sub-rede.'
                    : `${previa.subRedes.toLocaleString('pt-BR')} sub-rede(s).`}
                </li>
                <li>
                  {previa.vlans.length === 0
                    ? 'Nenhuma VLAN.'
                    : `${previa.vlans.length} VLAN(s) serão excluída(s) junto.`}
                </li>
                <li>A exclusão fica registrada no histórico, com o seu usuário.</li>
              </ul>
              {previa.vlans.length > 0 && previa.vlansEmUsoExterno.length === 0 && (
                <p className="exclusao__vlans">{previa.vlans.join(' · ')}</p>
              )}
              {previa.vlansEmUsoExterno.length > 0 && (
                <ul className="exclusao__lista exclusao__lista--bloqueio">
                  {previa.vlansEmUsoExterno.map((v) => <li key={v}>{v}</li>)}
                </ul>
              )}
            </>
          )}
          excluir={async (motivo) => {
            await api.excluirDominio(d.id, motivo)
            recarregarDominios()
            navegar('/dominios')
          }}
          aoFechar={() => setExcluindo(false)}
        />
      )}
    </section>
  )
}