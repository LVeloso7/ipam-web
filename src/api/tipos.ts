export interface Vrf {
  id: number
  nome: string
  rd: string | null
  descricao: string | null
}

export interface Dominio {
  id: number
  nome: string
  descricao: string | null
}

// Total e ocupados vêm como texto: redes IPv6 passam do limite de precisão do Number.
export interface Ocupacao {
  total: string
  ocupados: string
  percentual: number
}

export interface SubRede {
  id: number
  vrfId: number
  vrfNome: string
  dominioId: number
  dominioNome: string
  cidr: string
  paiId: number | null
  vlanId: number | null
  vlanNumero: number | null
  vlanNome: string | null
  vlanDominioId: number | null
  vlanDominioNome: string | null
  descricao: string | null
  criadoEm: string
  criadoPor: string
  ocupacao: Ocupacao
}

export type StatusIp = 'EM_USO' | 'RESERVADO' | 'DHCP'

// MANUAL: cadastrado ou revisado por uma pessoa. DESCOBERTO: cadastrado pela coleta.
export type OrigemIp = 'MANUAL' | 'DESCOBERTO'

export interface EnderecoIp {
  id: number
  vrfId: number
  vrfNome: string
  subRedeId: number
  subRedeCidr: string
  endereco: string
  hostname: string | null
  mac: string | null
  status: StatusIp
  descricao: string | null
  criadoEm: string
  criadoPor: string
  atualizadoEm: string | null
  atualizadoPor: string | null
  gateway: boolean
  responsavel: string | null
  origem: OrigemIp
}

export interface ProximoIp {
  subRedeId: number
  cidr: string
  endereco: string
}

export interface Resumo {
  vrfs: number
  dominios: number
  subRedes: number
  vlans: number
  enderecosIp: number
}

export interface ProblemDetail {
  status: number
  title: string
  detail?: string
  instance?: string
  erros?: Record<string, string>
  codigo?: string
}

export type TipoBusca = 'IP' | 'CIDR' | 'PREFIXO' | 'TEXTO'

export interface ResultadoBusca {
  termo: string
  tipo: TipoBusca
  subRedes: SubRede[]
  enderecos: EnderecoIp[]
}

export type SituacaoVlan = 'PADRAO' | 'DIVERGENTE' | 'LOCAL'

export interface Vlan {
  id: number
  dominioId: number
  numero: number
  nome: string
  descricao: string | null
  situacao: SituacaoVlan
  nomePadrao: string | null
  quantidadeSubRedes: number
}

export interface VlanResumo {
  id: number
  dominioId: number
  dominioNome: string
  numero: number
  nome: string
}

export interface VlanPadrao {
  id: number
  numero: number
  nome: string
  descricao: string | null
}

export interface DadosVlan {
  numero: number | null
  nome: string
  descricao: string | null
}

export interface NovoDominio {
  nome: string
  descricao: string | null
}

export interface NovaSubRede {
  dominioId: number
  cidr: string
  vlanId: number | null
  descricao: string | null
}

export type Perfil = 'LEITURA' | 'OPERACAO' | 'ADMINISTRACAO'

export interface Usuario {
  usuario: string
  perfil: Perfil
}

export interface DadosIp {
  hostname: string | null
  mac: string | null
  status: StatusIp
  gateway: boolean
  responsavel: string | null
  descricao: string | null
}

export interface NovoIp extends DadosIp {
  endereco: string
}

export interface UsuarioIpam {
  id: number
  login: string
  perfil: Perfil
  ativo: boolean
  criadoEm: string
  ultimoAcesso: string | null
}

export type AcaoAuditoria =
  | 'REGISTRO'
  | 'PROMOCAO_INICIAL'
  | 'ALTERACAO_PERFIL'
  | 'DESATIVACAO'
  | 'REATIVACAO'

export interface RegistroAuditoria {
  id: number
  ocorridoEm: string
  autor: string
  usuarioAlvo: string
  acao: AcaoAuditoria
  valorAnterior: string | null
  valorNovo: string | null
  motivo: string | null
}

export interface BlocoMapa {
  subRedeId: number
  cidr: string
  prefixo: number
  percentual: number
}

export interface DominioOcupacao {
  dominioId: number
  nome: string
  descricao: string | null
  subRedes: number
  enderecosIp: number
  vlans: number
  acimaDe85: number
  ocupacao: Ocupacao
  mapa: BlocoMapa[]
}

export interface Qualidade {
  subRedesSemVlan: number
  subRedesSemGateway: number
  ipsSemHostname: number
  ipsSemResponsavel: number
  ipsParaRevisar: number
  subRedesSemIps: number
  ipsNuncaVistos: number
  ipsSemAtividade: number
  ipsDescobertos: number
}

export type TipoPendencia =
  | 'SUB_REDES_SEM_GATEWAY'
  | 'SUB_REDES_SEM_VLAN'
  | 'SUB_REDES_SEM_IPS'
  | 'IPS_SEM_HOSTNAME'
  | 'IPS_SEM_RESPONSAVEL'
  | 'IPS_PARA_REVISAR'
  | 'IPS_NUNCA_VISTOS'
  | 'IPS_SEM_ATIVIDADE'
  | 'IPS_DESCOBERTOS'

// IP visto no tráfego, dentro de uma sub-rede, sem cadastro no IPAM.
export interface AtivoNaoCadastrado {
  endereco: string
  ultimoVisto: string
  sessoes: number
  macs: string[]
  tiposDispositivo: string[]
  subRedeId: number
  subRedeCidr: string
}

export interface Pendencias {
  tipo: TipoPendencia
  total: number
  pagina: number
  tamanhoPagina: number
  subRedes: SubRede[]
  ips: EnderecoIp[]
  ativos: AtivoNaoCadastrado[]
}

export interface PreviaExclusaoSubRede {
  cidr: string
  ips: number
  filhas: number
  destinoFilhas: string | null
  podeExcluir: boolean
  bloqueio: string | null
}

export interface PreviaExclusaoDominio {
  nome: string
  subRedes: number
  vlans: string[]
  vlansEmUsoExterno: string[]
  podeExcluir: boolean
  bloqueio: string | null
}

export type TipoExclusao = 'DOMINIO' | 'SUB_REDE'

export interface RegistroExclusao {
  id: number
  ocorridoEm: string
  autor: string
  tipo: TipoExclusao
  identificacao: string
  detalhes: string | null
  motivo: string | null
}

// ---------------------------------------------------------------
// Atividade no tráfego (FortiAnalyzer)
// ---------------------------------------------------------------

export type OrigemColeta = 'AGENDADA' | 'SOB_DEMANDA' | 'RETROATIVA'
export type SituacaoColeta = 'EM_ANDAMENTO' | 'CONCLUIDA' | 'FALHOU'

// Campos opcionais: o backend omite os nulos. Quem pediu e o erro técnico
// só chegam para a Administração.
export interface Coleta {
  id: number
  origem: OrigemColeta
  situacao: SituacaoColeta
  faixa?: string
  janelaInicio: string
  janelaFim: string
  iniciadaEm: string
  concluidaEm?: string
  consultas: number
  ipsRegistrados: number
  ipsDescobertos: number
  ipsExpirados: number
  solicitadaPor?: string
  erro?: string
}

export interface AtividadeIp {
  endereco: string
  primeiroVisto: string
  ultimoVisto: string
  sessoes: number
  hostname: string | null
  macs: string[]
  tiposDispositivo: string[]
}

export interface AtividadeSubRede {
  coletaHabilitada: boolean
  ultimaColeta: Coleta | null
  coletaEmAndamento: number | null
  atualizacaoLiberadaEm: string | null
  ips: AtividadeIp[]
}

// Tudo o que a coleta sabe sobre um IP (a ficha mostra também FortiGate e interface).
export interface AtividadeDetalhe {
  endereco: string
  primeiroVisto: string
  ultimoVisto: string
  sessoes: number
  hostname: string | null
  macs: string[]
  tiposDispositivo: string[]
  fortigates: string[]
  interfaceOrigem: string | null
}

// Cada parte pode faltar: IP sem cadastro, fora das sub-redes ou nunca visto.
export interface FichaIp {
  endereco: string
  cadastro: EnderecoIp | null
  subRede: SubRede | null
  atividade: AtividadeDetalhe | null
}

export interface RegistroAlteracao {
  id: number
  ocorridoEm: string
  autor: string
  tipo: 'DOMINIO'
  itemId: number
  identificacao: string
  campo: string
  valorAnterior: string | null
  valorNovo: string | null
}

export interface ColetaRetroativa {
  dias: number
  inicio: string
  fim: string
}

export interface IpsPorHora {
  inicio: string
  ips: number | null
}

// Campos opcionais: somem enquanto não houve nenhuma coleta concluída.
export interface AtividadePainel {
  ultimaColetaEm?: string
  consultasUltimaColeta?: number
  ativosUltimaHora?: number
  descobertosUltimaColeta?: number
  expirados24h: number
  coletas24h: number
  coletasConcluidas24h: number
  porHora: IpsPorHora[]
}