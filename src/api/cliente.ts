import type {
  EnderecoIp, ProblemDetail, ProximoIp, Resumo, Dominio, SubRede, Vrf, ResultadoBusca, NovoDominio, NovaSubRede, Vlan, Usuario,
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

  listarVlansDaDominio: (dominioId: number) =>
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