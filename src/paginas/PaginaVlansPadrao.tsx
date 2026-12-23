import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ListPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { VlanPadrao } from '../api/tipos'
import { DialogoConfirmacao } from '../components/DialogoConfirmacao'
import { DialogoVlan } from '../components/DialogoVlan'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'

interface Edicao {
  aberto: boolean
  vlan: VlanPadrao | null
}

// "20, 30 e 40"; com muitas, só a quantidade.
function listaFaltantes(numeros: number[]): string {
  if (numeros.length > 4) return `faltam ${numeros.length} VLANs`
  const texto = numeros.length === 1
    ? String(numeros[0])
    : `${numeros.slice(0, -1).join(', ')} e ${numeros[numeros.length - 1]}`
  return `sem a ${texto}`
}

export function PaginaVlansPadrao() {
  const { podeAdministrar, podeOperar } = useSessao()
  const catalogo = useCarregar(() => api.listarVlansPadrao(), [])
  const todas = useCarregar(() => api.listarTodasVlans(), [])
  const dominios = useCarregar(() => api.listarDominios(), [])

  const [edicao, setEdicao] = useState<Edicao>({ aberto: false, vlan: null })
  const [exclusao, setExclusao] = useState<VlanPadrao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const totalDominios = dominios.dados?.length ?? 0

  // Para cada número do catálogo: em quantos domínios existe e em quantos com outro nome.
  const uso = useMemo(() => {
    const porNumero = new Map<number, { dominios: Set<number>; outroNome: number }>()
    const nomePadrao = new Map((catalogo.dados ?? []).map((v) => [v.numero, v.nome]))
    for (const vlan of todas.dados ?? []) {
      if (!nomePadrao.has(vlan.numero)) continue
      const item = porNumero.get(vlan.numero) ?? { dominios: new Set<number>(), outroNome: 0 }
      item.dominios.add(vlan.dominioId)
      if (vlan.nome !== nomePadrao.get(vlan.numero)) item.outroNome += 1
      porNumero.set(vlan.numero, item)
    }
    return porNumero
  }, [catalogo.dados, todas.dados])

  // Domínios a que falta alguma VLAN do catálogo, os mais incompletos primeiro.
  const incompletos = useMemo(() => {
    const numeros = (catalogo.dados ?? []).map((v) => v.numero)
    const doDominio = new Map<number, Set<number>>()
    for (const vlan of todas.dados ?? []) {
      const conjunto = doDominio.get(vlan.dominioId) ?? new Set<number>()
      conjunto.add(vlan.numero)
      doDominio.set(vlan.dominioId, conjunto)
    }
    return (dominios.dados ?? [])
      .map((d) => ({ dominio: d, faltam: numeros.filter((n) => !doDominio.get(d.id)?.has(n)) }))
      .filter((item) => item.faltam.length > 0)
      .sort((a, b) => b.faltam.length - a.faltam.length || a.dominio.nome.localeCompare(b.dominio.nome, 'pt-BR'))
  }, [catalogo.dados, todas.dados, dominios.dados])

  async function excluir() {
    if (!exclusao) return
    try {
      await api.excluirVlanPadrao(exclusao.id)
      setAviso(`A VLAN ${exclusao.numero} saiu do catálogo.`)
      catalogo.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setExclusao(null)
    }
  }

  async function aplicar(dominioId: number, nome: string) {
    setErro(null)
    try {
      const resultado = await api.aplicarPadrao(dominioId)
      setAviso(`${resultado.vlansCriadas} VLAN(s) do catálogo criada(s) em ${nome}.`)
      todas.recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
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
            Copiadas para cada domínio novo. Mudar o catálogo não altera os domínios existentes:
            as diferenças aparecem nas VLANs de cada domínio.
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
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      <div className="grade-lateral">
        <section className="quadro grade-lateral__principal" aria-labelledby="titulo-catalogo">
          <div className="quadro__cabecalho">
            <h2 id="titulo-catalogo" className="quadro__titulo">
              Catálogo<span className="quadro__contagem">{lista.length} VLANs</span>
            </h2>
          </div>

          {lista.length === 0 ? (
            <p className="vazio quadro__mensagem">
              O catálogo está vazio. Cadastre as VLANs que se repetem em todos os domínios.
            </p>
          ) : (
            <div className="tabela-rolagem tabela-rolagem--embutida">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Nome</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">Domínios que usam</th>
                    <th scope="col" className="celula-numero">Com outro nome</th>
                    {podeAdministrar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((vlan) => {
                    const item = uso.get(vlan.numero)
                    const usam = item?.dominios.size ?? 0
                    const outroNome = item?.outroNome ?? 0
                    return (
                      <tr key={vlan.id}>
                        <td className="valor-mono">{vlan.numero}</td>
                        <td><strong className="texto-forte">{vlan.nome}</strong></td>
                        <td className="celula-descricao texto-suave">{vlan.descricao ?? '—'}</td>
                        <td>
                          {totalDominios > 0 && (
                            <span className="barra-uso">
                              <span className="barra-uso__trilho" aria-hidden="true">
                                <span style={{ width: `${(usam / totalDominios) * 100}%` }} />
                              </span>
                              <span className="barra-uso__texto">{usam} de {totalDominios}</span>
                            </span>
                          )}
                        </td>
                        <td className={outroNome > 0 ? 'celula-numero texto-atencao' : 'celula-numero texto-suave'}>
                          {outroNome}
                        </td>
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
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="quadro grade-lateral__lado quadro--fixo" aria-labelledby="titulo-incompletos">
          <div className="quadro__cabecalho">
            <h2 id="titulo-incompletos" className="quadro__titulo">Domínios com o catálogo incompleto</h2>
          </div>
          <p className="nota quadro__mensagem">Pode ser intencional, como em redes de trânsito ou DMZ.</p>
          {incompletos.length === 0 ? (
            <p className="vazio quadro__mensagem">Todos os domínios têm o catálogo completo.</p>
          ) : (
            <ul className="lista-simples">
              {incompletos.map(({ dominio, faltam }) => (
                <li key={dominio.id} className="lista-simples__item">
                  <span>
                    <Link to={`/dominios/${dominio.id}`}>{dominio.nome}</Link>
                    <span className="lista-simples__nota">{listaFaltantes(faltam)}</span>
                  </span>
                  {podeOperar && (
                    <button
                      type="button"
                      className="botao botao--sutil"
                      onClick={() => aplicar(dominio.id, dominio.nome)}
                      aria-label={`Aplicar o catálogo padrão em ${dominio.nome}`}
                    >
                      <ListPlus size={16} aria-hidden="true" />
                      Aplicar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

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