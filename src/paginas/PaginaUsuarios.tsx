import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ShieldCheck, UserCheck, UserX } from 'lucide-react'
import { api } from '../api/cliente'
import type { AcaoAuditoria, Perfil, UsuarioIpam } from '../api/tipos'
import { DialogoAcessoUsuario } from '../components/DialogoAcessoUsuario'
import { EsqueletoTabela, EsqueletoTitulo } from '../components/Esqueleto'
import { formatarData } from '../formatar'
import { ROTULOS_PERFIL, useSessao } from '../sessao'
import { useCarregar } from '../useCarregar'

type TipoAcao = 'perfil' | 'desativar' | 'reativar'

interface AcaoAberta {
  tipo: TipoAcao
  alvo: UsuarioIpam
}

const ROTULOS_ACAO: Record<AcaoAuditoria, string> = {
  REGISTRO: 'Primeiro acesso',
  PROMOCAO_INICIAL: 'Promoção inicial',
  ALTERACAO_PERFIL: 'Alteração de perfil',
  DESATIVACAO: 'Desativação',
  REATIVACAO: 'Reativação',
}

function rotuloValor(valor: string | null): string {
  if (valor === null) return '—'
  if (valor in ROTULOS_PERFIL) return ROTULOS_PERFIL[valor as Perfil]
  if (valor === 'ATIVO') return 'Ativo'
  if (valor === 'INATIVO') return 'Desativado'
  return valor
}

export function PaginaUsuarios() {
  const { usuario: eu, podeAdministrar } = useSessao()
  const [parametros] = useSearchParams()
  const abaUrl = parametros.get('aba')
  const aba = abaUrl === 'historico' || abaUrl === 'exclusoes' ? abaUrl : 'usuarios'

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

  const [acao, setAcao] = useState<AcaoAberta | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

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
    setAviso(mensagem)
    usuarios.recarregar()
    historico.recarregar()
  }

  return (
    <section>
      <div className="cabecalho-pagina">
        <div>
          <h1 className="titulo">Administração</h1>
        </div>
      </div>

      <nav className="abas" aria-label="Gestão de usuários">
        <Link
          to="?aba=usuarios"
          className={aba === 'usuarios' ? 'aba aba--ativa' : 'aba'}
          aria-current={aba === 'usuarios' ? 'page' : undefined}
        >
          Usuários
        </Link>

        <Link
          to="?aba=historico"
          className={aba === 'historico' ? 'aba aba--ativa' : 'aba'}
          aria-current={aba === 'historico' ? 'page' : undefined}
        >
          Histórico de acessos
        </Link>

        <Link
          to="?aba=exclusoes"
          className={aba === 'exclusoes' ? 'aba aba--ativa' : 'aba'}
          aria-current={aba === 'exclusoes' ? 'page' : undefined}
        >
          Exclusões
        </Link>
      </nav>

      {aviso && <p className="aviso" role="status">{aviso}</p>}

            {aba === 'usuarios' ? (
        <>
          {usuarios.erro && <p className="alerta" role="alert">{usuarios.erro}</p>}
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Usuário</th>
                  <th scope="col">Perfil</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Último acesso</th>
                  <th scope="col">Primeiro acesso</th>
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
            Uma pessoa aparece aqui depois do primeiro acesso, sempre com o perfil Leitura.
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
      ) : (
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
                ? `${acao.alvo.login} perde o acesso ao IPAM imediatamente, mesmo continuando no grupo do Entra ID.`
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