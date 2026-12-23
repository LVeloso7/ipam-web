import type { StatusIp } from '../api/tipos'
import { ROTULOS_STATUS } from '../rotulos'

export function SeloStatus({ status }: { status: StatusIp }) {
  return <span className={`selo selo--${status.toLowerCase()}`}>{ROTULOS_STATUS[status]}</span>
}