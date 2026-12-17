import { useEffect, useRef, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from './api/cliente'
import type { AtividadeSubRede } from './api/tipos'
import { esperar, subRedeColetada } from './atividade'

// Depois disso, a tela para de esperar; a coleta continua no servidor.
const LIMITE_ACOMPANHAMENTO_MS = 120_000

export interface AtualizacaoAtividade {
  ocupado: boolean
  mensagem: string | null
  erro: string | null
  atualizar: () => Promise<void>
}

/*
 * O botão "Atualizar" da sub-rede: recarrega os dados e, quando a coleta permite,
 * pede ao FortiAnalyzer a atividade das últimas horas daquela sub-rede.
 * Quando a coleta não é possível (desligada, IPv6, fora das faixas ou dentro do
 * intervalo mínimo), só recarrega e explica o motivo.
 */
export function useAtualizacaoAtividade(
  subRedeId: number,
  cidr: string | null,
  atividade: AtividadeSubRede | null,
  recarregar: () => void,
): AtualizacaoAtividade {
  const [acompanhando, setAcompanhando] = useState<number | null>(null)
  const [finalizada, setFinalizada] = useState<number | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  // A função do pai muda a cada render; o acompanhamento usa sempre a mais recente.
  const recarregarRef = useRef(recarregar)
  useEffect(() => {
    recarregarRef.current = recarregar
  })

  // Também acompanha uma coleta iniciada antes (outra pessoa, ou antes de recarregar a página).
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
              setMensagem(`Coleta concluída: ${coleta.ipsRegistrados.toLocaleString('pt-BR')} IP(s) com atividade nas últimas horas.`)
            } else {
              setErro('A coleta falhou. Os dados do cadastro foram recarregados; o detalhe fica em Administração › Coletas.')
            }
            recarregarRef.current()
            return
          }
        } catch (e) {
          if (ativo) {
            encerrar()
            setErro(mensagemDeErro(e))
          }
          return
        }
        if (Date.now() - inicio > LIMITE_ACOMPANHAMENTO_MS) {
          encerrar()
          setErro('A coleta está demorando. Os dados aparecem quando ela terminar.')
          return
        }
      }
    })()

    return () => {
      ativo = false
    }
  }, [emAndamento])

  async function atualizar() {
    setMensagem(null)
    setErro(null)
    recarregar()

    if (!atividade?.coletaHabilitada || cidr === null || !subRedeColetada(cidr)) {
      return
    }
    const liberadaEm = atividade.atualizacaoLiberadaEm ? new Date(atividade.atualizacaoLiberadaEm).getTime() : 0
    const restante = Math.ceil((liberadaEm - Date.now()) / 1000)
    if (restante > 0) {
      setMensagem(`Dados recarregados. Uma nova coleta desta sub-rede fica disponível em ${restante} s.`)
      return
    }

    setEnviando(true)
    try {
      const coleta = await api.atualizarAtividade(subRedeId)
      setAcompanhando(coleta.id)
      setMensagem('Consultando o FortiAnalyzer...')
    } catch (e) {
      // 429: outra coleta em andamento ou intervalo mínimo. Os dados já foram recarregados.
      if (e instanceof ErroApi && e.status === 429) {
        setMensagem(`Dados recarregados. ${e.message}`)
      } else {
        setErro(mensagemDeErro(e))
      }
    } finally {
      setEnviando(false)
    }
  }

  return { ocupado: enviando || emAndamento !== null, mensagem, erro, atualizar }
}