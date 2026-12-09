import { Network } from 'lucide-react'

export function PaginaDominios() {
  return (
    <div className="escolha-dominio">
      <Network size={40} strokeWidth={1.25} aria-hidden="true" />
      <h1 className="titulo">Domínios</h1>
      <p className="subtitulo">Escolha um domínio na lista ao lado para ver as sub-redes e VLANs dele.</p>
    </div>
  )
}