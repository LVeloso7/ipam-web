/*
 * Grade decorativa que cobre a tela de entrada. Tons quase do fundo; algumas células
 * acendem devagar, como endereços aparecendo no tráfego. Some perto do centro (CSS).
 * Disposição fixa, sem Math.random: a mesma em toda visita.
 * 2.400 células cobrem até uma tela 4K com folga; o que sobra fica fora da área visível.
 */
const TOTAL = 2400

function fracao(valor: number): number {
  return valor - Math.floor(valor)
}

const CELULAS = Array.from({ length: TOTAL }, (_, i) => {
  const r = fracao(Math.sin(i * 12.9898) * 43758.5453)
  const nivel = r < 0.44 ? 0 : r < 0.74 ? 1 : r < 0.93 ? 2 : r < 0.99 ? 3 : 4
  const s = fracao(Math.sin(i * 78.233) * 12345.6789)
  const viva = s < 0.035
  // Atraso negativo: cada célula já começa num ponto diferente do ciclo.
  return { nivel, viva, atraso: viva ? `${(-s * 200).toFixed(1)}s` : undefined }
})

export function GradeEnderecos() {
  return (
    <div className="grade-fundo" aria-hidden="true">
      {CELULAS.map((c, i) => (
        <span
          key={i}
          data-nivel={c.nivel}
          className={c.viva ? 'grade-fundo__viva' : undefined}
          style={c.atraso ? { animationDelay: c.atraso } : undefined}
        />
      ))}
    </div>
  )
}