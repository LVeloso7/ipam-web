import { Star } from 'lucide-react'
import { useFavoritos } from '../favoritos'

export function BotaoFavorito({ dominioId, nome }: { dominioId: number; nome: string }) {
  const { favoritos, alternar } = useFavoritos()
  const ativo = favoritos.has(dominioId)
  const rotulo = ativo ? `Tirar ${nome} dos favoritos` : `Adicionar ${nome} aos favoritos`

  return (
    <button
      type="button"
      className={ativo ? 'botao-icone botao-favorito botao-favorito--ativo' : 'botao-icone botao-favorito'}
      onClick={() => alternar(dominioId)}
      aria-pressed={ativo}
      aria-label={rotulo}
      title={rotulo}
    >
      <Star size={16} fill={ativo ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}