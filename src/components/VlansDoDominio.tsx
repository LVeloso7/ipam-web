import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ListPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { Dominio, Vlan } from '../api/tipos'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { DialogoConfirmacao } from './DialogoConfirmacao'
import { DialogoVlan } from './DialogoVlan'
import { EsqueletoTabela } from './Esqueleto'

interface Edicao {
  aberto: boolean
  vlan: Vlan | null
}

interface Props {
  dominio: Dominio
  // Avisa a página: o número de VLANs do resumo muda junto.
  aoAlterar: () => void
}

// VLANs do domínio numa coluna lateral: lista compacta, com a gestão completa para quem opera.
export function VlansDoDominio({ dominio, aoAlterar }: Props) {
  const { podeOperar } = useSessao()
  const vlans = useCarregar(() => api.listarVlansDoDominio(dominio.id), [dominio.id])
  const catalogo = useCarregar(() => api.listarVlansPadrao(), [])

  const [edicao, setEdicao] = useState<Edicao>({ aberto: false, vlan: null })
  const [exclusao, setExclusao] = useState<Vlan | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const faltantes = useMemo(() => {
    const existentes = new Set((vlans.dados ?? []).map((vlan) => vlan.numero))
    return (catalogo.dados ?? []).filter((padrao) => !existentes.has(padrao.numero))
  }, [vlans.dados, catalogo.dados])

  function alterou(mensagem: string) {
    setErro(null)
    setAviso(mensagem)
    vlans.recarregar()
    aoAlterar()
  }

  async function aplicarPadrao() {
    try {
      const resultado = await api.aplicarPadrao(dominio.id)
      alterou(`${resultado.vlansCriadas} VLANs do catálogo foram criadas neste domínio.`)
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  async function usarNomePadrao(vlan: Vlan) {
    if (!vlan.nomePadrao) return
    try {
      await api.atualizarVlan(vlan.id, { numero: vlan.numero, nome: vlan.nomePadrao, descricao: vlan.descricao })
      alterou(`A VLAN ${vlan.numero} passou a usar o nome do padrão, ${vlan.nomePadrao}.`)
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  async function excluir() {
    if (!exclusao) return
    try {
      await api.excluirVlan(exclusao.id)
      alterou(`A VLAN ${exclusao.numero} foi excluída.`)
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setExclusao(null)
    }
  }

  const lista = vlans.dados ?? []

  return (
    <section className="quadro vlans-dominio" aria-labelledby="titulo-vlans">
      <div className="quadro__cabecalho">
        <h2 id="titulo-vlans" className="quadro__titulo">
          VLANs do domínio
          {vlans.dados && <span className="quadro__contagem">{lista.length}</span>}
        </h2>
        <Link to="/vlans-padrao" className="quadro__nota">Catálogo padrão</Link>
      </div>

      {podeOperar && (
        <div className="quadro__acoes">
          <button type="button" className="botao botao--secundario" onClick={() => setEdicao({ aberto: true, vlan: null })}>
            <Plus size={16} aria-hidden="true" />
            Nova VLAN
          </button>
          {faltantes.length > 0 && (
            <button type="button" className="botao botao--sutil" onClick={aplicarPadrao}>
              <ListPlus size={16} aria-hidden="true" />
              Aplicar padrão ({faltantes.length})
            </button>
          )}
        </div>
      )}

      {aviso && <p className="aviso quadro__mensagem" role="status">{aviso}</p>}
      {erro && <p className="alerta quadro__mensagem" role="alert">{erro}</p>}
      {vlans.erro && <p className="alerta quadro__mensagem" role="alert">{vlans.erro}</p>}

      {vlans.carregando && !vlans.dados ? (
        <EsqueletoTabela linhas={4} colunas={2} />
      ) : lista.length === 0 ? (
        <p className="vazio quadro__mensagem">Nenhuma VLAN neste domínio.</p>
      ) : (
        <ul className="lista-vlans">
          {lista.map((vlan) => (
            <li key={vlan.id} className="lista-vlans__item">
              <span className="lista-vlans__numero">{vlan.numero}</span>
              <span className="lista-vlans__nome">
                {vlan.nome}
                {vlan.situacao === 'DIVERGENTE' && (
                  <span className="lista-vlans__nota lista-vlans__nota--divergente">
                    Padrão: {vlan.nomePadrao}
                    {podeOperar && (
                      <>
                        {' · '}
                        <button type="button" className="botao-link" onClick={() => usarNomePadrao(vlan)}>
                          usar o nome do padrão
                        </button>
                      </>
                    )}
                  </span>
                )}
                {vlan.situacao === 'LOCAL' && <span className="lista-vlans__nota">Só deste domínio</span>}
              </span>
              <span className="lista-vlans__uso">
                {vlan.quantidadeSubRedes} sub-rede{vlan.quantidadeSubRedes === 1 ? '' : 's'}
              </span>
              {podeOperar && (
                <span className="lista-vlans__acoes">
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={() => setEdicao({ aberto: true, vlan })}
                    aria-label={`Editar VLAN ${vlan.numero}`}
                    title="Editar"
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={() => setExclusao(vlan)}
                    disabled={vlan.quantidadeSubRedes > 0}
                    aria-label={`Excluir VLAN ${vlan.numero}`}
                    title={vlan.quantidadeSubRedes > 0 ? 'Em uso por sub-redes' : 'Excluir'}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <DialogoVlan
        aberto={edicao.aberto}
        titulo={edicao.vlan ? `Editar VLAN ${edicao.vlan.numero}` : 'Nova VLAN'}
        inicial={edicao.vlan ?? undefined}
        salvar={(dados) =>
          edicao.vlan ? api.atualizarVlan(edicao.vlan.id, dados) : api.criarVlan(dominio.id, dados)}
        aoSalvar={() => {
          const era = edicao.vlan
          setEdicao({ aberto: false, vlan: null })
          alterou(era ? `A VLAN ${era.numero} foi atualizada.` : 'A VLAN foi criada.')
        }}
        aoFechar={() => setEdicao({ aberto: false, vlan: null })}
      />

      <DialogoConfirmacao
        aberto={exclusao !== null}
        titulo="Excluir VLAN"
        mensagem={exclusao ? `A VLAN ${exclusao.numero} (${exclusao.nome}) será excluída deste domínio.` : ''}
        rotuloConfirmar="Excluir VLAN"
        aoConfirmar={excluir}
        aoFechar={() => setExclusao(null)}
      />
    </section>
  )
}