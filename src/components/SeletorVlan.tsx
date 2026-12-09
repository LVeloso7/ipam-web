import {
    type KeyboardEvent,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { ChevronDown } from 'lucide-react'
import type { VlanResumo } from '../api/tipos'
import { Campo } from './Campo'


interface Props {
    id: string
    dominioId: number
    vlans: VlanResumo[]
    valor: string
    aoMudar: (valor: string) => void
    erro?: string
}

interface Grupo {
    titulo: string
    vlans: VlanResumo[]
}

// null representa a opção "Sem VLAN".
type Opcao = VlanResumo | null

const ALTURA_MAXIMA = 256 // px (16rem)
const ALTURA_MINIMA = 120 // px: mesmo perto do fim da tela, a lista continua usável

// Busca sem diferenciar maiúsculas nem acentos: "telefonia" encontra "Telefônia".
const normalizar = (texto: string) =>
    texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const rotulo = (v: VlanResumo) => `${v.numero} (${v.nome})`
const chave = (o: Opcao) => (o ? o.id : 'nenhuma')

export function SeletorVlan({ id, dominioId, vlans, valor, aoMudar, erro }: Props) {
    const listaId = useId()
    const campoRef = useRef<HTMLInputElement>(null)
    const listaRef = useRef<HTMLDivElement>(null)
    const [aberto, setAberto] = useState(false)
    const [busca, setBusca] = useState('')
    const [ativo, setAtivo] = useState(0)

    const escolhida = vlans.find((v) => String(v.id) === valor) ?? null
    const deOutroDominio = escolhida !== null && escolhida.dominioId !== dominioId
    const temPropria = vlans.some((v) => v.dominioId === dominioId)
    const buscando = busca.trim() !== ''

    // Grupos visíveis: primeiro as VLANs deste domínio, depois as dos outros
    // (na ordem da API, que já vem ordenada pelo nome do domínio).
    const grupos = useMemo<Grupo[]>(() => {
        const termo = normalizar(busca.trim())
        const casa = (v: VlanResumo) =>
            !termo ||
            String(v.numero).startsWith(termo) ||
            normalizar(v.nome).includes(termo) ||
            normalizar(v.dominioNome).includes(termo)

        const proprias: VlanResumo[] = []
        const outras = new Map<string, VlanResumo[]>()
        for (const v of vlans) {
            if (!casa(v)) continue
            if (v.dominioId === dominioId) {
                proprias.push(v)
            } else {
                const grupo = outras.get(v.dominioNome) ?? []
                grupo.push(v)
                outras.set(v.dominioNome, grupo)
            }
        }

        const resultado: Grupo[] = []
        if (proprias.length) resultado.push({ titulo: 'Deste domínio', vlans: proprias })
        for (const [nome, grupo] of outras) resultado.push({ titulo: `Domínio ${nome}`, vlans: grupo })
        return resultado
    }, [vlans, dominioId, busca])

    // Lista plana na ordem em que aparece na tela, usada pela navegação por teclado.
    // "Sem VLAN" só aparece quando não há busca.
    const opcoes = useMemo<Opcao[]>(
        () => [...(buscando ? [] : [null]), ...grupos.flatMap((g) => g.vlans)],
        [grupos, buscando],
    )
    const indice = useMemo(() => new Map(opcoes.map((o, i) => [chave(o), i])), [opcoes])
    const idOpcao = (i: number) => `${listaId}-opcao-${i}`

    useLayoutEffect(() => {
        const lista = listaRef.current
        const campo = campoRef.current
        if (!aberto || !lista || !campo) return

        // Arrow function: o TypeScript mantém a garantia de que lista e campo não
        // são nulos (numa "function" declarada, não manteria).
        const posicionar = () => {
            const r = campo.getBoundingClientRect()
            const espacoAbaixo = window.innerHeight - r.bottom - 12

            // Garante que nada do estilo padrão do popover (inset: 0; margin: auto)
            // interfira, mesmo se o CSS mudar no futuro.
            lista.style.right = 'auto'
            lista.style.bottom = 'auto'
            lista.style.margin = '0'

            lista.style.top = `${r.bottom + 2}px`
            lista.style.left = `${r.left}px`
            lista.style.width = `${r.width}px`
            lista.style.maxHeight = `${Math.max(Math.min(ALTURA_MAXIMA, espacoAbaixo), ALTURA_MINIMA)}px`
        }
        lista.showPopover()
        posicionar()
        window.addEventListener('resize', posicionar)
        // capture: true recebe a rolagem de qualquer elemento, inclusive a do diálogo.
        window.addEventListener('scroll', posicionar, true)
        return () => {
            window.removeEventListener('resize', posicionar)
            window.removeEventListener('scroll', posicionar, true)
            if (lista.matches(':popover-open')) lista.hidePopover()
        }
    }, [aberto])

    // Mantém a opção ativa visível rolando SÓ a lista. O scrollIntoView rolaria
    // também o diálogo, que é o que causava a trepidação.
    useEffect(() => {
        const lista = listaRef.current
        if (!aberto || !lista) return
        const opcao = document.getElementById(idOpcao(ativo))
        if (!opcao) return
        const topo = opcao.offsetTop
        const base = topo + opcao.offsetHeight
        if (topo < lista.scrollTop) {
            lista.scrollTop = topo
        } else if (base > lista.scrollTop + lista.clientHeight) {
            lista.scrollTop = base - lista.clientHeight
        }
    }, [aberto, ativo]) // eslint-disable-line react-hooks/exhaustive-deps

    function abrir() {
        // Fechado, a busca está sempre vazia: "opcoes" é a lista completa.
        const i = opcoes.findIndex((o) => chave(o) === chave(escolhida))
        setAtivo(Math.max(i, 0))
        setAberto(true)
    }

    function fechar() {
        setAberto(false)
        setBusca('')
    }

    function escolher(o: Opcao) {
        aoMudar(o ? String(o.id) : '')
        fechar()
    }

    function teclar(e: KeyboardEvent<HTMLInputElement>) {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault()
                if (!aberto) abrir()
                else setAtivo((a) => Math.min(a + 1, opcoes.length - 1))
                break
            case 'ArrowUp':
                e.preventDefault()
                if (aberto) setAtivo((a) => Math.max(a - 1, 0))
                break
            case 'Enter':
                // Com a lista aberta, Enter escolhe a opção em vez de enviar o formulário.
                if (aberto && ativo < opcoes.length) {
                    e.preventDefault()
                    escolher(opcoes[ativo])
                }
                break
            case 'Escape':
                // Com a lista aberta, Esc só fecha a lista, sem fechar o diálogo inteiro.
                if (aberto) {
                    e.preventDefault()
                    e.stopPropagation()
                    fechar()
                }
                break
        }
    }

    function renderOpcao(o: Opcao, texto: string) {
        const i = indice.get(chave(o))!
        return (
            <div
                key={chave(o)}
                id={idOpcao(i)}
                role="option"
                aria-selected={chave(o) === chave(escolhida)}
                className={`combo__opcao${i === ativo ? ' combo__opcao--ativa' : ''}`}
                // mousedown sem efeito padrão: o campo não perde o foco antes do clique.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(o)}
                onMouseMove={() => setAtivo(i)}
            >
                {texto}
            </div>
        )
    }

    return (
        <Campo
            id={id}
            rotulo="VLAN"
            dica={temPropria ? undefined : 'Este domínio ainda não tem VLANs próprias.'}
            aviso={
                deOutroDominio
                    ? `Esta VLAN pertence ao domínio ${escolhida.dominioNome}. Use apenas quando a rede é realmente compartilhada.`
                    : undefined
            }
            erro={erro}
        >
            <div className="combo">
                <input
                    ref={campoRef}
                    id={id}
                    role="combobox"
                    aria-expanded={aberto}
                    aria-controls={listaId}
                    aria-autocomplete="list"
                    aria-activedescendant={aberto && opcoes.length ? idOpcao(ativo) : undefined}
                    aria-invalid={Boolean(erro)}
                    aria-describedby={`${id}-mensagem`}
                    value={aberto ? busca : escolhida ? rotulo(escolhida) : ''}
                    placeholder={aberto ? 'Digite número, nome ou domínio' : 'Sem VLAN'}
                    autoComplete="off"
                    spellCheck={false}
                    onClick={() => (aberto ? fechar() : abrir())}
                    onChange={(e) => {
                        setBusca(e.target.value)
                        setAtivo(0)
                        setAberto(true)
                    }}
                    onKeyDown={teclar}
                    onBlur={fechar}
                />
                <ChevronDown className="combo__seta" aria-hidden="true" />

                {aberto && (
                    // popover="manual": nós controlamos quando abre e fecha (foco, Esc, clique).
                    <div
                        ref={listaRef}
                        id={listaId}
                        popover="manual"
                        role="listbox"
                        className="combo__lista"
                        aria-label="VLANs"
                    >
                        {!buscando && renderOpcao(null, 'Sem VLAN')}
                        {grupos.map((g, gi) => (
                            <div key={g.titulo} role="group" aria-labelledby={`${listaId}-grupo-${gi}`}>
                                <div id={`${listaId}-grupo-${gi}`} role="presentation" className="combo__grupo">
                                    {g.titulo}
                                </div>
                                {g.vlans.map((v) => renderOpcao(v, rotulo(v)))}
                            </div>
                        ))}
                        {opcoes.length === 0 && <div className="combo__vazio">Nenhuma VLAN encontrada.</div>}
                    </div>
                )}
            </div>
        </Campo>
    )
}