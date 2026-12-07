import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { VlanPadrao } from '../api/tipos'
import { DialogoConfirmacao } from '../components/DialogoConfirmacao'
import { DialogoVlan } from '../components/DialogoVlan'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { useCarregar } from '../useCarregar'
import { useSessao } from '../sessao'

interface Edicao {
  aberto: boolean
  vlan: VlanPadrao | null
}

export function PaginaVlansPadrao() {
  const catalogo = useCarregar(() => api.listarVlansPadrao(), [])
  const [edicao, setEdicao] = useState<Edicao>({ aberto: false, vlan: null })
  const [exclusao, setExclusao] = useState<VlanPadrao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const { podeAdministrar } = useSessao()

  async function excluir() {
    if (!exclusao) return
    try {
      await api.excluirVlanPadrao(exclusao.id)
      catalogo.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setExclusao(null)
    }
  }

  if (catalogo.carregando && !catalogo.dados) {
    return (
      <>
        <EsqueletoTitulo />
        <EsqueletoTabela colunas={4} />
      </>
    )
  }

  const lista = catalogo.dados ?? []

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">VLANs padrão</h1>
          <p className="subtitulo">
            Criadas automaticamente em cada domínio novo. Alterar o catálogo não muda os domínios
            existentes: as diferenças aparecem como divergências na aba de VLANs de cada domínio.
          </p>
        </div>
        {podeAdministrar && (
          <button type="button" className="botao" onClick={() => setEdicao({ aberto: true, vlan: null })}>
            <Plus size={16} aria-hidden="true" />
            Nova VLAN padrão
          </button>
        )}
      </div>

      {catalogo.erro && <p className="alerta" role="alert">{catalogo.erro}</p>}
      {erro && <p className="alerta" role="alert">{erro}</p>}

      {lista.length === 0 ? (
        <p className="vazio">O catálogo está vazio. Cadastre as VLANs que se repetem em todos os domínios.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Nome</th>
                <th scope="col">Descrição</th>
                {podeAdministrar && (<th scope="col"><span className="visualmente-oculto">Ações</span></th> )}
              </tr>
            </thead>
            <tbody>
              {lista.map((vlan) => (
                <tr key={vlan.id}>
                  <td className="numerico vlan__numero">{vlan.numero}</td>
                  <td>{vlan.nome}</td>
                  <td>{vlan.descricao ?? '—'}</td>
                  {podeAdministrar && (
                  <td className="celula-acoes">
                    <button
                      type="button"
                      className="botao-icone"
                      onClick={() => setEdicao({ aberto: true, vlan })}
                      aria-label={`Editar VLAN padrão ${vlan.numero}`}
                      title="Editar"
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="botao-icone"
                      onClick={() => setExclusao(vlan)}
                      aria-label={`Excluir VLAN padrão ${vlan.numero}`}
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

      <DialogoVlan
        aberto={edicao.aberto}
        titulo={edicao.vlan ? `Editar VLAN padrão ${edicao.vlan.numero}` : 'Nova VLAN padrão'}
        inicial={edicao.vlan ?? undefined}
        salvar={(dados) =>
          edicao.vlan ? api.atualizarVlanPadrao(edicao.vlan.id, dados) : api.criarVlanPadrao(dados)}
        aoSalvar={() => {
          setEdicao({ aberto: false, vlan: null })
          catalogo.recarregar()
        }}
        aoFechar={() => setEdicao({ aberto: false, vlan: null })}
      />

      <DialogoConfirmacao
        aberto={exclusao !== null}
        titulo="Excluir VLAN do catálogo"
        mensagem={
          exclusao
            ? `A VLAN ${exclusao.numero} (${exclusao.nome}) sairá do catálogo. As VLANs já criadas nos domínios continuam existindo e passarão a aparecer como locais.`
            : ''
        }
        rotuloConfirmar="Excluir do catálogo"
        aoConfirmar={excluir}
        aoFechar={() => setExclusao(null)}
      />
    </section>
  )
}