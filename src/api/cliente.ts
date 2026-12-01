import type {
  EnderecoIp, ProblemDetail, ProximoIp, Resumo, Dominio, SubRede, Vrf, ResultadoBusca, NovoDominio, NovaSubRede, Vlan, Usuario, DadosVlan, VlanPadrao, DadosIp, NovoIp,
} from './tipos'

export class ErroApi extends Error {
  readonly status: number
  readonly erros?: Record<string, string>

  constructor(problema: ProblemDetail) {
    super(problema.detail ?? problema.title)
    this.name = 'ErroApi'
    this.status = problema.status
    this.erros = problema.erros
  }
}

async function requisicao<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, {
    ...opcoes,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...opcoes.headers,
    },
  })

  if (!resposta.ok) {

    // 401 fora do login significa sessão ausente ou expirada.
    if (resposta.status === 401 && caminho !== '/auth/login') {
      aoExpirarSessao?.()
    }
    let problema: ProblemDetail
    try {
      problema = (await resposta.json()) as ProblemDetail
    } catch {
      problema = { status: resposta.status, title: resposta.statusText || 'Erro na requisição' }
    }
    throw new ErroApi(problema)
  }

  if (resposta.status === 204) {
    return undefined as T
  }
  return (await resposta.json()) as T
}

export const api = {
  buscar: (termo: string) =>
    requisicao<ResultadoBusca>(`/busca?q=${encodeURIComponent(termo)}`),

  resumo: () => requisicao<Resumo>('/painel/resumo'),

  listarVrfs: () => requisicao<Vrf[]>('/vrfs'),

  listarDominios: () => requisicao<Dominio[]>('/dominios'),

  buscarDominio: (id: number) => requisicao<Dominio>(`/dominios/${id}`),
  listarSubRedesDaDominio: (dominioId: number) =>
    requisicao<SubRede[]>(`/dominios/${dominioId}/sub-redes`),

  buscarSubRede: (id: number) => requisicao<SubRede>(`/sub-redes/${id}`),
  listarCriticas: () => requisicao<SubRede[]>('/sub-redes/criticas'),

  listarIpsDaSubRede: (subRedeId: number) =>
    requisicao<EnderecoIp[]>(`/sub-redes/${subRedeId}/ips`),

  proximoIpLivre: (subRedeId: number) =>
    requisicao<ProximoIp>(`/sub-redes/${subRedeId}/ips/proximo-livre`),
  listarFilhas: (id: number) => requisicao<SubRede[]>(`/sub-redes/${id}/filhas`),

  criarDominio: (dados: NovoDominio) =>
    requisicao<Dominio>('/dominios', { method: 'POST', body: JSON.stringify(dados) }),

  listarVlansDoDominio: (dominioId: number) =>
    requisicao<Vlan[]>(`/dominios/${dominioId}/vlans`),

  criarSubRede: (vrfId: number, dados: NovaSubRede) =>
    requisicao<SubRede>(`/vrfs/${vrfId}/sub-redes`, {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
  entrar: (usuario: string, senha: string) =>
    requisicao<Usuario>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usuario, senha }),
    }),
  sessao: () => requisicao<Usuario>('/auth/sessao'),
  sair: () => requisicao<void>('/auth/logout', { method: 'POST' }),

  criarVlan: (dominioId: number, dados: DadosVlan) =>
    requisicao<Vlan>(`/dominios/${dominioId}/vlans`, { method: 'POST', body: JSON.stringify(dados) }),
 
  atualizarVlan: (id: number, dados: DadosVlan) =>
    requisicao<Vlan>(`/vlans/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),
 
  excluirVlan: (id: number) =>
    requisicao<void>(`/vlans/${id}`, { method: 'DELETE' }),
  
  aplicarPadrao: (dominioId: number) =>
    requisicao<{ vlansCriadas: number }>(`/dominios/${dominioId}/vlans/aplicar-padrao`, { method: 'POST' }),

  listarVlansPadrao: () => requisicao<VlanPadrao[]>('/vlans-padrao'),
 
  criarVlanPadrao: (dados: DadosVlan) =>
    requisicao<VlanPadrao>('/vlans-padrao', { method: 'POST', body: JSON.stringify(dados) }),
  
  atualizarVlanPadrao: (id: number, dados: DadosVlan) =>
    requisicao<VlanPadrao>(`/vlans-padrao/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),
  
  excluirVlanPadrao: (id: number) =>
    requisicao<void>(`/vlans-padrao/${id}`, { method: 'DELETE' }),

  criarIp: (vrfId: number, dados: NovoIp) =>
    requisicao<EnderecoIp>(`/vrfs/${vrfId}/ips`, { method: 'POST', body: JSON.stringify(dados) }),
  
  atualizarIp: (id: number, dados: DadosIp) =>
    requisicao<EnderecoIp>(`/ips/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),
  
  excluirIp: (id: number) =>
    requisicao<void>(`/ips/${id}`, { method: 'DELETE' }),
  
  mesmoHostname: (hostname: string, ignorarId?: number) => {
    const parametros = new URLSearchParams({ hostname })
    if (ignorarId !== undefined) parametros.set('ignorarId', String(ignorarId))
    return requisicao<EnderecoIp[]>(`/ips/mesmo-hostname?${parametros}`)
  },

}

// Converte qualquer erro capturado numa mensagem para o usuário.
export function mensagemDeErro(e: unknown): string {
  return e instanceof ErroApi ? e.message : 'Não foi possível conectar à API. Verifique se o backend está rodando.'
}

// Quem quiser ser avisado de que a sessão expirou registra uma função aqui.
let aoExpirarSessao: (() => void) | null = null

export function definirAoExpirarSessao(funcao: () => void) {
  aoExpirarSessao = funcao
}