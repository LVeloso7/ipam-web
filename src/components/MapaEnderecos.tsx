import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { EnderecoIp, SubRede } from '../api/tipos'
import { faixaIpv4, ipParaNumero, numeroParaIp } from '../ipv4'
import { Cidr } from './Cidr'
import { ROTULOS_STATUS } from '../rotulos'

interface Props {
  subRede: SubRede
  ips: EnderecoIp[]
  filhas: SubRede[]
  aoCadastrar: (endereco: string) => void
  aoSelecionar: (ip: EnderecoIp) => void
  // IP descoberto que ainda é novidade para quem olha. Sem isto, vale a origem.
  ehNovo?: (ip: EnderecoIp) => boolean
  // IP com a ficha aberta: ganha contorno no mapa.
  selecionado?: string | null
  // Endereços vistos pela coleta. null: sem coleta, o mapa não distingue ativos de inativos.
  vistos?: Set<string> | null
  somenteLeitura?: boolean
}

type Item =
  | { tipo: 'ip'; numero: number; ip: EnderecoIp }
  | { tipo: 'livre'; numero: number }
  | { tipo: 'indisponivel'; numero: number; motivo: string }
  | { tipo: 'filha'; numero: number; tamanho: number; filha: SubRede }

const COLUNAS = 32
const TAMANHO_BLOCO = 256
const MENOR_PREFIXO_COM_MAPA = 22
const PASSOS: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: COLUNAS,
  ArrowUp: -COLUNAS,
}

// Situação de atividade de um IP cadastrado, para a cor da célula.
function atividadeDo(
  ip: EnderecoIp,
  vistos: Set<string> | null | undefined,
  ehNovo?: (ip: EnderecoIp) => boolean,
): { classe: string; texto: string } | null {
  const novo = ehNovo ? ehNovo(ip) : ip.origem === 'DESCOBERTO'
  if (novo) return { classe: 'descoberto', texto: 'descoberto pela coleta' }
  if (!vistos || ip.status !== 'EM_USO' || ip.gateway) return null
  return vistos.has(ip.endereco)
    ? { classe: 'ativo', texto: 'ativo no tráfego' }
    : { classe: 'inativo', texto: 'sem atividade' }
}

export function MapaEnderecos({
  subRede, ips, filhas, selecionado = null, vistos = null, somenteLeitura = false, ehNovo, aoCadastrar, aoSelecionar,
}: Props) {
  const faixa = useMemo(() => faixaIpv4(subRede.cidr), [subRede.cidr])
  const [focado, setFocado] = useState<number | null>(null)
  const grade = useRef<HTMLDivElement>(null)

  const tamanhoFaixa = faixa ? faixa.fim - faixa.inicio + 1 : 0
  const quantidadeBlocos = Math.max(1, Math.ceil(tamanhoFaixa / TAMANHO_BLOCO))
  const exibirMapa = faixa !== null && faixa.prefixo >= MENOR_PREFIXO_COM_MAPA

  // Os blocos de até /24 da rede: no máximo 4, numa /22.
  const blocosVisiveis = useMemo(() => {
    if (!faixa || !exibirMapa) return []
    return Array.from({ length: quantidadeBlocos }, (_, i) => {
      const inicio = faixa.inicio + i * TAMANHO_BLOCO
      return { inicio, fim: Math.min(inicio + TAMANHO_BLOCO - 1, faixa.fim) }
    })
  }, [faixa, exibirMapa, quantidadeBlocos])

  // Decide o que mostrar em cada endereço dos blocos visíveis.
  const itensPorBloco = useMemo(() => {
    if (!faixa) return []

    const ipsPorNumero = new Map(
      ips
        .filter((ip) => !ip.endereco.includes(':'))
        .map((ip) => [ipParaNumero(ip.endereco), ip] as const),
    )

    const faixasFilhas = filhas
      .map((filha) => ({ filha, faixa: faixaIpv4(filha.cidr) }))
      .filter((item): item is { filha: SubRede; faixa: NonNullable<typeof item.faixa> } =>
        item.faixa !== null)

    const indisponiveis = new Map<number, string>()
    if (faixa.prefixo <= 30) {
      indisponiveis.set(faixa.inicio, 'endereço de rede')
      indisponiveis.set(faixa.fim, 'broadcast')
    }

    return blocosVisiveis.map((bloco) => {
      const itens: Item[] = []
      let numero = bloco.inicio

      while (numero <= bloco.fim) {
        const atual = numero
        const contida = faixasFilhas.find((f) => atual >= f.faixa.inicio && atual <= f.faixa.fim)

        if (contida) {
          const fimVisivel = Math.min(contida.faixa.fim, bloco.fim)
          itens.push({ tipo: 'filha', numero, tamanho: fimVisivel - numero + 1, filha: contida.filha })
          numero = fimVisivel + 1
          continue
        }

        const ip = ipsPorNumero.get(numero)
        if (ip) {
          itens.push({ tipo: 'ip', numero, ip })
        } else if (indisponiveis.has(numero)) {
          itens.push({ tipo: 'indisponivel', numero, motivo: indisponiveis.get(numero) ?? '' })
        } else {
          itens.push({ tipo: 'livre', numero })
        }
        numero += 1
      }

      return { ...bloco, itens }
    })
  }, [faixa, ips, filhas, blocosVisiveis])

  // A única célula alcançável pelo Tab: a última focada, ou a primeira clicável.
  // IPs sempre abrem a ficha; livres só são clicáveis para quem pode cadastrar.
  const ehFocavel = (item: Item) =>
    item.tipo === 'filha' || item.tipo === 'ip' || (!somenteLeitura && item.tipo === 'livre')

  const primeiraFocavel =
    itensPorBloco.flatMap((bloco) => bloco.itens).find(ehFocavel)?.numero ?? null
  const paradaDoTab = focado ?? primeiraFocavel

  function navegarComSetas(evento: KeyboardEvent<HTMLDivElement>) {
    const passo = PASSOS[evento.key]
    const alvo = evento.target as HTMLElement
    const atual = Number(alvo.dataset.numero)
    if (!passo || Number.isNaN(atual) || !faixa) return

    evento.preventDefault()
    // Procura, na direção do passo, a próxima célula que pode receber foco.
    for (
      let numero = atual + passo;
      numero >= faixa.inicio && numero <= faixa.fim;
      numero += Math.sign(passo)
    ) {
      const proxima = grade.current?.querySelector<HTMLElement>(`[data-numero="${numero}"]`)
      if (proxima) {
        proxima.focus()
        return
      }
    }
  }

  // Retornos antecipados: sempre depois de todos os hooks.
  if (!faixa) {
    return <p className="vazio">O mapa está disponível apenas para redes IPv4.</p>
  }

  if (!exibirMapa) {
    return (
      <p className="vazio">
        O mapa é exibido para redes de até /22 (1.024 endereços). Esta é uma rede de agregação:
        os endereços ficam nas sub-redes contidas, cada uma com o próprio mapa.
      </p>
    )
  }

  function propriedadesFoco(numero: number) {
    return {
      'data-numero': numero,
      tabIndex: paradaDoTab === numero ? 0 : -1,
      onFocus: () => setFocado(numero),
    }
  }

  function renderizar(item: Item) {
    const octeto = `.${item.numero % 256}`
    const endereco = numeroParaIp(item.numero)

    switch (item.tipo) {
      case 'filha': {
        const linhasProporcionais = item.tamanho / COLUNAS
        const ocupaLinhasInteiras = item.tamanho >= COLUNAS
        const primeiro = item.numero % 256
        const ultimo = (item.numero + item.tamanho - 1) % 256
        const percentual = item.filha.ocupacao.percentual.toLocaleString('pt-BR', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })

        return (
          <Link
            key={item.numero}
            to={`/sub-redes/${item.filha.id}`}
            className={ocupaLinhasInteiras ? 'mapa__filha mapa__filha--linhas' : 'mapa__filha'}
            style={
              ocupaLinhasInteiras
                ? { gridColumn: '1 / -1', gridRow: `span ${Math.min(Math.ceil(linhasProporcionais), 2)}` }
                : { gridColumn: `span ${item.tamanho}` }
            }
            aria-label={`Sub-rede contida ${item.filha.cidr}${item.filha.descricao ? `, ${item.filha.descricao}` : ''
              }, endereços .${primeiro} a .${ultimo}, ${percentual}% ocupada`}
            {...propriedadesFoco(item.numero)}
          >
            <span className="mapa__filha-cidr"><Cidr cidr={item.filha.cidr} /></span>
            {item.filha.descricao && <span className="mapa__filha-descricao">{item.filha.descricao}</span>}
          </Link>
        )
      }

      case 'ip': {
        const { ip } = item
        const atividade = atividadeDo(ip, vistos, ehNovo)
        const descricao = `${ip.endereco}, ${ip.hostname ?? 'sem hostname'}, ${ROTULOS_STATUS[ip.status]}`
          + `${ip.gateway ? ', gateway' : ''}${atividade ? `, ${atividade.texto}` : ''}`
        const classes = [
          'mapa__celula',
          `mapa__celula--${ip.status.toLowerCase()}`,
          atividade && `mapa__celula--${atividade.classe}`,
          ip.gateway && 'mapa__celula--gateway',
          ip.endereco === selecionado && 'mapa__celula--selecionada',
        ].filter(Boolean).join(' ')
        return (
          <button
            key={item.numero}
            type="button"
            className={classes}
            onClick={() => aoSelecionar(ip)}
            title={descricao}
            aria-label={`${descricao}. Ver ficha`}
            aria-current={ip.endereco === selecionado ? 'true' : undefined}
            {...propriedadesFoco(item.numero)}
          >
            {octeto}
          </button>
        )
      }

      case 'livre':
        if (somenteLeitura) {
          return (
            <span key={item.numero} className="mapa__celula mapa__celula--livre" title={`${endereco}, livre`}>
              {octeto}
              <span className="visualmente-oculto">, livre</span>
            </span>
          )
        }
        return (
          <button
            key={item.numero}
            type="button"
            className="mapa__celula mapa__celula--livre"
            onClick={() => aoCadastrar(endereco)}
            title={`${endereco}, livre`}
            aria-label={`${endereco}, livre. Cadastrar`}
            {...propriedadesFoco(item.numero)}
          >
            {octeto}
          </button>
        )

      case 'indisponivel':
        return (
          <span
            key={item.numero}
            className="mapa__celula mapa__celula--indisponivel"
            title={`${endereco}, ${item.motivo}`}
          >
            {octeto}
            <span className="visualmente-oculto">, {item.motivo}</span>
          </span>
        )
    }
  }

  return (
    <div className="mapa mapa--compacto">
      <ul className="mapa__legenda" aria-label="Legenda do mapa">
        {vistos ? (
          <>
            <li><span className="mapa__amostra mapa__celula--ativo" />Em uso e ativo</li>
            <li><span className="mapa__amostra mapa__celula--inativo" />Em uso, sem atividade</li>
          </>
        ) : (
          <li><span className="mapa__amostra mapa__celula--em_uso" />Em uso</li>
        )}
        <li><span className="mapa__amostra mapa__celula--descoberto" />Descoberto</li>
        <li><span className="mapa__amostra mapa__celula--reservado" />Reservado</li>
        <li><span className="mapa__amostra mapa__celula--dhcp" />DHCP</li>
        <li><span className="mapa__amostra mapa__celula--em_uso mapa__celula--gateway" />Gateway</li>
        <li><span className="mapa__amostra mapa__celula--livre" />Livre</li>
        <li><span className="mapa__amostra mapa__amostra--filha" />Sub-rede contida</li>
      </ul>

      <div ref={grade} onKeyDown={navegarComSetas}>
        {itensPorBloco.map((bloco) => (
          <div key={bloco.inicio} className="mapa__bloco">
            {quantidadeBlocos > 1 && (
              <h3 className="mapa__titulo-bloco">{numeroParaIp(bloco.inicio)}/24</h3>
            )}
            <div className="mapa__rolagem">
              <div
                className="mapa__grade"
                role="group"
                aria-label={`Endereços de ${quantidadeBlocos > 1 ? `${numeroParaIp(bloco.inicio)}/24` : subRede.cidr}`}
              >
                {bloco.itens.map(renderizar)}
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="mapa__instrucao">
        {somenteLeitura
          ? 'Clique num endereço para ver a ficha. Pelo teclado: Tab para entrar no mapa, setas para percorrer.'
          : 'Clique num endereço para ver a ficha, ou num livre para cadastrá-lo. Pelo teclado: Tab e setas.'}
      </p>
    </div>
  )
}