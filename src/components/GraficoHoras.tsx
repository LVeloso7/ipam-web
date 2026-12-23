import type { IpsPorHora } from '../api/tipos'

const fmt = (n: number) => n.toLocaleString('pt-BR')
const hora = (iso: string) => `${new Date(iso).getHours().toString().padStart(2, '0')}h`

// Topo do eixo arredondado para cima, para as linhas de referência caírem em números redondos.
function topoDaEscala(maximo: number): number {
  const passo = maximo > 2000 ? 1000 : maximo > 400 ? 500 : 100
  return Math.max(passo, Math.ceil(maximo / passo) * passo)
}

export function GraficoHoras({ horas }: { horas: IpsPorHora[] }) {
  const valores = horas.map((h) => h.ips).filter((v): v is number => v !== null)
  if (valores.length === 0) {
    return <p className="vazio grafico-horas__vazio">Nenhuma coleta concluída nas últimas 24 horas.</p>
  }

  const maximo = Math.max(...valores)
  const topo = topoDaEscala(maximo)
  const pico = horas.find((h) => h.ips === maximo)!
  const ultima = [...horas].reverse().find((h) => h.ips !== null)!
  const semColeta = horas.length - valores.length
  const resumo = `IPs vistos por hora nas últimas 24 horas: pico de ${fmt(maximo)} às ${hora(pico.inicio)}, `
    + `${fmt(ultima.ips!)} na hora mais recente`
    + (semColeta > 0 ? `, ${semColeta} hora(s) sem coleta.` : '.')

  return (
    <div className="grafico-horas">
      <div className="grafico-horas__eixo" aria-hidden="true">
        <span style={{ bottom: '100%' }}>{fmt(topo)}</span>
        <span style={{ bottom: '50%' }}>{fmt(topo / 2)}</span>
      </div>
      <div className="grafico-horas__area" role="img" aria-label={resumo}>
        <span className="grafico-horas__guia" style={{ bottom: '100%' }} />
        <span className="grafico-horas__guia" style={{ bottom: '50%' }} />
        {horas.map((h, i) => {
          const fim = `${(new Date(h.inicio).getHours() + 1) % 24}`.padStart(2, '0')
          const dica = h.ips === null
            ? `${hora(h.inicio)}–${fim}h: sem coleta`
            : `${hora(h.inicio)}–${fim}h: ${fmt(h.ips)} IPs`
          const classe = h.ips === null
            ? 'grafico-horas__barra grafico-horas__barra--vazia'
            : i === horas.length - 1
              ? 'grafico-horas__barra grafico-horas__barra--ultima'
              : 'grafico-horas__barra'
          return (
            <span
              key={h.inicio}
              className={classe}
              style={h.ips === null ? undefined : { height: `${(h.ips / topo) * 100}%` }}
              title={dica}
            />
          )
        })}
      </div>
      <div className="grafico-horas__rotulos" aria-hidden="true">
        {horas.map((h, i) => <span key={h.inicio}>{i % 6 === 0 ? hora(h.inicio) : ''}</span>)}
      </div>
    </div>
  )
}