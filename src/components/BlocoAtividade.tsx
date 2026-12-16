import { useEffect, useRef, useState } from 'react'
import { Activity, Plus } from 'lucide-react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { AtividadeSubRede, EnderecoIp } from '../api/tipos'
import { esperar, listaCurta, subRedeColetada, tempoRelativo, useAgora } from '../atividade'
import { formatarData } from '../formatar'

interface Props {
  subRedeId: number
  cidr: string
  atividade: AtividadeSubRede | null
  erro: string | null
  ipsCadastrados: EnderecoIp[] | null
  podeOperar: boolean
  aoCadastrar: (endereco: string) => void
  aoAtualizar: () => void
}

// Depois disso, a tela para de esperar; a coleta continua no servidor.
const LIMITE_ACOMPANHAMENTO_MS = 120_000

export function BlocoAtividade(props: Props) {
  const { subRedeId, cidr, atividade, erro, ipsCadastrados, podeOperar, aoCadastrar, aoAtualizar } = props
  const agora = useAgora(30_000)

  const [acompanhando, setAcompanhando] = useState<number | null>(null)
  const [finalizada, setFinalizada] = useState<number | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erroAcao, setErroAcao] = useState<string | null>(null)

  // A função do pai muda a cada render; o acompanhamento usa sempre a mais recente.
  const aoAtualizarRef = useRef(aoAtualizar)
  useEffect(() => {
    aoAtualizarRef.current = aoAtualizar
  })

  // Também acompanha uma atualização iniciada antes (outra pessoa, ou antes de recarregar a página).
  const pendenteNoServidor = atividade?.coletaEmAndamento ?? null
  const emAndamento = acompanhando
    ?? (pendenteNoServidor !== null && pendenteNoServidor !== finalizada ? pendenteNoServidor : null)

  useEffect(() => {
    if (emAndamento === null) return
    const coletaId = emAndamento
    let ativo = true
    const inicio = Date.now()

    function encerrar() {
      setFinalizada(coletaId)
      setAcompanhando(null)
    }

    void (async () => {
      while (ativo) {
        await esperar(2000)
        if (!ativo) return
        try {
          const coleta = await api.buscarColeta(coletaId)
          if (!ativo) return
          if (coleta.situacao !== 'EM_ANDAMENTO') {
            encerrar()
            if (coleta.situacao === 'CONCLUIDA') {
              setMensagem(`Atualizado: ${coleta.ipsRegistrados.toLocaleString('pt-BR')} IP(s) com atividade nas últimas horas.`)
            } else {
              setErroAcao('A atualização falhou. Tente de novo mais tarde; o detalhe fica em Administração › Coletas.')
            }
            aoAtualizarRef.current()
            return
          }
        } catch (e) {
          if (ativo) {
            encerrar()
            setErroAcao(mensagemDeErro(e))
          }
          return
        }
        if (Date.now() - inicio > LIMITE_ACOMPANHAMENTO_MS) {
          encerrar()
          setErroAcao('A atualização está demorando. Os dados aparecem quando ela terminar.')
          return
        }
      }
    })()

    return () => {
      ativo = false
    }
  }, [emAndamento])

  async function atualizarAgora() {
    setMensagem(null)
    setErroAcao(null)
    setEnviando(true)
    try {
      const coleta = await api.atualizarAtividade(subRedeId)
      setAcompanhando(coleta.id)
    } catch (e) {
      setErroAcao(mensagemDeErro(e))
      // 429: recarrega para saber quando o botão volta a ser liberado.
      if (e instanceof ErroApi && e.status === 429) aoAtualizar()
    } finally {
      setEnviando(false)
    }
  }

  const cadastrados = new Set((ipsCadastrados ?? []).map((ip) => ip.endereco))
  const semCadastro = (atividade?.ips ?? []).filter((a) => !cadastrados.has(a.endereco))
  const ultima = atividade?.ultimaColeta ?? null
  const quandoUltima = ultima ? (ultima.concluidaEm ?? ultima.iniciadaEm) : null

  return (
    <div className="bloco">
      <div className="bloco__cabecalho">
        <h2 className="bloco__titulo">Atividade no tráfego</h2>
        <div className="bloco__acoes">
          <BotaoAtualizar
            atividade={atividade}
            coletavel={subRedeColetada(cidr)}
            ocupado={emAndamento !== null || enviando}
            aoClicar={atualizarAgora}
          />
        </div>
      </div>

      <p className="nota">
        {!atividade ? (
          'Carregando a atividade...'
        ) : ultima && quandoUltima ? (
          <>
            Dados da coleta {ultima.origem === 'AGENDADA' ? 'agendada' : 'sob demanda'} concluída{' '}
            <span title={formatarData(quandoUltima)}>{tempoRelativo(quandoUltima, agora)}</span>.
            {!atividade.coletaHabilitada && ' A coleta está desligada no momento.'}
          </>
        ) : atividade.coletaHabilitada ? (
          'Nenhuma coleta concluída ainda.'
        ) : (
          'A coleta do FortiAnalyzer está desligada.'
        )}
      </p>

      {mensagem && <p className="aviso" role="status">{mensagem}</p>}
      {erroAcao && <p className="alerta" role="alert">{erroAcao}</p>}
      {erro && <p className="alerta" role="alert">{erro}</p>}

      {semCadastro.length > 0 && (
        <>
          <h3 className="bloco__titulo bloco__titulo--secundario">
            Vistos no tráfego, sem cadastro ({semCadastro.length.toLocaleString('pt-BR')})
          </h3>
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Endereço</th>
                  <th scope="col">Visto por último</th>
                  <th scope="col">Sessões</th>
                  <th scope="col">MAC</th>
                  <th scope="col">Tipo de dispositivo</th>
                  {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
                </tr>
              </thead>
              <tbody>
                {semCadastro.map((a) => (
                  <tr key={a.endereco}>
                    <td className="numerico">{a.endereco}</td>
                    <td title={formatarData(a.ultimoVisto)}>{tempoRelativo(a.ultimoVisto, agora)}</td>
                    <td className="numerico">{a.sessoes.toLocaleString('pt-BR')}</td>
                    <td className="numerico" title={a.macs.join(', ') || undefined}>{listaCurta(a.macs)}</td>
                    <td title={a.tiposDispositivo.join(', ') || undefined}>{listaCurta(a.tiposDispositivo)}</td>
                    {podeOperar && (
                      <td className="celula-acoes">
                        <button type="button" className="botao botao--sutil" onClick={() => aoCadastrar(a.endereco)}>
                          <Plus size={16} aria-hidden="true" />
                          Cadastrar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

interface PropsBotao {
  atividade: AtividadeSubRede | null
  coletavel: boolean
  ocupado: boolean
  aoClicar: () => void
}

// Componente à parte: só ele precisa do relógio de 1 s da contagem regressiva,
// e a tabela não é redesenhada a cada segundo.
function BotaoAtualizar({ atividade, coletavel, ocupado, aoClicar }: PropsBotao) {
  const agora = useAgora(1000)
  const liberadaEm = atividade?.atualizacaoLiberadaEm ? new Date(atividade.atualizacaoLiberadaEm).getTime() : 0
  const restante = Math.max(0, Math.ceil((liberadaEm - agora) / 1000))

  const motivo = !atividade
    ? undefined
    : !atividade.coletaHabilitada
      ? 'A coleta do FortiAnalyzer está desligada.'
      : !coletavel
        ? 'A coleta cobre só IPv4 nas faixas privadas.'
        : undefined
  const habilitado = atividade !== null && motivo === undefined && !ocupado && restante === 0

  return (
    <button type="button" className="botao botao--sutil" onClick={aoClicar} disabled={!habilitado} title={motivo}>
      <Activity size={16} aria-hidden="true" />
      {ocupado ? 'Atualizando...' : restante > 0 ? `Disponível em ${restante} s` : 'Atualizar agora'}
    </button>
  )
}
