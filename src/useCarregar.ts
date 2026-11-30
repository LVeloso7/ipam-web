import { useCallback, useEffect, useRef, useState } from 'react'
import { mensagemDeErro } from './api/cliente'

interface Estado<T> {
  dados: T | null
  carregando: boolean
  erro: string | null
}

// Busca dados quando as dependências mudam, ignorando respostas de buscas anteriores.
// "recarregar" busca de novo mantendo os dados atuais na tela até os novos chegarem.
export function useCarregar<T>(carregar: () => Promise<T>, dependencias: unknown[]) {
  const [estado, setEstado] = useState<Estado<T>>({ dados: null, carregando: true, erro: null })
  const [versao, setVersao] = useState(0)
  const ultimaChave = useRef<string | null>(null)

  useEffect(() => {
    // Dependências novas (outra seção, outra sub-rede): descarta os dados antigos.
    // Mesmas dependências (recarga): mantém os dados até os novos chegarem.
    const chave = JSON.stringify(dependencias)
    const mudou = chave !== ultimaChave.current
    ultimaChave.current = chave

    let cancelado = false
    setEstado((anterior) => ({
      dados: mudou ? null : anterior.dados,
      carregando: true,
      erro: null,
    }))

    carregar()
      .then((dados) => {
        if (!cancelado) setEstado({ dados, carregando: false, erro: null })
      })
      .catch((e: unknown) => {
        if (!cancelado) setEstado({ dados: null, carregando: false, erro: mensagemDeErro(e) })
      })

    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencias, versao])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])

  return { ...estado, recarregar }
}