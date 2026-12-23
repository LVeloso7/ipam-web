import { useCallback, useEffect, useState } from 'react'

/*
 * Domínios favoritos, por navegador: aparecem nos atalhos do menu lateral.
 * Ficam no localStorage: é preferência de quem usa, não dado da rede, e não exige
 * permissão de escrita no servidor (o perfil Leitura também marca).
 */
const CHAVE = 'ipam-favoritos'
const EVENTO = 'ipam-favoritos'

// O localStorage pode ter sido alterado à mão: aceita só números inteiros.
function ler(): Set<number> {
  try {
    const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    return new Set(Array.isArray(bruto) ? bruto.filter((x): x is number => Number.isInteger(x)) : [])
  } catch {
    return new Set()
  }
}

function gravar(ids: Set<number>) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...ids]))
  } catch {
    // Sem armazenamento (modo privado restrito): vale só até recarregar a página.
  }
  window.dispatchEvent(new Event(EVENTO))
}

export function useFavoritos() {
  const [favoritos, setFavoritos] = useState(ler)

  // Marcar num cartão atualiza o menu na hora; "storage" cobre outra aba aberta.
  useEffect(() => {
    const atualizar = () => setFavoritos(ler())
    window.addEventListener(EVENTO, atualizar)
    window.addEventListener('storage', atualizar)
    return () => {
      window.removeEventListener(EVENTO, atualizar)
      window.removeEventListener('storage', atualizar)
    }
  }, [])

  const alternar = useCallback((id: number) => {
    const atual = ler()
    if (atual.has(id)) atual.delete(id)
    else atual.add(id)
    gravar(atual)
  }, [])

  return { favoritos, alternar }
}