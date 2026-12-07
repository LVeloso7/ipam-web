import { useMemo, useState } from 'react'
import { ListPlus, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { Dominio, SituacaoVlan, Vlan } from '../api/tipos'
import { useCarregar } from '../useCarregar'
import { DialogoConfirmacao } from './DialogoConfirmacao'
import { DialogoVlan } from './DialogoVlan'
import { EsqueletoTabela } from './Esqueleto'
import { SeloSituacao } from './SeloSituacao'
import { useSessao } from '../sessao'

interface Edicao {
  aberto: boolean
  vlan: Vlan | null
}

export function AbaVlans({ dominio }: { dominio: Dominio }) {
  const vlans = useCarregar(() => api.listarVlansDoDominio(dominio.id), [dominio.id])
  const catalogo = useCarregar(() => api.listarVlansPadrao(), [])

  const [edicao, setEdicao] = useState<Edicao>({ aberto: false, vlan: null })
  const [exclusao, setExclusao] = useState<Vlan | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const { podeOperar } = useSessao()

  const contagem = useMemo(() => {
    const totais: Record<SituacaoVlan, number> = { PADRAO: 0, DIVERGENTE: 0, LOCAL: 0 }
    for (const vlan of vlans.dados ?? []) totais[vlan.situacao] += 1
    return totais
  }, [vlans.dados])

  const faltantes = useMemo(() => {
    const existentes = new Set((vlans.dados ?? []).map((vlan) => vlan.numero))
    return (catalogo.dados ?? []).filter((padrao) => !existentes.has(padrao.numero))
  }, [vlans.dados, catalogo.dados])

  async function aplicarPadrao() {
    setErro(null)
    try {
      const resultado = await api.aplicarPadrao(dominio.id)
      setAviso(`${resultado.vlansCriadas} VLANs do catálogo foram criadas neste domínio.`)
      vlans.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  async function usarNomePadrao(vlan: Vlan) {
    if (!vlan.nomePadrao) return
    setErro(null)
    try {
      await api.atualizarVlan(vlan.id, { numero: vlan.numero, nome: vlan.nomePadrao, descricao: vlan.descricao })
      setAviso(`A VLAN ${vlan.numero} passou a usar o nome do padrão, ${vlan.nomePadrao}.`)
      vlans.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  async function excluir() {
    if (!exclusao) return
    try {
      await api.excluirVlan(exclusao.id)
      setAviso(`A VLAN ${exclusao.numero} foi excluída.`)
      vlans.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setExclusao(null)
    }
  }

  if (vlans.carregando && !vlans.dados) return <EsqueletoTabela colunas={6} />
  if (vlans.erro) return <p className="alerta" role="alert">{vlans.erro}</p>

  const lista = vlans.dados ?? []

  return (
    <>
      <div className="barra-acoes">
        <p className="barra-acoes__resumo">
          {lista.length} VLANs: {contagem.PADRAO} padrão, {contagem.DIVERGENTE} divergentes,{' '}
          {contagem.LOCAL} locais
        </p>
        {podeOperar && (
          <div className="barra-acoes__botoes">
            {faltantes.length > 0 && (
              <button type="button" className="botao botao--secundario" onClick={aplicarPadrao}>
                <ListPlus size={16} aria-hidden="true" />
                Aplicar padrão ({faltantes.length} faltando)
              </button>
            )}
            <button type="button" className="botao" onClick={() => setEdicao({ aberto: true, vlan: null })}>
              <Plus size={16} aria-hidden="true" />
              Nova VLAN
            </button>
          </div>
        )}
      </div>

      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {erro && <p className="alerta" role="alert">{erro}</p>}

      {lista.length === 0 ? (
        <p className="vazio">
          Nenhuma VLAN neste domínio. Use "Nova VLAN" ou aplique o catálogo padrão.
        </p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Nome</th>
                <th scope="col">Situação</th>
                <th scope="col">Descrição</th>
                <th scope="col">Sub-redes</th>
                {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {lista.map((vlan) => (
                <tr key={vlan.id}>
                  <td className="numerico vlan__numero">{vlan.numero}</td>
                  <td>{vlan.nome}</td>
                  <td>
                    <SeloSituacao situacao={vlan.situacao} />
                    {vlan.situacao === 'DIVERGENTE' && (
                      <span className="vlan__padrao">padrão: {vlan.nomePadrao}</span>
                    )}
                  </td>
                  <td>{vlan.descricao ?? '—'}</td>
                  <td className="numerico">{vlan.quantidadeSubRedes}</td>
                  {podeOperar && (
                    <td className="celula-acoes">
                    {vlan.situacao === 'DIVERGENTE' && (
                      <button
                        type="button"
                        className="botao-icone"
                        onClick={() => usarNomePadrao(vlan)}
                        aria-label={`Usar o nome do padrão na VLAN ${vlan.numero}`}
                        title="Usar o nome do padrão"
                      >
                        <RefreshCw size={16} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="botao-icone"
                      onClick={() => setEdicao({ aberto: true, vlan })}
                      aria-label={`Editar VLAN ${vlan.numero}`}
                      title="Editar"
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-icone"
                      onClick={() => setExclusao(vlan)}
                      disabled={vlan.quantidadeSubRedes > 0}
                      aria-label={`Excluir VLAN ${vlan.numero}`}
                      title={vlan.quantidadeSubRedes > 0 ? 'Em uso por sub-redes' : 'Excluir'}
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

      <DialogoVlan
        aberto={edicao.aberto}
        titulo={edicao.vlan ? `Editar VLAN ${edicao.vlan.numero}` : 'Nova VLAN'}
        inicial={edicao.vlan ?? undefined}
        salvar={(dados) =>
          edicao.vlan ? api.atualizarVlan(edicao.vlan.id, dados) : api.criarVlan(dominio.id, dados)}
        aoSalvar={() => {
          setEdicao({ aberto: false, vlan: null })
          vlans.recarregar()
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
    </>
  )
}