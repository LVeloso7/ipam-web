import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Check, Copy, Pencil, Plus, X } from 'lucide-react'
import { api } from '../api/cliente'
import { tempoRelativo, useAgora } from '../atividade'
import { formatarData } from '../formatar'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { Cidr } from './Cidr'
import { DialogoIp } from './DialogoIp'
import { EsqueletoTabela } from './Esqueleto'
import { SeloStatus } from './SeloStatus'
import { marcarComoAberto } from '../novidades'

interface Props {
  endereco: string
  aoFechar: () => void
  // Avisa quem abriu que o cadastro mudou (para recarregar a lista por trás).
  aoAlterar?: () => void
  // Painel: coluna ao lado da tabela, com título e botão de fechar próprios.
  // Janela: dentro do <Dialogo>, que já tem título e fechar; mostra também a rede.
  emPainel?: boolean
}

function juntar(itens: string[]): string {
  return itens.length > 0 ? itens.join(', ') : '—'
}

/*
 * Ficha de um IP: cadastro, atividade no tráfego e rede.
 * Quem usa passa key={endereco}: ao trocar de IP, avisos e "copiado" recomeçam do zero.
 */
export function FichaIp({ endereco, aoFechar, aoAlterar, emPainel = false }: Props) {
  const { podeOperar } = useSessao()
  const agora = useAgora(60_000)
  const ficha = useCarregar(() => api.fichaIp(endereco), [endereco])
  const [editando, setEditando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  const dados = ficha.dados
  // Abrir a ficha de um IP descoberto tira dele o selo de novo (só neste navegador).
  useEffect(() => {
    if (dados?.cadastro?.origem === 'DESCOBERTO') marcarComoAberto(dados.cadastro)
  }, [dados])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(endereco)
      setCopiado(true)
    } catch {
      setAviso('Não foi possível copiar. Selecione o endereço e copie manualmente.')
    }
  }

  const estado = !dados
    ? null
    : dados.atividade
      ? { classe: 'ativo', texto: `Visto ${tempoRelativo(dados.atividade.ultimoVisto, agora)}` }
      : dados.cadastro
        ? { classe: 'nunca', texto: 'Nunca visto pela coleta' }
        : { classe: 'fora', texto: 'Não cadastrado no IPAM' }

  return (
    <div className={emPainel ? 'ficha-ip' : 'ficha-ip ficha-ip--janela'}>
      {emPainel && (
        <div className="ficha-ip__topo">
          <div>
            <p className="ficha-ip__rotulo">Ficha do IP</p>
            <h2 className="ficha-ip__endereco">{endereco}</h2>
          </div>
          <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar ficha" title="Fechar">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {ficha.erro && <p className="alerta" role="alert">{ficha.erro}</p>}
      {!dados && !ficha.erro && <EsqueletoTabela linhas={4} colunas={2} />}

      {dados && estado && (
        <>
          <p className={`ficha-ip__estado ficha-ip__estado--${estado.classe}`}>{estado.texto}</p>

          <div className="ficha-ip__acoes">
            {podeOperar && dados.subRede && (
              <button type="button" className="botao botao--secundario" onClick={() => setEditando(true)}>
                {dados.cadastro ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {dados.cadastro ? 'Editar' : 'Cadastrar este IP'}
              </button>
            )}
            <button type="button" className="botao botao--sutil" onClick={copiar}>
              {copiado ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copiado ? 'Copiado' : 'Copiar IP'}
            </button>
          </div>

          {aviso && <p className="aviso" role="status">{aviso}</p>}

          <section className="ficha-ip__secao" aria-label="Cadastro">
            <h3 className="ficha-ip__titulo">Cadastro</h3>
            {dados.cadastro ? (
              <dl className="ficha-ip__dados">
                <div><dt>Hostname</dt><dd>{dados.cadastro.hostname ?? '—'}</dd></div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <SeloStatus status={dados.cadastro.status} />
                    {dados.cadastro.gateway && <span className="selo selo--gateway">Gateway</span>}
                  </dd>
                </div>
                <div><dt>MAC</dt><dd className="valor-mono">{dados.cadastro.mac ?? '—'}</dd></div>
                <div><dt>Responsável</dt><dd>{dados.cadastro.responsavel ?? '—'}</dd></div>
                <div>
                  <dt>Origem</dt>
                  <dd>{dados.cadastro.origem === 'DESCOBERTO' ? 'Descoberto pela coleta, não revisado' : 'Cadastro manual'}</dd>
                </div>
                <div><dt>Descrição</dt><dd>{dados.cadastro.descricao ?? '—'}</dd></div>
                <div>
                  <dt>Última alteração</dt>
                  <dd>
                    {formatarData(dados.cadastro.atualizadoEm ?? dados.cadastro.criadoEm)} por{' '}
                    {dados.cadastro.atualizadoPor ?? dados.cadastro.criadoPor}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="vazio">Este endereço não está cadastrado.</p>
            )}
          </section>

          <section className="ficha-ip__secao" aria-label="Atividade no tráfego">
            <h3 className="ficha-ip__titulo">Atividade no tráfego</h3>
            {dados.atividade ? (
              <>
                <dl className="ficha-ip__dados">
                  <div>
                    <dt>Visto por último</dt>
                    <dd title={formatarData(dados.atividade.ultimoVisto)}>
                      {tempoRelativo(dados.atividade.ultimoVisto, agora)}
                    </dd>
                  </div>
                  <div><dt>Primeiro visto</dt><dd>{formatarData(dados.atividade.primeiroVisto)}</dd></div>
                  <div><dt>Sessões</dt><dd>{dados.atividade.sessoes.toLocaleString('pt-BR')}</dd></div>
                  <div><dt>MAC observado</dt><dd className="valor-mono">{juntar(dados.atividade.macs)}</dd></div>
                  <div><dt>Dispositivo</dt><dd>{juntar(dados.atividade.tiposDispositivo)}</dd></div>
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

          {/* Na página da sub-rede, a rede já está na tela; na janela (busca), ela faz falta. */}
          {!emPainel && (
            <section className="ficha-ip__secao" aria-label="Rede">
              <h3 className="ficha-ip__titulo">Rede</h3>
              {dados.subRede ? (
                <dl className="ficha-ip__dados">
                  <div>
                    <dt>Sub-rede</dt>
                    <dd>
                      <Link to={`/sub-redes/${dados.subRede.id}?ip=${encodeURIComponent(endereco)}`} className="cidr" onClick={aoFechar}>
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
          )}
        </>
      )}

      {editando && dados?.subRede && (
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
      )}
    </div>
  )
}