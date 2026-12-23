import type { StatusIp } from './api/tipos'

export const ROTULOS_STATUS: Record<StatusIp, string> = {
  EM_USO: 'Em uso',
  RESERVADO: 'Reservado',
  DHCP: 'DHCP',
}