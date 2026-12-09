import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { api } from '../api/cliente'
import { achatar, montarArvore } from '../arvore'
import { AbaVlans } from '../components/AbaVlans'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { ConectorArvore } from '../components/ConectorArvore'
import { DialogoNovaSubRede } from '../components/DialogoNovaSubRede'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { useCarregar } from '../useCarregar'
import { useSessao } from '../sessao'
import { SeloDominioVlan } from '../components/SeloDominioVlan'

export function PaginaDominio() {
  const { dominioId } = useParams()
  const id = Number(dominioId)
  const [parametros] = useSearchParams()
  const aba = parametros.get('aba') === 'vlans' ? 'vlans' : 'sub-redes'

  const { podeOperar } = useSessao()

  const dominio = useCarregar(() => api.buscarDominio(id), [id])
  const subRedes = useCarregar(() => api.listarSubRedesDaDominio(id), [id])
  const [novaSubRedeAberta, setNovaSubRedeAberta] = useState(false)

  const linhas = useMemo(
    () => (subRedes.dados ? achatar(montarArvore(subRedes.dados)) : []),
    [subRedes.dados],
  )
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

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">{dominio.dados.nome}</h1>
          {dominio.dados.descricao && <p className="subtitulo">{dominio.dados.descricao}</p>}
        </div>
        {aba === 'sub-redes' && podeOperar && (
          <button type="button" className="botao" onClick={() => setNovaSubRedeAberta(true)}>
            <Plus size={16} aria-hidden="true" />
            Nova sub-rede
          </button>
        )}
      </div>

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
        <AbaVlans dominio={dominio.dados} />
      ) : (
        <>
          {subRedes.erro && <p className="alerta" role="alert">{subRedes.erro}</p>}

          {subRedes.carregando && !subRedes.dados ? (
            <EsqueletoTabela />
          ) : linhas.length === 0 ? (
            <p className="vazio">
              Nenhuma sub-rede neste domínio. Use "Nova sub-rede" para cadastrar a primeira.
            </p>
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
                  {linhas.map(({ subRede, nivel, ultima, continuacoes }) => (
                    <tr key={subRede.id}>
                      <td className="celula-arvore">
                        <ConectorArvore nivel={nivel} ultima={ultima} continuacoes={continuacoes} />
                        <Link
                          to={`/sub-redes/${subRede.id}`}
                          className="cidr"
                          style={{ paddingLeft: `${nivel * 1.25}rem` }}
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
        dominio={dominio.dados}
        vrfSugeridaId={vrfSugeridaId}
        aoFechar={() => setNovaSubRedeAberta(false)}
        aoCriar={() => {
          setNovaSubRedeAberta(false)
          subRedes.recarregar()
        }}
      />
    </section>
  )
}