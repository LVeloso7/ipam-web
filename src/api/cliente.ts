import type {
  EnderecoIp, ProblemDetail, ProximoIp, Resumo, Dominio, SubRede, Vrf, ResultadoBusca, NovoDominio, NovaSubRede, Vlan,
  Usuario, DadosVlan, VlanPadrao, DadosIp, NovoIp, RegistroAuditoria, UsuarioIpam, Perfil, VlanResumo, DominioOcupacao, Qualidade,
  Pendencias, TipoPendencia, RegistroExclusao, PreviaExclusaoSubRede, PreviaExclusaoDominio, AtividadeSubRede, Coleta,
  FichaIp, RegistroAlteracao, ColetaRetroativa, AtividadePainel,
} from './tipos'

export class ErroApi extends Error {
  readonly status: number
  readonly erros?: Record<string, string>
  readonly codigo?: string

  constructor(problema: ProblemDetail) {
    super(problema.detail ?? problema.title)
    this.name = 'ErroApi'
    this.status = problema.status
    this.erros = problema.erros
    this.codigo = problema.codigo
  }
}

// ---------------------------------------------------------------
// Sessão expirada
// ---------------------------------------------------------------

// Recebe o motivo quando o servidor recusou o acesso (sem cadastro ou desativado),
// para a tela de login explicar o que aconteceu; null numa sessão só expirada.
let aoExpirarSessao: ((motivo: string | null) => void) | null = null

export function definirAoExpirarSessao(funcao: (motivo: string | null) => void) {
  aoExpirarSessao = funcao
}

// Quem quiser ser avisado de que o perfil foi recusado (talvez alterado durante a sessão).
let aoNegarPerfil: (() => void) | null = null

export function definirAoNegarPerfil(funcao: () => void) {
  aoNegarPerfil = funcao
}

// ---------------------------------------------------------------
// Proteção contra CSRF
// ---------------------------------------------------------------

interface TokenCsrf {
  cabecalho: string
  token: string
}

// Guardado só em memória: some ao recarregar a página e nunca vai para o armazenamento do navegador.
let tokenCsrf: TokenCsrf | null = null

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS'])

export async function carregarTokenCsrf(): Promise<void> {
  const resposta = await fetch('/api/auth/csrf', { headers: { Accept: 'application/json' } })
  tokenCsrf = resposta.ok ? ((await resposta.json()) as TokenCsrf) : null
}

export function descartarTokenCsrf() {
  tokenCsrf = null
}

// ---------------------------------------------------------------
// Requisição
// ---------------------------------------------------------------

async function requisicao<T>(caminho: string, opcoes: RequestInit = {}, repetida = false): Promise<T> {
  const metodo = (opcoes.method ?? 'GET').toUpperCase()
  const alteraDados = !METODOS_SEGUROS.has(metodo)

  // Na primeira alteração da sessão, busca o token antes de enviar.
  if (alteraDados && !tokenCsrf && caminho !== '/auth/login') {
    await carregarTokenCsrf()
  }

  const cabecalhos: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
  if (alteraDados && tokenCsrf) {
    cabecalhos[tokenCsrf.cabecalho] = tokenCsrf.token
  }

  const resposta = await fetch(`/api${caminho}`, { ...opcoes, headers: cabecalhos })

  if (!resposta.ok) {
    let problema: ProblemDetail
    try {
      problema = (await resposta.json()) as ProblemDetail
    } catch {
      problema = { status: resposta.status, title: resposta.statusText || 'Erro na requisição' }
    }

    // 401 fora do login: sessão ausente, expirada ou acesso recusado (sem cadastro ou desativado).
    if (resposta.status === 401 && caminho !== '/auth/login') {
      descartarTokenCsrf()
      aoExpirarSessao?.(problema.codigo === 'DESATIVADO' ? (problema.detail ?? null) : null)
    }

    // Token ausente ou desatualizado: busca um novo e repete uma única vez.
    if (resposta.status === 403 && problema.codigo === 'CSRF' && !repetida) {
      await carregarTokenCsrf()
      return requisicao<T>(caminho, opcoes, true)
    }

    // Recusa por perfil: o perfil pode ter mudado durante a sessão; avisa quem se registrou.
    if (resposta.status === 403 && problema.codigo === 'PERFIL') {
      aoNegarPerfil?.()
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
  fichaIp: (endereco: string) =>
    requisicao<FichaIp>(`/busca/ip?endereco=${encodeURIComponent(endereco)}`),

  resumo: () => requisicao<Resumo>('/painel/resumo'),
  ocupacaoPorDominio: () => requisicao<DominioOcupacao[]>('/painel/dominios'),

  qualidade: () => requisicao<Qualidade>('/painel/qualidade'),
  atividadePainel: () => requisicao<AtividadePainel>('/painel/atividade'),

  listarVrfs: () => requisicao<Vrf[]>('/vrfs'),

  listarDominios: () => requisicao<Dominio[]>('/dominios'),

  buscarDominio: (id: number) => requisicao<Dominio>(`/dominios/${id}`),
  listarSubRedesDaDominio: (dominioId: number) =>
    requisicao<SubRede[]>(`/dominios/${dominioId}/sub-redes`),

  buscarSubRede: (id: number) => requisicao<SubRede>(`/sub-redes/${id}`),
  listarCriticas: (incluirPequenas = false) =>
    requisicao<SubRede[]>(`/sub-redes/criticas?incluirPequenas=${incluirPequenas}`),

  listarIpsDaSubRede: (subRedeId: number) =>
    requisicao<EnderecoIp[]>(`/sub-redes/${subRedeId}/ips`),

  proximoIpLivre: (subRedeId: number) =>
    requisicao<ProximoIp>(`/sub-redes/${subRedeId}/ips/proximo-livre`),
  listarFilhas: (id: number) => requisicao<SubRede[]>(`/sub-redes/${id}/filhas`),

  criarDominio: (dados: NovoDominio) =>
    requisicao<Dominio>('/dominios', { method: 'POST', body: JSON.stringify(dados) }),
  atualizarDominio: (id: number, dados: NovoDominio) =>
    requisicao<Dominio>(`/dominios/${id}`, { method: 'PUT', body: JSON.stringify(dados) }),

  listarVlansDoDominio: (dominioId: number) =>
    requisicao<Vlan[]>(`/dominios/${dominioId}/vlans`),

  listarTodasVlans: () => requisicao<VlanResumo[]>('/vlans'),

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

  listarUsuarios: () => requisicao<UsuarioIpam[]>('/usuarios'),
  cadastrarUsuario: (email: string, perfil: Perfil) =>
    requisicao<UsuarioIpam>('/usuarios', {
      method: 'POST',
      body: JSON.stringify({ email, perfil }),
    }),
  listarAuditoriaAcesso: () => requisicao<RegistroAuditoria[]>('/usuarios/auditoria'),
  alterarPerfilUsuario: (id: number, perfil: Perfil, motivo: string) =>
    requisicao<UsuarioIpam>(`/usuarios/${id}/perfil`, {
      method: 'PUT',
      body: JSON.stringify({ perfil, motivo }),
    }),
  desativarUsuario: (id: number, motivo: string) =>
    requisicao<UsuarioIpam>(`/usuarios/${id}/desativar`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),
  reativarUsuario: (id: number, motivo: string) =>
    requisicao<UsuarioIpam>(`/usuarios/${id}/reativar`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),
  listarPendencias: (tipo: TipoPendencia, dominioId: number | null, pagina: number) => {
    const parametros = new URLSearchParams({ tipo, pagina: String(pagina) })
    if (dominioId !== null) parametros.set('dominioId', String(dominioId))
    return requisicao<Pendencias>(`/pendencias?${parametros}`)
  },

  previaExclusaoSubRede: (id: number) =>
    requisicao<PreviaExclusaoSubRede>(`/sub-redes/${id}/exclusao`),

  excluirSubRede: (id: number, motivo: string | null) =>
    requisicao<void>(`/sub-redes/${id}`, { method: 'DELETE', body: JSON.stringify({ motivo }) }),

  previaExclusaoDominio: (id: number) =>
    requisicao<PreviaExclusaoDominio>(`/dominios/${id}/exclusao`),

  excluirDominio: (id: number, motivo: string | null) =>
    requisicao<void>(`/dominios/${id}`, { method: 'DELETE', body: JSON.stringify({ motivo }) }),

  listarAuditoriaExclusoes: () => requisicao<RegistroExclusao[]>('/auditoria/exclusoes'),
  listarAuditoriaAlteracoes: () => requisicao<RegistroAlteracao[]>('/auditoria/alteracoes'),

  // Atividade no tráfego (FortiAnalyzer)
  atividadeDaSubRede: (subRedeId: number) =>
    requisicao<AtividadeSubRede>(`/sub-redes/${subRedeId}/atividade`),

  atualizarAtividade: (subRedeId: number) =>
    requisicao<Coleta>(`/sub-redes/${subRedeId}/atividade/atualizar`, { method: 'POST' }),

  buscarColeta: (id: number) => requisicao<Coleta>(`/coletas/${id}`),

  listarColetas: () => requisicao<Coleta[]>('/coletas'),
  iniciarColetaRetroativa: (dias: number) =>
    requisicao<ColetaRetroativa>(`/coletas/retroativa?dias=${dias}`, { method: 'POST' }),
}

// Converte qualquer erro capturado numa mensagem para o usuário.
export function mensagemDeErro(e: unknown): string {
  return e instanceof ErroApi ? e.message : 'Não foi possível conectar à API. Verifique se o backend está rodando.'
}
