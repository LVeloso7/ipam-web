import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { History, RefreshCw, ShieldCheck, UserCheck, UserPlus, UserX } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { AcaoAuditoria, Coleta, Perfil, SituacaoColeta, UsuarioIpam } from '../api/tipos'
import { DialogoAcessoUsuario } from '../components/DialogoAcessoUsuario'
import { DialogoConfirmacao } from '../components/DialogoConfirmacao'
import { DialogoNovoUsuario } from '../components/DialogoNovoUsuario'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { formatarData } from '../formatar'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'

type TipoAcao = 'perfil' | 'desativar' | 'reativar'
type Aba = 'usuarios' | 'historico' | 'exclusoes' | 'alteracoes' | 'coletas'

interface AcaoAberta {
  tipo: TipoAcao
  alvo: UsuarioIpam
}

const ABAS: { aba: Aba; rotulo: string; subtitulo: string }[] = [
  { aba: 'usuarios', rotulo: 'Usuários', subtitulo: 'Quem acessa o IPAM e com qual perfil' },
  { aba: 'historico', rotulo: 'Histórico de acessos', subtitulo: 'Cadastros, mudanças de perfil e desativações' },
  { aba: 'exclusoes', rotulo: 'Exclusões', subtitulo: 'Domínios e sub-redes excluídos, com autor e motivo' },
  { aba: 'alteracoes', rotulo: 'Alterações', subtitulo: 'Mudanças de nome e descrição de domínios' },
  { aba: 'coletas', rotulo: 'Coletas', subtitulo: 'Coletas de atividade no FortiAnalyzer' },
]

const ROTULOS_ACAO: Record<AcaoAuditoria, string> = {
  REGISTRO: 'Cadastro',
  PROMOCAO_INICIAL: 'Promoção inicial',
  ALTERACAO_PERFIL: 'Alteração de perfil',
  DESATIVACAO: 'Desativação',
  REATIVACAO: 'Reativação',
}

const DESCRICOES_PERFIL: Record<Perfil, string> = {
  LEITURA: 'Consulta tudo e pede atualização da atividade.',
  OPERACAO: 'Cadastra e edita sub-redes, IPs e VLANs.',
  ADMINISTRACAO: 'Gerencia usuários, domínios, históricos e coletas.',
}

const SITUACAO_COLETA: Record<SituacaoColeta, string> = {
  EM_ANDAMENTO: 'Em andamento',
  CONCLUIDA: 'Concluída',
  FALHOU: 'Falhou',
}

const ROTULOS_CAMPO: Record<string, string> = {
  nome: 'Nome',
  descricao: 'Descrição',
}

const ROTULOS_ORIGEM: Record<Coleta['origem'], string> = {
  AGENDADA: 'Agendada',
  SOB_DEMANDA: 'Sob demanda',
  RETROATIVA: 'Retroativa',
}

function ehAba(valor: string | null): valor is Aba {
  return ABAS.some((a) => a.aba === valor)
}

function rotuloValor(valor: string | null): string {
  if (valor === null) return '—'
  if (valor in ROTULOS_PERFIL) return ROTULOS_PERFIL[valor as Perfil]
  if (valor === 'ATIVO') return 'Ativo'
  if (valor === 'INATIVO') return 'Desativado'
  return valor
}

// "3 min 5 s", "42 s"
function duracao(coleta: Coleta): string {
  if (!coleta.concluidaEm) return '—'
  const segundos = Math.max(0, Math.round(
    (new Date(coleta.concluidaEm).getTime() - new Date(coleta.iniciadaEm).getTime()) / 1000))
  const minutos = Math.floor(segundos / 60)
  return minutos > 0 ? `${minutos} min ${segundos % 60} s` : `${segundos} s`
}

// Estimativa da retroativa: cerca de 7 minutos por dia (medido na primeira execução).
function estimativa(dias: number): string {
  const minutos = dias * 7
  if (minutos < 60) return `cerca de ${minutos} min`
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return resto > 0 ? `cerca de ${horas} h ${resto} min` : `cerca de ${horas} h`
}

export function PaginaUsuarios() {
  const { usuario: eu, podeAdministrar } = useSessao()
  const [parametros] = useSearchParams()
  const abaUrl = parametros.get('aba')
  const aba: Aba = ehAba(abaUrl) ? abaUrl : 'usuarios'

  const usuarios = useCarregar(
    () => (podeAdministrar ? api.listarUsuarios() : Promise.resolve([])),
    [podeAdministrar],
  )
  const historico = useCarregar(
    () => (podeAdministrar && aba === 'historico' ? api.listarAuditoriaAcesso() : Promise.resolve([])),
    [podeAdministrar, aba],
  )
  const exclusoes = useCarregar(
    () => (podeAdministrar && aba === 'exclusoes' ? api.listarAuditoriaExclusoes() : Promise.resolve([])),
    [podeAdministrar, aba],
  )
  const alteracoes = useCarregar(
    () => (podeAdministrar && aba === 'alteracoes' ? api.listarAuditoriaAlteracoes() : Promise.resolve([])),
    [podeAdministrar, aba],
  )
  const coletas = useCarregar(
    () => (podeAdministrar && aba === 'coletas' ? api.listarColetas() : Promise.resolve([])),
    [podeAdministrar, aba],
  )

  const [acao, setAcao] = useState<AcaoAberta | null>(null)
  const [cadastrando, setCadastrando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [diasRetroativa, setDiasRetroativa] = useState(1)
  const [confirmarRetroativa, setConfirmarRetroativa] = useState(false)
  const [erroColeta, setErroColeta] = useState<string | null>(null)

  if (!podeAdministrar) {
    return <p className="alerta" role="alert">Os ajustes está disponível apenas para administradores.</p>
  }

  if (usuarios.carregando && !usuarios.dados) {
    return (
      <>
        <EsqueletoTitulo />
        <EsqueletoTabela colunas={5} />
      </>
    )
  }

  const ehEu = (u: UsuarioIpam) => u.login === eu.toLowerCase()
  const infoAba = ABAS.find((a) => a.aba === aba)!

  function concluir(mensagem: string) {
    setAcao(null)
    setCadastrando(false)
    setAviso(mensagem)
    usuarios.recarregar()
    historico.recarregar()
  }

  async function iniciarRetroativa() {
    setErroColeta(null)
    try {
      const r = await api.iniciarColetaRetroativa(diasRetroativa)
      setAviso(`Coleta retroativa iniciada: ${r.dias} dia(s), um por vez. As janelas aparecem na tabela conforme terminam.`)
      coletas.recarregar()
    } catch (e) {
      setErroColeta(mensagemDeErro(e))
    } finally {
      setConfirmarRetroativa(false)
    }
  }

  const listaUsuarios = usuarios.dados ?? []
  const ativos = listaUsuarios.filter((u) => u.ativo).length

  // Média de consultas das agendadas concluídas: mostra o efeito da coleta mais leve.
  const agendadas = (coletas.dados ?? []).filter((c) => c.origem === 'AGENDADA' && c.situacao === 'CONCLUIDA')
  const mediaConsultas = agendadas.length > 0
    ? Math.round(agendadas.reduce((soma, c) => soma + c.consultas, 0) / agendadas.length)
    : null

  function tabelaAuditoria(conteudo: React.ReactNode, carregando: boolean, vazio: boolean, nota: string) {
    return (
      <section className="quadro">
        {carregando ? <EsqueletoTabela colunas={6} /> : vazio ? (
          <p className="vazio quadro__mensagem quadro__mensagem--topo">Nenhum registro.</p>
        ) : (
          <div className="tabela-rolagem tabela-rolagem--embutida tabela-rolagem--sem-linha">{conteudo}</div>
        )}
        <p className="nota quadro__mensagem quadro__mensagem--rodape">{nota}</p>
      </section>
    )
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Ajustes</h1>
          <p className="subtitulo">{infoAba.subtitulo}</p>
        </div>
        {aba === 'usuarios' && (
          <button type="button" className="botao" onClick={() => setCadastrando(true)}>
            <UserPlus size={16} aria-hidden="true" />
            Cadastrar usuário
          </button>
        )}
      </div>

      <nav className="abas" aria-label="Ajustes">
        {ABAS.map(({ aba: a, rotulo }) => (
          <Link
            key={a}
            to={`?aba=${a}`}
            className={aba === a ? 'aba aba--ativa' : 'aba'}
            aria-current={aba === a ? 'page' : undefined}
          >
            {rotulo}
          </Link>
        ))}
      </nav>

      <div className="abas__conteudo">
        {aviso && <p className="aviso" role="status">{aviso}</p>}

        {aba === 'usuarios' ? (
          <div className="grade-lateral">
            <section className="quadro grade-lateral__principal" aria-labelledby="titulo-usuarios">
              <div className="quadro__cabecalho">
                <h2 id="titulo-usuarios" className="quadro__titulo">
                  Usuários
                  <span className="quadro__contagem">{listaUsuarios.length} cadastrados, {ativos} ativos</span>
                </h2>
              </div>
              {usuarios.erro && <p className="alerta quadro__mensagem" role="alert">{usuarios.erro}</p>}
              <div className="tabela-rolagem tabela-rolagem--embutida">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Usuário</th>
                      <th scope="col">Perfil</th>
                      <th scope="col">Situação</th>
                      <th scope="col">Último acesso</th>
                      <th scope="col">Cadastro</th>
                      <th scope="col"><span className="visualmente-oculto">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {listaUsuarios.map((u) => (
                      <tr key={u.id} className={u.ativo ? undefined : 'linha--inativa'}>
                        <td>
                          {u.login}
                        </td>
                        <td><span className={`perfil perfil--${u.perfil.toLowerCase()}`}>{ROTULOS_PERFIL[u.perfil]}</span></td>
                        <td>
                          <span className={u.ativo ? 'situacao situacao--ativa' : 'situacao situacao--inativa'}>
                            {u.ativo ? 'Ativo' : 'Desativado'}
                          </span>
                        </td>
                        <td className="celula-data">{u.ultimoAcesso ? formatarData(u.ultimoAcesso) : 'Nunca acessou'}</td>
                        <td className="celula-data">{formatarData(u.criadoEm)}</td>
                        <td className="celula-acoes">
                          {ehEu(u) ? (
                            <span className="nota-acoes">Seu acesso</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="botao-icone"
                                onClick={() => setAcao({ tipo: 'perfil', alvo: u })}
                                aria-label={`Alterar perfil de ${u.login}`}
                                title="Alterar perfil"
                              >
                                <ShieldCheck size={16} aria-hidden="true" />
                              </button>
                              {u.ativo ? (
                                <button
                                  type="button"
                                  className="botao-icone"
                                  onClick={() => setAcao({ tipo: 'desativar', alvo: u })}
                                  aria-label={`Desativar ${u.login}`}
                                  title="Desativar acesso"
                                >
                                  <UserX size={16} aria-hidden="true" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="botao-icone"
                                  onClick={() => setAcao({ tipo: 'reativar', alvo: u })}
                                  aria-label={`Reativar ${u.login}`}
                                  title="Reativar acesso"
                                >
                                  <UserCheck size={16} aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="quadro grade-lateral__lado" aria-labelledby="titulo-perfis">
              <div className="quadro__cabecalho">
                <h2 id="titulo-perfis" className="quadro__titulo">Perfis</h2>
              </div>
              <dl className="lista-perfis">
                {(Object.keys(DESCRICOES_PERFIL) as Perfil[]).map((p) => (
                  <div key={p}>
                    <dt className={`perfil perfil--${p.toLowerCase()}`}>{ROTULOS_PERFIL[p]}</dt>
                    <dd>{DESCRICOES_PERFIL[p]}</dd>
                  </div>
                ))}
              </dl>
              <p className="nota quadro__mensagem">
                Só entra quem está cadastrado e ativo. Mudanças de perfil valem na próxima ação da pessoa.
              </p>
            </section>
          </div>
        ) : aba === 'historico' ? (
          <>
            {historico.erro && <p className="alerta" role="alert">{historico.erro}</p>}
            {tabelaAuditoria(
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Ação</th>
                    <th scope="col">Usuário</th>
                    <th scope="col">Alteração</th>
                    <th scope="col">Feita por</th>
                    <th scope="col">Justificativa</th>
                  </tr>
                </thead>
                <tbody>
                  {(historico.dados ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="celula-data">{formatarData(r.ocorridoEm)}</td>
                      <td>{ROTULOS_ACAO[r.acao]}</td>
                      <td>{r.usuarioAlvo}</td>
                      <td>
                        {r.valorAnterior === null
                          ? rotuloValor(r.valorNovo)
                          : `${rotuloValor(r.valorAnterior)} → ${rotuloValor(r.valorNovo)}`}
                      </td>
                      <td>{r.autor === 'sistema' ? 'Sistema' : r.autor}</td>
                      <td>{r.motivo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>,
              historico.carregando && !historico.dados,
              historico.dados?.length === 0,
              'Exibe os 200 registros mais recentes. O histórico não pode ser alterado.',
            )}
          </>
        ) : aba === 'exclusoes' ? (
          <>
            {exclusoes.erro && <p className="alerta" role="alert">{exclusoes.erro}</p>}
            {tabelaAuditoria(
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Item</th>
                    <th scope="col">Como era</th>
                    <th scope="col">Feita por</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {(exclusoes.dados ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="celula-data">{formatarData(r.ocorridoEm)}</td>
                      <td>{r.tipo === 'DOMINIO' ? 'Domínio' : 'Sub-rede'}</td>
                      <td className={r.tipo === 'SUB_REDE' ? 'valor-mono' : undefined}>{r.identificacao}</td>
                      <td className="celula-detalhes">{r.detalhes ?? '—'}</td>
                      <td>{r.autor}</td>
                      <td>{r.motivo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>,
              exclusoes.carregando && !exclusoes.dados,
              exclusoes.dados?.length === 0,
              'Exibe as 200 exclusões mais recentes. O histórico não pode ser alterado.',
            )}
          </>
        ) : aba === 'alteracoes' ? (
          <>
            {alteracoes.erro && <p className="alerta" role="alert">{alteracoes.erro}</p>}
            {tabelaAuditoria(
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Item</th>
                    <th scope="col">Campo</th>
                    <th scope="col">Antes</th>
                    <th scope="col">Depois</th>
                    <th scope="col">Feita por</th>
                  </tr>
                </thead>
                <tbody>
                  {(alteracoes.dados ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="celula-data">{formatarData(r.ocorridoEm)}</td>
                      <td><Link to={`/dominios/${r.itemId}`}>Domínio {r.identificacao}</Link></td>
                      <td>{ROTULOS_CAMPO[r.campo] ?? r.campo}</td>
                      <td className="celula-detalhes">{r.valorAnterior ?? '—'}</td>
                      <td className="celula-detalhes">{r.valorNovo ?? '—'}</td>
                      <td>{r.autor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>,
              alteracoes.carregando && !alteracoes.dados,
              alteracoes.dados?.length === 0,
              'Exibe as 200 alterações mais recentes. O histórico não pode ser alterado.',
            )}
          </>
        ) : (
          <div className="grade-lateral">
            <section className="quadro grade-lateral__principal" aria-labelledby="titulo-coletas">
              <div className="quadro__cabecalho">
                <h2 id="titulo-coletas" className="quadro__titulo">Coletas recentes</h2>
                <div className="quadro__ferramentas">
                  {mediaConsultas !== null && (
                    <span className="quadro__nota">
                      {mediaConsultas.toLocaleString('pt-BR')} consultas por coleta agendada, em média
                    </span>
                  )}
                  <button
                    type="button"
                    className="botao-icone"
                    onClick={coletas.recarregar}
                    aria-label="Atualizar lista de coletas"
                    title="Atualizar lista"
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              {coletas.erro && <p className="alerta quadro__mensagem" role="alert">{coletas.erro}</p>}
              {coletas.carregando && !coletas.dados ? (
                <EsqueletoTabela colunas={9} />
              ) : coletas.dados && coletas.dados.length === 0 ? (
                <p className="vazio quadro__mensagem">Nenhuma coleta registrada. A coleta do FortiAnalyzer pode estar desligada.</p>
              ) : (
                <div className="tabela-rolagem tabela-rolagem--embutida">
                  <table className="tabela">
                    <thead>
                      <tr>
                        <th scope="col">Início</th>
                        <th scope="col">Origem</th>
                        <th scope="col">Situação</th>
                        <th scope="col">Período coletado</th>
                        <th scope="col" className="celula-numero">Consultas</th>
                        <th scope="col" className="celula-numero">IPs vistos</th>
                        <th scope="col" className="celula-numero">Descobertos</th>
                        <th scope="col" className="celula-numero">Expirados</th>
                        <th scope="col" className="celula-numero">Duração</th>
                        <th scope="col">Pedida por</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(coletas.dados ?? []).map((c) => (
                        <tr key={c.id}>
                          <td className="celula-data">{formatarData(c.iniciadaEm)}</td>
                          <td>{ROTULOS_ORIGEM[c.origem]}</td>
                          <td>
                            <span className={`situacao situacao--${c.situacao.toLowerCase()}`}>
                              {SITUACAO_COLETA[c.situacao]}
                            </span>
                            {c.erro && <span className="situacao__erro" title={c.erro}>{c.erro}</span>}
                          </td>
                          <td className="celula-data">
                            {c.faixa
                              ? <span className="valor-mono">{c.faixa}</span>
                              : `${formatarData(c.janelaInicio)} a ${formatarData(c.janelaFim)}`}
                          </td>
                          <td className="celula-numero">{c.consultas.toLocaleString('pt-BR')}</td>
                          <td className="celula-numero">{c.ipsRegistrados.toLocaleString('pt-BR')}</td>
                          <td className="celula-numero">{c.ipsDescobertos.toLocaleString('pt-BR')}</td>
                          <td className="celula-numero">{c.ipsExpirados.toLocaleString('pt-BR')}</td>
                          <td className="celula-numero">{duracao(c)}</td>
                          <td>{c.solicitadaPor ?? (c.origem === 'AGENDADA' ? 'Agendamento' : '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="nota quadro__mensagem quadro__mensagem--rodape">Exibe as 50 coletas mais recentes.</p>
            </section>

            <section className="quadro grade-lateral__lado" aria-labelledby="titulo-retroativa">
              <div className="quadro__cabecalho">
                <h2 id="titulo-retroativa" className="quadro__titulo">Coleta retroativa</h2>
              </div>
              <div className="quadro__corpo">
                <p className="nota retroativa__texto">
                  Busca o histórico do FortiAnalyzer em janelas de 24 horas, uma por vez.
                  Os IPs vistos entram como descobertos. Rode fora do horário de pico.
                </p>
                {erroColeta && <p className="alerta" role="alert">{erroColeta}</p>}
                <div className="retroativa__controles">
                  <label htmlFor="dias-retroativa" className="campo__rotulo">Período</label>
                  <select
                    id="dias-retroativa"
                    className="seletor"
                    value={diasRetroativa}
                    onChange={(e) => setDiasRetroativa(Number(e.target.value))}
                  >
                    <option value={1}>Último dia</option>
                    <option value={3}>Últimos 3 dias</option>
                    <option value={7}>Últimos 7 dias</option>
                    <option value={14}>Últimos 14 dias</option>
                  </select>
                  <button type="button" className="botao" onClick={() => setConfirmarRetroativa(true)}>
                    <History size={16} aria-hidden="true" />
                    Iniciar
                  </button>
                </div>
                <p className="nota">Duração estimada: {estimativa(diasRetroativa)}.</p>
              </div>
            </section>
          </div>
        )}
      </div>

      <DialogoConfirmacao
        aberto={confirmarRetroativa}
        titulo="Coleta retroativa"
        mensagem={`Buscar no FortiAnalyzer ${diasRetroativa === 1 ? 'o último dia' : `os últimos ${diasRetroativa} dias`}, uma janela de 24 horas por vez. Deve levar ${estimativa(diasRetroativa)} e roda em segundo plano. Os IPs vistos entram como descobertos.`}
        rotuloConfirmar="Iniciar"
        aoConfirmar={iniciarRetroativa}
        aoFechar={() => setConfirmarRetroativa(false)}
      />

      {cadastrando && (
        <DialogoNovoUsuario
          aoFechar={() => setCadastrando(false)}
          aoCadastrar={(email) => concluir(`${email} foi cadastrado e já pode entrar no IPAM.`)}
        />
      )}

      {acao && (
        <DialogoAcessoUsuario
          aberto
          titulo={
            acao.tipo === 'perfil'
              ? `Alterar perfil de ${acao.alvo.login}`
              : acao.tipo === 'desativar'
                ? `Desativar ${acao.alvo.login}`
                : `Reativar ${acao.alvo.login}`
          }
          descricao={
            acao.tipo === 'perfil'
              ? `Perfil atual: ${ROTULOS_PERFIL[acao.alvo.perfil]}. A mudança vale na próxima ação da pessoa.`
              : acao.tipo === 'desativar'
                ? `${acao.alvo.login} perde o acesso ao IPAM imediatamente.`
                : `${acao.alvo.login} volta a ter acesso com o perfil ${ROTULOS_PERFIL[acao.alvo.perfil]}.`
          }
          pedirPerfil={acao.tipo === 'perfil'}
          perfilAtual={acao.alvo.perfil}
          rotuloConfirmar={
            acao.tipo === 'perfil' ? 'Alterar perfil' : acao.tipo === 'desativar' ? 'Desativar acesso' : 'Reativar acesso'
          }
          perigo={acao.tipo === 'desativar'}
          salvar={(perfil, motivo) =>
            acao.tipo === 'perfil'
              ? api.alterarPerfilUsuario(acao.alvo.id, perfil, motivo)
              : acao.tipo === 'desativar'
                ? api.desativarUsuario(acao.alvo.id, motivo)
                : api.reativarUsuario(acao.alvo.id, motivo)
          }
          aoSalvar={() =>
            concluir(
              acao.tipo === 'perfil'
                ? `O perfil de ${acao.alvo.login} foi alterado.`
                : acao.tipo === 'desativar'
                  ? `O acesso de ${acao.alvo.login} foi desativado.`
                  : `O acesso de ${acao.alvo.login} foi reativado.`,
            )
          }
          aoFechar={() => setAcao(null)}
        />
      )}
    </section>
  )
}