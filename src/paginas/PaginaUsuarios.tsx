import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ShieldCheck, UserCheck, UserPlus, UserX, History } from 'lucide-react'
import { api, mensagemDeErro } from '../api/cliente'
import type { AcaoAuditoria, Coleta, Perfil, SituacaoColeta, UsuarioIpam } from '../api/tipos'
import { DialogoAcessoUsuario } from '../components/DialogoAcessoUsuario'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { formatarData } from '../formatar'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'
import { DialogoConfirmacao } from '../components/DialogoConfirmacao'
import { DialogoNovoUsuario } from '../components/DialogoNovoUsuario'

type TipoAcao = 'perfil' | 'desativar' | 'reativar'
type Aba = 'usuarios' | 'historico' | 'exclusoes' | 'alteracoes' | 'coletas'

interface AcaoAberta {
  tipo: TipoAcao
  alvo: UsuarioIpam
}

const ABAS: { aba: Aba; rotulo: string }[] = [
  { aba: 'usuarios', rotulo: 'Usuários' },
  { aba: 'historico', rotulo: 'Histórico de acessos' },
  { aba: 'exclusoes', rotulo: 'Exclusões' },
  { aba: 'alteracoes', rotulo: 'Alterações' },
  { aba: 'coletas', rotulo: 'Coletas' },
]

const ROTULOS_ACAO: Record<AcaoAuditoria, string> = {
  REGISTRO: 'Cadastro',
  PROMOCAO_INICIAL: 'Promoção inicial',
  ALTERACAO_PERFIL: 'Alteração de perfil',
  DESATIVACAO: 'Desativação',
  REATIVACAO: 'Reativação',
}

const SITUACAO_COLETA: Record<SituacaoColeta, { rotulo: string; classe: string }> = {
  EM_ANDAMENTO: { rotulo: 'Em andamento', classe: 'selo' },
  CONCLUIDA: { rotulo: 'Concluída', classe: 'selo selo--ativo' },
  FALHOU: { rotulo: 'Falhou', classe: 'selo selo--inativo' },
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
    return (
      <p className="alerta" role="alert">
        A gestão de usuários está disponível apenas para administradores.
      </p>
    )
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
      setAviso(`Coleta retroativa iniciada: ${r.dias} dia(s), um por vez. As janelas aparecem nesta tabela conforme terminam.`)
      coletas.recarregar()
    } catch (e) {
      setErroColeta(mensagemDeErro(e))
    } finally {
      setConfirmarRetroativa(false)
    }
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Administração</h1>
        </div>
      </div>

      <nav className="abas" aria-label="Administração">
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

      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {aba === 'usuarios' ? (
        <>
          <div className="comandos">
            <div className="comandos__grupo">
              <button type="button" className="botao" onClick={() => setCadastrando(true)}>
                <UserPlus size={16} aria-hidden="true" />
                Cadastrar usuário
              </button>
            </div>
          </div>
          {usuarios.erro && <p className="alerta" role="alert">{usuarios.erro}</p>}
          <div className="tabela-rolagem">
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
                {(usuarios.dados ?? []).map((u) => (
                  <tr key={u.id} className={u.ativo ? undefined : 'linha--inativa'}>
                    <td>
                      {u.login}
                      {ehEu(u) && <span className="selo selo--voce">Você</span>}
                    </td>
                    <td><span className="selo selo--perfil">{ROTULOS_PERFIL[u.perfil]}</span></td>
                    <td>
                      <span className={u.ativo ? 'selo selo--ativo' : 'selo selo--inativo'}>
                        {u.ativo ? 'Ativo' : 'Desativado'}
                      </span>
                    </td>
                    <td>{u.ultimoAcesso ? formatarData(u.ultimoAcesso) : '—'}</td>
                    <td>{formatarData(u.criadoEm)}</td>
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
          <p className="nota">
            Só acessa o IPAM quem está cadastrado aqui e ativo. Quem não tem cadastro é recusado,
            mesmo com usuário e senha corretos.
          </p>
        </>
      ) : aba === 'historico' ? (
        <>
          {historico.erro && <p className="alerta" role="alert">{historico.erro}</p>}
          {historico.carregando && !historico.dados ? (
            <EsqueletoTabela colunas={6} />
          ) : (
            <div className="tabela-rolagem">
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
                      <td className="numerico">{formatarData(r.ocorridoEm)}</td>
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
              </table>
            </div>
          )}
          <p className="nota">Exibe os 200 registros mais recentes. O histórico não pode ser alterado.</p>
        </>
      ) : aba === 'exclusoes' ? (
        <>
          {exclusoes.erro && <p className="alerta" role="alert">{exclusoes.erro}</p>}
          {exclusoes.carregando && !exclusoes.dados ? (
            <EsqueletoTabela colunas={6} />
          ) : exclusoes.dados && exclusoes.dados.length === 0 ? (
            <p className="vazio">Nenhuma exclusão registrada.</p>
          ) : (
            <div className="tabela-rolagem">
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
                      <td className="numerico">{formatarData(r.ocorridoEm)}</td>
                      <td>{r.tipo === 'DOMINIO' ? 'Domínio' : 'Sub-rede'}</td>
                      <td className="numerico">{r.identificacao}</td>
                      <td className="celula-detalhes">{r.detalhes ?? '—'}</td>
                      <td>{r.autor}</td>
                      <td>{r.motivo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="nota">Exibe as 200 exclusões mais recentes. O histórico não pode ser alterado.</p>
        </>
      ) : aba === 'alteracoes' ? (
        <>
          {alteracoes.erro && <p className="alerta" role="alert">{alteracoes.erro}</p>}
          {alteracoes.carregando && !alteracoes.dados ? (
            <EsqueletoTabela colunas={6} />
          ) : alteracoes.dados && alteracoes.dados.length === 0 ? (
            <p className="vazio">Nenhuma alteração registrada.</p>
          ) : (
            <div className="tabela-rolagem">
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
                      <td className="numerico">{formatarData(r.ocorridoEm)}</td>
                      <td>
                        <Link to={`/dominios/${r.itemId}`}>Domínio {r.identificacao}</Link>
                      </td>
                      <td>{ROTULOS_CAMPO[r.campo] ?? r.campo}</td>
                      <td className="celula-detalhes">{r.valorAnterior ?? '—'}</td>
                      <td className="celula-detalhes">{r.valorNovo ?? '—'}</td>
                      <td>{r.autor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="nota">Exibe as 200 alterações mais recentes. O histórico não pode ser alterado.</p>
        </>
      ) : (
        <>
          <div className="comandos">
            <div className="comandos__grupo">
              <label htmlFor="dias-retroativa" className="visualmente-oculto">Dias para buscar</label>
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
              <button type="button" className="botao botao--sutil" onClick={() => setConfirmarRetroativa(true)}>
                <History size={16} aria-hidden="true" />
                Coleta retroativa
              </button>
              <button type="button" className="botao botao--sutil" onClick={coletas.recarregar}>
                Atualizar lista
              </button>
            </div>
          </div>
          {erroColeta && <p className="alerta" role="alert">{erroColeta}</p>}
          {coletas.erro && <p className="alerta" role="alert">{coletas.erro}</p>}
          {coletas.carregando && !coletas.dados ? (
            <EsqueletoTabela colunas={12} />
          ) : coletas.dados && coletas.dados.length === 0 ? (
            <p className="vazio">Nenhuma coleta registrada. A coleta do FortiAnalyzer pode estar desligada.</p>
          ) : (
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Início</th>
                    <th scope="col">Origem</th>
                    <th scope="col">Faixa</th>
                    <th scope="col">Período coletado</th>
                    <th scope="col">Situação</th>
                    <th scope="col">Duração</th>
                    <th scope="col">Consultas</th>
                    <th scope="col">IPs vistos</th>
                    <th scope="col">Descobertos</th>
                    <th scope="col">Expirados</th>
                    <th scope="col">Pedida por</th>
                    <th scope="col">Erro</th>
                  </tr>
                </thead>
                <tbody>
                  {(coletas.dados ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="numerico">{formatarData(c.iniciadaEm)}</td>
                      <td>{ROTULOS_ORIGEM[c.origem]}</td>
                      <td className="numerico">{c.faixa ?? 'Todas as faixas'}</td>
                      <td className="numerico">{formatarData(c.janelaInicio)} a {formatarData(c.janelaFim)}</td>
                      <td>
                        <span className={SITUACAO_COLETA[c.situacao].classe}>{SITUACAO_COLETA[c.situacao].rotulo}</span>
                      </td>
                      <td className="numerico">{duracao(c)}</td>
                      <td className="numerico">{c.consultas.toLocaleString('pt-BR')}</td>
                      <td className="numerico">{c.ipsRegistrados.toLocaleString('pt-BR')}</td>
                      <td className="numerico">{c.ipsDescobertos.toLocaleString('pt-BR')}</td>
                      <td className="numerico">{c.ipsExpirados.toLocaleString('pt-BR')}</td>
                      <td>{c.solicitadaPor ?? (c.origem === 'AGENDADA' ? 'Agendamento' : '—')}</td>
                      <td className="celula-detalhes">{c.erro ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="nota">Exibe as 50 coletas mais recentes, agendadas e sob demanda.</p>
        </>
      )}
      <DialogoConfirmacao
        aberto={confirmarRetroativa}
        titulo="Coleta retroativa"
        mensagem={`Buscar no FortiAnalyzer ${diasRetroativa === 1 ? 'o último dia' : `os últimos ${diasRetroativa} dias`}, uma janela de 24 horas por vez. Cada dia pode levar alguns minutos e roda em segundo plano. Os IPs vistos entram como descobertos.`}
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