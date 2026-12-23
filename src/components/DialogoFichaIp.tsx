import { Dialogo } from './Dialogo'
import { FichaIp } from './FichaIp'

interface Props {
  endereco: string
  aoFechar: () => void
  aoAlterar?: () => void
}

// A ficha do IP numa janela lateral, para telas sem espaço de coluna (busca, pendências).
export function DialogoFichaIp({ endereco, aoFechar, aoAlterar }: Props) {
  return (
    <Dialogo aberto variante="lateral" titulo={`IP ${endereco}`} aoFechar={aoFechar}>
      <FichaIp key={endereco} endereco={endereco} aoFechar={aoFechar} aoAlterar={aoAlterar} />
    </Dialogo>
  )
}