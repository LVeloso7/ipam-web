import { useState } from 'react'
import { Link } from 'react-router'
import { Pencil, Plus } from 'lucide-react'
import { api } from '../api/cliente'
import { tempoRelativo, useAgora } from '../atividade'
import { formatarData } from '../formatar'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { Cidr } from './Cidr'
import { Dialogo } from './Dialogo'
import { DialogoIp } from './DialogoIp'
import { EsqueletoTabela } from './Esqueleto'
import { SeloStatus } from './SeloStatus'

interface Props {
    endereco: string
    aoFechar: () => void
    // Avisa quem abriu que o cadastro mudou (para recarregar a lista por trás).
    aoAlterar?: () => void
}

function juntar(itens: string[]): string {
    return itens.length > 0 ? itens.join(', ') : '—'
}

/*
 * Ficha de um IP numa janela: cadastro, rede e atividade no tráfego.
 * Quem usa a monta só quando abre ({ip && <DialogoFichaIp ... />}).
 * Ao editar, a ficha dá lugar ao diálogo de cadastro (uma janela por vez) e volta depois.
 */
export function DialogoFichaIp({ endereco, aoFechar, aoAlterar }: Props) {
    const { podeOperar } = useSessao()
    const agora = useAgora(60_000)
    const ficha = useCarregar(() => api.fichaIp(endereco), [endereco])
    const [editando, setEditando] = useState(false)
    const [aviso, setAviso] = useState<string | null>(null)

    const dados = ficha.dados

    if (editando && dados?.subRede) {
        return (
            <DialogoIp
                aberto
                subRede={dados.subRede}
                ip={dados.cadastro}
                enderecoSugerido={dados.cadastro ? null : dados.endereco}
                aoFechar={() => setEditando(false)}
                aoSalvar={(salvo) => {
                    setEditando(false)
                    setAviso(dados.cadastro ? `O IP ${salvo.endereco} foi atualizado.` : `O IP ${salvo.endereco} foi cadastrado.`)
                    ficha.recarregar()
                    aoAlterar?.()
                }}
            />
        )
    }

    return (
        <Dialogo aberto variante="lateral" titulo={`IP ${dados?.endereco ?? endereco}`} aoFechar={aoFechar}>
            {ficha.erro && <p className="alerta" role="alert">{ficha.erro}</p>}
            {!dados && !ficha.erro && <EsqueletoTabela linhas={3} colunas={2} />}

            {dados && (
                <div className="ficha">
                    <p className="ficha__subtitulo">
                        {dados.cadastro ? (dados.cadastro.hostname ?? 'Cadastrado, sem hostname') : 'Não cadastrado no IPAM'}
                    </p>

                    {aviso && <p className="aviso" role="status">{aviso}</p>}

                    <section className="ficha__secao" aria-labelledby="ficha-cadastro">
                        <h3 id="ficha-cadastro" className="ficha__titulo">Cadastro</h3>
                        {dados.cadastro ? (
                            <dl className="essenciais__lista">
                                <div>
                                    <dt>Status</dt>
                                    <dd>
                                        <SeloStatus status={dados.cadastro.status} />
                                        {dados.cadastro.gateway && <span className="selo selo--gateway">Gateway</span>}
                                    </dd>
                                </div>
                                <div><dt>Hostname</dt><dd>{dados.cadastro.hostname ?? '—'}</dd></div>
                                <div><dt>MAC</dt><dd className="numerico">{dados.cadastro.mac ?? '—'}</dd></div>
                                <div><dt>Responsável</dt><dd>{dados.cadastro.responsavel ?? '—'}</dd></div>
                                <div>
                                    <dt>Origem</dt>
                                    <dd>{dados.cadastro.origem === 'DESCOBERTO' ? 'Descoberto pela coleta (não revisado)' : 'Cadastro manual'}</dd>
                                </div>
                                <div>
                                    <dt>Última alteração</dt>
                                    <dd>
                                        {formatarData(dados.cadastro.atualizadoEm ?? dados.cadastro.criadoEm)} por{' '}
                                        {dados.cadastro.atualizadoPor ?? dados.cadastro.criadoPor}
                                    </dd>
                                </div>
                                <div><dt>Descrição</dt><dd className="celula-descricao">{dados.cadastro.descricao ?? '—'}</dd></div>
                            </dl>
                        ) : (
                            <p className="vazio">Este endereço não está cadastrado.</p>
                        )}
                    </section>

                    <section className="ficha__secao" aria-labelledby="ficha-rede">
                        <h3 id="ficha-rede" className="ficha__titulo">Rede</h3>
                        {dados.subRede ? (
                            <dl className="essenciais__lista">
                                <div>
                                    <dt>Sub-rede</dt>
                                    <dd>
                                        <Link to={`/sub-redes/${dados.subRede.id}`} className="cidr" onClick={aoFechar}>
                                            <Cidr cidr={dados.subRede.cidr} />
                                        </Link>
                                    </dd>
                                </div>
                                <div><dt>Descrição</dt><dd>{dados.subRede.descricao ?? '—'}</dd></div>
                                <div>
                                    <dt>Domínio</dt>
                                    <dd><Link to={`/dominios/${dados.subRede.dominioId}`} onClick={aoFechar}>{dados.subRede.dominioNome}</Link></dd>
                                </div>
                                <div>
                                    <dt>VLAN</dt>
                                    <dd>
                                        {dados.subRede.vlanNumero !== null
                                            ? `${dados.subRede.vlanNumero} (${dados.subRede.vlanNome})`
                                            : 'Não informada'}
                                    </dd>
                                </div>
                                <div><dt>VRF</dt><dd>{dados.subRede.vrfNome}</dd></div>
                            </dl>
                        ) : (
                            <p className="vazio">Nenhuma sub-rede cadastrada contém este endereço.</p>
                        )}
                    </section>

                    <section className="ficha__secao" aria-labelledby="ficha-atividade">
                        <h3 id="ficha-atividade" className="ficha__titulo">Atividade no tráfego</h3>
                        {dados.atividade ? (
                            <>
                                <dl className="essenciais__lista">
                                    <div>
                                        <dt>Visto por último</dt>
                                        <dd title={formatarData(dados.atividade.ultimoVisto)}>
                                            {tempoRelativo(dados.atividade.ultimoVisto, agora)}
                                        </dd>
                                    </div>
                                    <div><dt>Primeiro visto</dt><dd>{formatarData(dados.atividade.primeiroVisto)}</dd></div>
                                    <div>
                                        <dt>Sessões</dt>
                                        <dd className="numerico">{dados.atividade.sessoes.toLocaleString('pt-BR')}</dd>
                                    </div>
                                    <div><dt>MAC observado</dt><dd className="numerico">{juntar(dados.atividade.macs)}</dd></div>
                                    <div><dt>Tipo de dispositivo</dt><dd>{juntar(dados.atividade.tiposDispositivo)}</dd></div>
                                    <div><dt>FortiGate</dt><dd>{juntar(dados.atividade.fortigates)}</dd></div>
                                    <div><dt>Interface</dt><dd>{dados.atividade.interfaceOrigem ?? '—'}</dd></div>
                                </dl>
                                <p className="nota">Sessões da última janela coletada; o horário tem a precisão da coleta.</p>
                            </>
                        ) : (
                            <p className="vazio">
                                Nunca visto pela coleta. Tráfego que não passa por um FortiGate
                                (dentro da mesma VLAN, por exemplo) não aparece aqui.
                            </p>
                        )}
                    </section>

                    <div className="formulario__acoes">
                        <button type="button" className="botao botao--secundario" onClick={aoFechar}>
                            Fechar
                        </button>
                        {podeOperar && dados.subRede && (
                            <button type="button" className="botao" onClick={() => setEditando(true)}>
                                {dados.cadastro ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                                {dados.cadastro ? 'Editar cadastro' : 'Cadastrar este IP'}
                            </button>
                        )}
                    </div>
                </div>
            )}
        </Dialogo>
    )
}