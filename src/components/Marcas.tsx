// O logo do IPAM: a barra do prefixo CIDR (o "/" de 10.0.0.0/24) dentro de um
// bloco de endereços, com o ponto âmbar no canto. As cores vêm do tema.
export function Marca({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true">
      <rect className="marca__bloco" x="2" y="2" width="20" height="20" rx="3" fill="none" strokeWidth="2.2" />
      <path className="marca__barra" d="M14.6 6.2 9.4 17.8" fill="none" strokeWidth="2.8" strokeLinecap="round" />
      <rect className="marca__ponto" x="15.5" y="15.5" width="3.6" height="3.6" rx="0.8" />
    </svg>
  )
}