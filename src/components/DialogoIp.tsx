import { type FormEvent, useEffect, useId, useState } from 'react'
import { api, ErroApi, mensagemDeErro } from '../api/cliente'
import type { EnderecoIp, StatusIp, SubRede } from '../api/tipos'
import { Campo } from './Campo'
import { Dialogo } from './Dialogo'

interface Props {
  aberto: boolean
  subRede: SubRede
  ip: EnderecoIp | null
  enderecoSugerido: string | null
  aoFechar: () => void
  aoSalvar: (ip: EnderecoIp) => void
}

const OPCOES_STATUS: { valor: StatusIp; rotulo: string }[] = [
  { valor: 'EM_USO', rotulo: 'Em uso' },
  { valor: 'RESERVADO', rotulo: 'Reservado' },
  { valor: 'DHCP', rotulo: 'DHCP' },
]

export function DialogoIp({ aberto, subRede, ip, enderecoSugerido, aoFechar, aoSalvar }: Props) {
  const id = useId()
  const edicao = ip !== null

  const [endereco, setEndereco] = useState('')
  const [hostname, setHostname] = useState('')
  const [mac, setMac] = useState('')
  const [status, setStatus] = useState<StatusIp>('EM_USO')
  const [gateway, setGateway] = useState(false)
  const [responsavel, setResponsavel] = useState('')
  const [descricao, setDescricao] = useState('')
  const [avisoHostname, setAvisoHostname] = useState<string | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Ao abrir: na edição, preenche com o IP; na criação, usa o endereço sugerido
  // ou busca o próximo livre da sub-rede.
  useEffect(() => {
    if (!aberto) return
    setErros({})
    setErroGeral(null)
    setAvisoHostname(null)

    if (ip) {
      setEndereco(ip.endereco)
      setHostname(ip.hostname ?? '')
      setMac(ip.mac ?? '')
      setStatus(ip.status)
      setGateway(ip.gateway)
      setResponsavel(ip.responsavel ?? '')
      setDescricao(ip.descricao ?? '')
      return
    }

    setEndereco(enderecoSugerido ?? '')
    setHostname('')
    setMac('')
    setStatus('EM_USO')
    setGateway(false)
    setResponsavel('')
    setDescricao('')

    if (enderecoSugerido) return

    let cancelado = false
    api.proximoIpLivre(subRede.id)
      .then((proximo) => {
        if (!cancelado) setEndereco((atual) => atual || proximo.endereco)
      })
      .catch(() => {
        // Sem endereços livres: o campo fica vazio para o usuário preencher.
      })
    return () => {
      cancelado = true
    }
  }, [aberto, ip, enderecoSugerido, subRede.id])

  async function verificarHostname() {
    const valor = hostname.trim()
    if (!valor) {
      setAvisoHostname(null)
      return
    }
    try {
      const iguais = await api.mesmoHostname(valor, ip?.id)
      setAvisoHostname(
        iguais.length > 0
          ? `Este hostname já está cadastrado em ${iguais
              .map((outro) => `${outro.endereco} (VRF ${outro.vrfNome})`)
              .join(', ')}. Você pode salvar assim mesmo.`
          : null,
      )
    } catch {
      setAvisoHostname(null)
    }
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setErros({})
    setErroGeral(null)

    const dados = {
      hostname: hostname.trim() || null,
      mac: mac.trim() || null,
      status,
      gateway,
      responsavel: responsavel.trim() || null,
      descricao: descricao.trim() || null,
    }

    try {
      const salvo = ip
        ? await api.atualizarIp(ip.id, dados)
        : await api.criarIp(subRede.vrfId, { ...dados, endereco: endereco.trim() })
      aoSalvar(salvo)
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
    <Dialogo
      aberto={aberto}
      titulo={edicao ? `Editar ${ip.endereco}` : `Cadastrar IP em ${subRede.cidr}`}
      aoFechar={aoFechar}
    >
      <form className="formulario" onSubmit={enviar} noValidate>
        {erroGeral && <p className="alerta" role="alert">{erroGeral}</p>}

        <div className="formulario__linha">
          <Campo
            id={`${id}-endereco`}
            rotulo="Endereço IP"
            obrigatorio={!edicao}
            dica={edicao ? 'O endereço não pode ser alterado.' : 'Preenchido com o próximo livre.'}
            erro={erros.endereco}
          >
            <input
              id={`${id}-endereco`}
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              readOnly={edicao}
              maxLength={45}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(erros.endereco)}
              aria-describedby={`${id}-endereco-mensagem`}
            />
          </Campo>

          <Campo id={`${id}-status`} rotulo="Status" erro={erros.status}>
            <select
              id={`${id}-status`}
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusIp)}
              aria-invalid={Boolean(erros.status)}
              aria-describedby={`${id}-status-mensagem`}
            >
              {OPCOES_STATUS.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>{opcao.rotulo}</option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="formulario__linha">
          <Campo id={`${id}-hostname`} rotulo="Hostname" aviso={avisoHostname} erro={erros.hostname}>
            <input
              id={`${id}-hostname`}
              value={hostname}
              onChange={(e) => {
                setHostname(e.target.value)
                setAvisoHostname(null)
              }}
              onBlur={verificarHostname}
              maxLength={253}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(erros.hostname)}
              aria-describedby={`${id}-hostname-mensagem`}
            />
          </Campo>

          <Campo id={`${id}-mac`} rotulo="Endereço MAC" erro={erros.mac}>
            <input
              id={`${id}-mac`}
              value={mac}
              onChange={(e) => setMac(e.target.value)}
              maxLength={32}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(erros.mac)}
              aria-describedby={`${id}-mac-mensagem`}
            />
          </Campo>
        </div>

        <Campo id={`${id}-responsavel`} rotulo="Responsável" erro={erros.responsavel}>
          <input
            id={`${id}-responsavel`}
            value={responsavel}
            onChange={(e) => setResponsavel(e.target.value)}
            maxLength={100}
            aria-invalid={Boolean(erros.responsavel)}
            aria-describedby={`${id}-responsavel-mensagem`}
          />
        </Campo>

        <label className="campo-marcacao">
          <input type="checkbox" checked={gateway} onChange={(e) => setGateway(e.target.checked)} />
          Este endereço é o gateway da sub-rede
        </label>

        <Campo id={`${id}-descricao`} rotulo="Descrição" erro={erros.descricao}>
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
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Salvando...' : edicao ? 'Salvar alterações' : 'Cadastrar IP'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}