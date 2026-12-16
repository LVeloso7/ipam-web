import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { AtivoNaoCadastrado, EnderecoIp, SubRede, TipoPendencia } from '../api/tipos'
import { listaCurta, tempoRelativo, useAgora } from '../atividade'
import { BarraOcupacao } from '../components/BarraOcupacao'
import { Cidr } from '../components/Cidr'
import { DialogoIp } from '../components/DialogoIp'
import { EsqueletoTabela } from '../components/Esqueleto'
import { SeloDominioVlan } from '../components/SeloDominioVlan'
import { formatarData } from '../formatar'
import { ORDEM_PENDENCIAS, PENDENCIAS, ehTipoPendencia } from '../pendencias'
import { useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'

// Editar um IP cadastrado ou cadastrar um IP visto no tráfego: o diálogo é o mesmo.
interface Edicao {
  ip: EnderecoIp | null
  endereco: string | null
  subRede: SubRede
}

export function PaginaPendencias() {
  const { podeOperar } = useSessao()
  const [parametros, setParametros] = useSearchParams()
  const agora = useAgora(60_000)

  // Tudo vem da URL: dá para compartilhar o link de uma lista filtrada.
  const tipoUrl = parametros.get('tipo')
  const tipo: TipoPendencia = ehTipoPendencia(tipoUrl) ? tipoUrl : 'SUB_REDES_SEM_GATEWAY'
  const dominioUrl = Number(parametros.get('dominio'))
  const dominioId = Number.isInteger(dominioUrl) && dominioUrl > 0 ? dominioUrl : null
  const paginaUrl = Number(parametros.get('pagina'))
  const pagina = Number.isInteger(paginaUrl) && paginaUrl > 0 ? paginaUrl : 0

  const dominios = useCarregar(() => api.listarDominios(), [])
  const pendencias = useCarregar(
    () => api.listarPendencias(tipo, dominioId, pagina),
    [tipo, dominioId, pagina],
  )

  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const info = PENDENCIAS[tipo]
  const dados = pendencias.dados
  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.tamanhoPagina)) : 1

  function mudar(novos: Record<string, string | null>) {
    const proximos = new URLSearchParams(parametros)
    for (const [chave, valor] of Object.entries(novos)) {
      if (valor === null) proximos.delete(chave)
      else proximos.set(chave, valor)
    }
    setAviso(null)
    setParametros(proximos)
  }

  // O diálogo de IP precisa da sub-rede inteira; busca só quando for usar.
  async function abrirDialogo(subRedeId: number, ip: EnderecoIp | null, endereco: string | null) {
    setErro(null)
    try {
      setEdicao({ ip, endereco, subRede: await api.buscarSubRede(subRedeId) })
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  const editar = (ip: EnderecoIp) => abrirDialogo(ip.subRedeId, ip, null)
  const cadastrar = (ativo: AtivoNaoCadastrado) => abrirDialogo(ativo.subRedeId, null, ativo.endereco)

  return (
    <section>
      <nav className="migalhas" aria-label="Localização">
        <Link to="/">Painel</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Pendências</span>
      </nav>

      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">{info.rotulo}</h1>
          <p className="subtitulo">
            {info.explicacao}
            {dados && ` · ${dados.total.toLocaleString('pt-BR')} encontrados`}
          </p>
        </div>
      </div>

      <div className="comandos">
        <div className="comandos__grupo">
          <label htmlFor="pendencia-tipo" className="visualmente-oculto">Tipo de pendência</label>
          <select
            id="pendencia-tipo"
            className="seletor"
            value={tipo}
            onChange={(e) => mudar({ tipo: e.target.value, pagina: null })}
          >
            {ORDEM_PENDENCIAS.map((t) => (
              <option key={t} value={t}>{PENDENCIAS[t].rotulo}</option>
            ))}
          </select>
          <label htmlFor="pendencia-dominio" className="visualmente-oculto">Domínio</label>
          <select
            id="pendencia-dominio"
            className="seletor"
            value={dominioId ?? ''}
            onChange={(e) => mudar({ dominio: e.target.value || null, pagina: null })}
          >
            <option value="">Todos os domínios</option>
            {(dominios.dados ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>
        </div>
      </div>

      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {erro && <p className="alerta" role="alert">{erro}</p>}
      {pendencias.erro && <p className="alerta" role="alert">{pendencias.erro}</p>}

      {!dados ? (
        <EsqueletoTabela />
      ) : dados.total === 0 ? (
        <p className="vazio">Nenhuma pendência deste tipo{dominioId !== null && ' neste domínio'}.</p>
      ) : dados.subRedes.length > 0 ? (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Sub-rede</th>
                <th scope="col">Domínio</th>
                <th scope="col">Descrição</th>
                <th scope="col">VLAN</th>
                <th scope="col">Ocupação</th>
              </tr>
            </thead>
            <tbody>
              {dados.subRedes.map((s) => (
                <tr key={s.id}>
                  <td><Link to={`/sub-redes/${s.id}`} className="cidr"><Cidr cidr={s.cidr} /></Link></td>
                  <td><Link to={`/dominios/${s.dominioId}`}>{s.dominioNome}</Link></td>
                  <td>{s.descricao ?? '—'}</td>
                  <td>
                    {s.vlanNumero !== null ? `${s.vlanNumero} (${s.vlanNome})` : '—'}
                    <SeloDominioVlan subRede={s} />
                  </td>
                  <td><BarraOcupacao ocupacao={s.ocupacao} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : dados.ativos.length > 0 ? (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Endereço</th>
                <th scope="col">Sub-rede</th>
                <th scope="col">Visto por último</th>
                <th scope="col">Sessões</th>
                <th scope="col">MAC</th>
                <th scope="col">Tipo de dispositivo</th>
                {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {dados.ativos.map((a) => (
                <tr key={a.endereco}>
                  <td className="numerico">{a.endereco}</td>
                  <td>
                    <Link to={`/sub-redes/${a.subRedeId}`} className="cidr"><Cidr cidr={a.subRedeCidr} /></Link>
                  </td>
                  <td title={formatarData(a.ultimoVisto)}>{tempoRelativo(a.ultimoVisto, agora)}</td>
                  <td className="numerico">{a.sessoes.toLocaleString('pt-BR')}</td>
                  <td className="numerico" title={a.macs.join(', ') || undefined}>{listaCurta(a.macs)}</td>
                  <td title={a.tiposDispositivo.join(', ') || undefined}>{listaCurta(a.tiposDispositivo)}</td>
                  {podeOperar && (
                    <td className="celula-acoes">
                      <button type="button" className="botao botao--sutil" onClick={() => cadastrar(a)}>
                        <Plus size={16} aria-hidden="true" />
                        Cadastrar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Endereço</th>
                <th scope="col">Sub-rede</th>
                <th scope="col">Hostname</th>
                <th scope="col">Responsável</th>
                <th scope="col">Descrição</th>
                {podeOperar && <th scope="col"><span className="visualmente-oculto">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {dados.ips.map((ip) => (
                <tr key={ip.id}>
                  <td className="numerico">{ip.endereco}</td>
                  <td>
                    <Link to={`/sub-redes/${ip.subRedeId}`} className="cidr"><Cidr cidr={ip.subRedeCidr} /></Link>
                  </td>
                  <td>{ip.hostname ?? '—'}</td>
                  <td>{ip.responsavel ?? '—'}</td>
                  <td className="celula-descricao">{ip.descricao ?? '—'}</td>
                  {podeOperar && (
                    <td className="celula-acoes">
                      <button
                        type="button"
                        className="botao-icone"
                        onClick={() => editar(ip)}
                        aria-label={`Editar ${ip.endereco}`}
                        title="Editar"
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dados && totalPaginas > 1 && (
        <nav className="paginacao" aria-label="Paginação">
          <button
            type="button"
            className="botao botao--sutil"
            disabled={pagina === 0}
            onClick={() => mudar({ pagina: pagina - 1 > 0 ? String(pagina - 1) : null })}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Anterior
          </button>
          <span className="paginacao__posicao">
            Página {pagina + 1} de {totalPaginas}
          </span>
          <button
            type="button"
            className="botao botao--sutil"
            disabled={pagina + 1 >= totalPaginas}
            onClick={() => mudar({ pagina: String(pagina + 1) })}
          >
            Próxima
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}

      {edicao && (
        <DialogoIp
          aberto
          subRede={edicao.subRede}
          ip={edicao.ip}
          enderecoSugerido={edicao.endereco}
          aoFechar={() => setEdicao(null)}
          aoSalvar={(salvo) => {
            setEdicao(null)
            setAviso(edicao.ip ? `O IP ${salvo.endereco} foi atualizado.` : `O IP ${salvo.endereco} foi cadastrado.`)
            pendencias.recarregar()
          }}
        />
      )}
    </section>
  )
}
