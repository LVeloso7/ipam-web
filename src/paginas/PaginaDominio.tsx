import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import { achatar, montarArvore } from '../arvore'
import { AbaVlans } from '../components/AbaVlans'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { ConectorArvore } from '../components/ConectorArvore'
import { DialogoNovaSubRede } from '../components/DialogoNovaSubRede'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { SeloDominioVlan } from '../components/SeloDominioVlan'
import { useCarregar } from '../useCarregar'
import { useSessao } from '../sessao'
import type { PreviaExclusaoDominio } from '../api/tipos'
import { DialogoExclusao } from '../components/DialogoExclusao'
import { useRecarregarDominios } from '../components/Layout'
import { DialogoNovoDominio } from '../components/DialogoNovoDominio'

export function PaginaDominio() {
  const { dominioId } = useParams()
  const id = Number(dominioId)
  const [parametros] = useSearchParams()
  const aba = parametros.get('aba') === 'vlans' ? 'vlans' : 'sub-redes'

  const { podeOperar, podeAdministrar } = useSessao()
  const navegar = useNavigate()
  const recarregarDominios = useRecarregarDominios()
  const [excluindo, setExcluindo] = useState(false)
  const [previa, setPrevia] = useState<PreviaExclusaoDominio | null>(null)
  const [erroExclusao, setErroExclusao] = useState<string | null>(null)
  const [editandoDominio, setEditandoDominio] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const dominio = useCarregar(() => api.buscarDominio(id), [id])
  const subRedes = useCarregar(() => api.listarSubRedesDaDominio(id), [id])
  const [novaSubRedeAberta, setNovaSubRedeAberta] = useState(false)

  // O filtro pertence ao domínio em que foi digitado: ao trocar de domínio,
  // começa vazio, sem precisar de um useEffect para limpar.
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
  const resumo = [
    d.descricao,
    subRedes.dados && `${subRedes.dados.length.toLocaleString('pt-BR')} sub-redes`,
  ].filter(Boolean).join(' · ')
  // Recarrega o domínio e as sub-redes (ocupação incluída) e diz quando terminou.
  function atualizarPagina() {
    dominio.recarregar()
    subRedes.recarregar()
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

  return (
    <section>
      <nav className="migalhas" aria-label="Localização">
        <Link to="/dominios">Domínios</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{d.nome}</span>
      </nav>

      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">{d.nome}</h1>
          {resumo && <p className="subtitulo">{resumo}</p>}
        </div>
        {podeAdministrar && (
          <div className="comandos__grupo">
            <button type="button" className="botao botao--sutil" onClick={() => setEditandoDominio(true)}>
              <Pencil size={16} aria-hidden="true" />
              Editar domínio
            </button>
            <button type="button" className="botao botao--sutil botao--sutil-perigo" onClick={abrirExclusao}>
              <Trash2 size={16} aria-hidden="true" />
              Excluir domínio
            </button>
          </div>
        )}
      </div>
      {erroExclusao && <p className="alerta" role="alert">{erroExclusao}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      <nav className="abas" aria-label="Conteúdo do domínio">
        <Link
          to="?aba=sub-redes"
          className={aba === 'sub-redes' ? 'aba aba--ativa' : 'aba'}
          aria-current={aba === 'sub-redes' ? 'page' : undefined}
        >
          Sub-redes
        </Link>
        <Link
          to="?aba=vlans"
          className={aba === 'vlans' ? 'aba aba--ativa' : 'aba'}
          aria-current={aba === 'vlans' ? 'page' : undefined}
        >
          VLANs
        </Link>
      </nav>

      {aba === 'vlans' ? (
        <AbaVlans dominio={d} />
      ) : (
        <>
          <div className="comandos">
            <div className="comandos__grupo">
              {podeOperar && (
                <button type="button" className="botao" onClick={() => setNovaSubRedeAberta(true)}>
                  <Plus size={16} aria-hidden="true" />
                  Nova sub-rede
                </button>
              )}
              <button
                type="button"
                className="botao botao--sutil"
                onClick={atualizarPagina}
                disabled={subRedes.carregando}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {subRedes.carregando ? 'Atualizando...' : 'Atualizar'}
              </button>
            </div>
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
          </div>

          {subRedes.erro && <p className="alerta" role="alert">{subRedes.erro}</p>}

          {subRedes.carregando && !subRedes.dados ? (
            <EsqueletoTabela />
          ) : linhas.length === 0 ? (
            <p className="vazio">
              Nenhuma sub-rede neste domínio.{podeOperar && ' Use "Nova sub-rede" para cadastrar a primeira.'}
            </p>
          ) : visiveis.length === 0 ? (
            <p className="vazio">Nenhuma sub-rede corresponde ao filtro "{textoFiltro}".</p>
          ) : (
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Sub-rede</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">VLAN</th>
                    {variasVrfs && <th scope="col">VRF</th>}
                    <th scope="col">Ocupação</th>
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
                      <td>{subRede.descricao ?? '—'}</td>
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
                      <td>
                        <BarraOcupacao ocupacao={subRede.ocupacao} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <DialogoNovaSubRede
        aberto={novaSubRedeAberta}
        dominio={d}
        vrfSugeridaId={vrfSugeridaId}
        aoFechar={() => setNovaSubRedeAberta(false)}
        aoCriar={() => {
          setNovaSubRedeAberta(false)
          subRedes.recarregar()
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
            recarregarDominios()   // a lateral também mostra o nome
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