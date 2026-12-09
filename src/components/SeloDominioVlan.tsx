import type { SubRede } from '../api/tipos'

// Só aparece quando a VLAN é de outro domínio. No caso normal, não polui a tela.
export function SeloDominioVlan({ subRede }: { subRede: SubRede }) {
  if (subRede.vlanDominioId === null || subRede.vlanDominioId === subRede.dominioId) {
    return null
  }
  return (
    <span className="selo-dominio" title="VLAN compartilhada com outro domínio">
      <span className="so-leitor-tela">VLAN do domínio </span>
      {subRede.vlanDominioNome}
    </span>
  )
}