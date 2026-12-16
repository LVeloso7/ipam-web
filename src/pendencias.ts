import type { Qualidade, TipoPendencia } from './api/tipos'

interface InfoPendencia {
  rotulo: string
  explicacao: string
  campo: keyof Qualidade
}

export const PENDENCIAS: Record<TipoPendencia, InfoPendencia> = {
  SUB_REDES_SEM_GATEWAY: {
    rotulo: 'Sub-redes sem gateway',
    explicacao: 'Não contam links /30, /31 nem endereços de host.',
    campo: 'subRedesSemGateway',
  },
  SUB_REDES_SEM_VLAN: {
    rotulo: 'Sub-redes sem VLAN',
    explicacao: 'Sem a VLAN, não dá para saber em que segmento físico a rede está.',
    campo: 'subRedesSemVlan',
  },
  SUB_REDES_SEM_IPS: {
    rotulo: 'Sub-redes sem nenhum IP',
    explicacao: 'Podem ser redes com DHCP não cadastrado ou redes que não existem mais.',
    campo: 'subRedesSemIps',
  },
  IPS_SEM_HOSTNAME: {
    rotulo: 'IPs sem hostname',
    explicacao: 'Endereços em uso sem identificação do equipamento.',
    campo: 'ipsSemHostname',
  },
  IPS_SEM_RESPONSAVEL: {
    rotulo: 'IPs sem responsável',
    explicacao: 'Ninguém a quem perguntar se o endereço ainda é usado.',
    campo: 'ipsSemResponsavel',
  },
  IPS_PARA_REVISAR: {
    rotulo: 'Registros importados para revisar',
    explicacao: 'Hostnames do phpIPAM fora do padrão, guardados na descrição.',
    campo: 'ipsParaRevisar',
  },
  IPS_DESCOBERTOS: {
    rotulo: 'IPs descobertos para revisar',
    explicacao: 'Cadastrados pela coleta. Edite para torná-los permanentes; sem tráfego por 30 dias, saem sozinhos.',
    campo: 'ipsDescobertos',
  },
  IPS_NUNCA_VISTOS: {
    rotulo: 'IPs nunca vistos no tráfego',
    explicacao: 'Cadastrados e nunca encontrados pela coleta. Não contam gateways nem reservados.',
    campo: 'ipsNuncaVistos',
  },
  IPS_SEM_ATIVIDADE: {
    rotulo: 'IPs sem atividade há mais de 30 dias',
    explicacao: 'Já apareceram no tráfego, mas não no último mês. Podem estar livres.',
    campo: 'ipsSemAtividade',
  },
}

export const ORDEM_PENDENCIAS = Object.keys(PENDENCIAS) as TipoPendencia[]

// Object.hasOwn, e não "in": "toString" in {} é true, porque "in" olha o protótipo.
export function ehTipoPendencia(valor: string | null): valor is TipoPendencia {
  return valor !== null && Object.hasOwn(PENDENCIAS, valor)
}
