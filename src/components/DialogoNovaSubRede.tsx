import { type FormEvent, useId, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { Dominio, SubRede } from '../api/tipos'
import { useCarregar } from '../useCarregar'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  dominio: Dominio
  vrfSugeridaId: number | null
  aoFechar: () => void
  aoCriar: (subRede: SubRede) => void
}

export function DialogoNovaSubRede({ aberto, dominio, vrfSugeridaId, aoFechar, aoCriar }: Props) {
  const id = useId()

  // As listas só são buscadas quando o diálogo abre.
  const vrfs = useCarregar(
    () => (aberto ? api.listarVrfs() : Promise.resolve([])),
    [aberto],
  )
  const vlans = useCarregar(
    () => (aberto ? api.listarVlansDaDominio(dominio.id) : Promise.resolve([])),
    [aberto, dominio.id],
  )

  const [vrfId, setVrfId] = useState('')
  const [cidr, setCidr] = useState('')
  const [vlanId, setVlanId] = useState('')
  const [unidade, setUnidade] = useState('')
  const [descricao, setDescricao] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Enquanto o usuário não escolher, vale a VRF sugerida, ou a primeira da lista.
  const vrfEscolhida = vrfId || String(vrfSugeridaId ?? vrfs.dados?.[0]?.id ?? '')

  function limpar() {
    setVrfId('')
    setCidr('')
    setVlanId('')
    setUnidade('')
    setDescricao('')
    setErros({})
    setErroGeral(null)
  }

  function fechar() {
    limpar()
    aoFechar()
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)
    try {
      const subRede = await api.criarSubRede(Number(vrfEscolhida), {
        dominioId: dominio.id,
        cidr,
        vlanId: vlanId ? Number(vlanId) : null,
        unidade: unidade.trim() || null,
        descricao: descricao.trim() || null,
      })
      limpar()
      aoCriar(subRede)
    } catch (e) {
      if (e instanceof ErroApi && e.erros) {
        setErros(e.erros)
      } else {
        setErroGeral(mensagemDeErro(e))
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialogo aberto={aberto} titulo={`Nova sub-rede em ${dominio.nome}`} aoFechar={fechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <div className="formulario__linha">
          <Campo
            id={`${id}-cidr`}
            rotulo="Endereço da rede"
            obrigatorio
            dica="Com a máscara, como 10.0.5.0/24."
            erro={erros.cidr}
          >
            <input
              id={`${id}-cidr`}
              value={cidr}
              onChange={(e) => setCidr(e.target.value)}
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(erros.cidr)}
              aria-describedby={`${id}-cidr-mensagem`}
            />
          </Campo>

          <Campo
            id={`${id}-vrf`}
            rotulo="VRF"
            dica="O espaço de endereçamento da rede."
          >
            <select
              id={`${id}-vrf`}
              value={vrfEscolhida}
              onChange={(e) => setVrfId(e.target.value)}
              aria-describedby={`${id}-vrf-mensagem`}
            >
              {(vrfs.dados ?? []).map((vrf) => (
                <option key={vrf.id} value={vrf.id}>{vrf.nome}</option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="formulario__linha">
          <Campo
            id={`${id}-vlan`}
            rotulo="VLAN"
            dica={vlans.dados?.length ? undefined : 'Esta seção ainda não tem VLANs.'}
            erro={erros.vlanId}
          >
            <select
              id={`${id}-vlan`}
              value={vlanId}
              onChange={(e) => setVlanId(e.target.value)}
              aria-invalid={Boolean(erros.vlanId)}
              aria-describedby={`${id}-vlan-mensagem`}
            >
              <option value="">Sem VLAN</option>
              {(vlans.dados ?? []).map((vlan) => (
                <option key={vlan.id} value={vlan.id}>
                  {vlan.numero} ({vlan.nome})
                </option>
              ))}
            </select>
          </Campo>

          <Campo id={`${id}-unidade`} rotulo="Unidade" erro={erros.unidade}>
            <input
              id={`${id}-unidade`}
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
              maxLength={100}
              aria-invalid={Boolean(erros.unidade)}
              aria-describedby={`${id}-unidade-mensagem`}
            />
          </Campo>
        </div>

        <Campo
          id={`${id}-descricao`}
          rotulo="Descrição"
          dica="A posição na hierarquia é calculada automaticamente pelo endereço."
          erro={erros.descricao}
        >
          <textarea
            id={`${id}-descricao`}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            maxLength={2000}
            aria-invalid={Boolean(erros.descricao)}
            aria-describedby={`${id}-descricao-mensagem`}
          />
        </Campo>

        <div className="formulario__acoes">
          <button type="button" className="botao botao--secundario" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Criando...' : 'Criar sub-rede'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}