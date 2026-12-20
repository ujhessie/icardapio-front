import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import AbaHorarios from '../../componentes/admin/AbaHorarios.jsx'
import CampoImagem from '../../componentes/admin/CampoImagem.jsx'
import GaleriaBanners from '../../componentes/admin/GaleriaBanners.jsx'
import Delivery from './Delivery.jsx'
import { lojas as servicoLojas } from '../../servicos/lojas.js'
import { TEMPO_MAX, TEMPO_MIN, TEMPOS_PADRAO, tempoTotal } from '../../utils/tempos.js'
import './Configuracoes.css'
import './Painel.css'

/*
 * Configurações da loja, divididas em abas.
 *
 * 1. Atendimento — tempos, fluxo de pedidos e o alerta sonoro. É o que o painel
 *    usa para avisar que um pedido está atrasado e quais etapas aparecem.
 * 2. Horários — quando a loja recebe pedido (componente AbaHorarios).
 * 3. Delivery — bairros atendidos, taxas e tempos estimados.
 * 4. Loja — identidade, contato e localização. É o que o cliente vê primeiro
 *    no cardápio.
 *
 * Os valores de tempo são guardados em minutos, por etapa, e o relógio de cada
 * etapa começa quando o pedido entra nela.
 */

const COR_PADRAO = '#e85d04'

const IDENTIDADE_VAZIA = {
  nome: '',
  logo: '',
  capas: [],
  aviso: '',
  corPrimaria: COR_PADRAO,
}

// Loja antiga guarda uma arte só em `capa`; a nova guarda a lista em `capas`.
function capasDaLoja(loja) {
  if (Array.isArray(loja.capas) && loja.capas.length > 0) return loja.capas
  return loja.capa ? [loja.capa] : []
}

// Etapas que a loja pode mostrar ou esconder. A ordem aqui é a do atendimento —
// é ela que manda no quadro e na tela do cliente.
const ETAPAS_DO_FLUXO = [
  { status: 'novo', rotulo: 'Novo', ajuda: 'O pedido acabou de chegar.' },
  { status: 'aceito', rotulo: 'Aceito', ajuda: 'Você confirmou o pedido.' },
  { status: 'preparando', rotulo: 'Preparando', ajuda: 'Está sendo feito.' },
  { status: 'pronto', rotulo: 'Pronto', ajuda: 'Esperando sair.' },
  { status: 'saiu_entrega', rotulo: 'Saiu para entrega', ajuda: 'A caminho do cliente.' },
  { status: 'entregue', rotulo: 'Entregue', ajuda: 'Fim do atendimento.' },
]

const FLUXO_PADRAO = {
  etapas: ETAPAS_DO_FLUXO.map((etapa) => etapa.status),
  autoAceite: false,
  modoBalcao: 'cliente',
  codigoBalcao: '',
}

/*
 * Quem pode pedir para retirar na loja.
 *
 * `cliente` é o padrão de sempre: o balcão aparece no checkout para todo mundo.
 * `link` fecha a retirada para quem tem o endereço exclusivo — serve para loja
 * que quer atender só quem é de confiança, sem desligar o cardápio.
 * `off` fecha de vez: o checkout só oferece entrega.
 */
const MODOS_DE_BALCAO = [
  { valor: 'cliente', rotulo: 'Todos os clientes', ajuda: 'O balcão aparece no checkout para qualquer pessoa.' },
  { valor: 'link', rotulo: 'Só com o link', ajuda: 'Só quem abrir o endereço exclusivo consegue pedir.' },
  { valor: 'off', rotulo: 'Desativado', ajuda: 'O checkout só oferece entrega.' },
]

/*
 * Redes sociais do rodapé do cardápio.
 *
 * Lista livre: a loja adiciona só as que usa. O tipo decide ícone e rótulo no
 * site; "outro" segura qualquer link que não seja de rede conhecida — melhor um
 * botão genérico do que obrigar a loja a mentir sobre a rede.
 */
const REDES = [
  { valor: 'instagram', rotulo: 'Instagram' },
  { valor: 'facebook', rotulo: 'Facebook' },
  { valor: 'tiktok', rotulo: 'TikTok' },
  { valor: 'youtube', rotulo: 'YouTube' },
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'site', rotulo: 'Site' },
  { valor: 'outro', rotulo: 'Outro' },
]

const LIMITE_REDES = 6

const CONTATO_VAZIO = {
  endereco: { rua: '', numero: '', complemento: '', cidade: '', estado: '' },
  redesSociais: [],
  mostrarHorarios: true,
}

// Chave só da tela: o React precisa de uma identidade estável por linha, e o
// servidor não guarda esse campo.
let contadorDeRedes = 0

function novaChaveDeRede() {
  contadorDeRedes += 1
  return `rede-${contadorDeRedes}`
}

function contatoDaLoja(dados) {
  return {
    endereco: {
      rua: dados.endereco?.rua || '',
      numero: dados.endereco?.numero || '',
      complemento: dados.endereco?.complemento || '',
      cidade: dados.endereco?.cidade || '',
      estado: dados.endereco?.estado || '',
    },
    redesSociais: (dados.redesSociais || []).map((rede) => ({
      chave: novaChaveDeRede(),
      tipo: rede.tipo || 'outro',
      url: rede.url || '',
    })),
    // Loja antiga, sem o campo gravado: o padrão é mostrar.
    mostrarHorarios: dados.mostrarHorarios !== false,
  }
}

function IconeLixeira() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M10 11v6M14 11v6" />
      <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  )
}

// O input de cor só aceita "#rrggbb": valor antigo ou digitado à mão cai no padrão.
function corValida(valor) {
  return /^#[0-9a-f]{6}$/i.test(valor || '') ? valor : COR_PADRAO
}

const CAMPOS = [
  {
    chave: 'aceitar',
    rotulo: 'Aceitar o pedido',
    ajuda: 'Do pedido chegar até você aceitar.',
  },
  {
    chave: 'preparar',
    rotulo: 'Iniciar o preparo',
    ajuda: 'Do aceite até começar a fazer.',
  },
  {
    chave: 'pronto',
    rotulo: 'Ficar pronto',
    ajuda: 'Do preparo até estar pronto para sair.',
  },
  {
    chave: 'entregar',
    rotulo: 'Entregar',
    ajuda: 'Do pronto até chegar no cliente. Conta a saída também.',
  },
]

function formatarDuracao(minutos) {
  const total = Number(minutos) || 0
  const horas = Math.floor(total / 60)
  const resto = total % 60

  if (!horas) return `${resto} min`
  if (!resto) return `${horas} h`

  return `${horas} h ${resto} min`
}

function comoTexto(tempos) {
  const base = { ...TEMPOS_PADRAO, ...(tempos || {}) }

  return Object.fromEntries(CAMPOS.map(({ chave }) => [chave, String(base[chave])]))
}

/*
 * Abas de Configurações.
 *
 * Cada aba é uma rota de verdade (/admin/configuracoes/atendimento, .../horarios,
 * .../delivery, .../loja): F5 mantém a aba aberta, o link pode ser compartilhado e a lateral
 * marca a seção em qualquer uma delas. No desktop quem navega é o submenu da
 * lateral; esta faixa só aparece no celular, onde a barra de baixo não tem
 * espaço para subitens.
 */
const ABAS = [
  { chave: 'atendimento', rotulo: 'Atendimento', para: '/admin/configuracoes/atendimento' },
  { chave: 'horarios', rotulo: 'Horários', para: '/admin/configuracoes/horarios' },
  { chave: 'delivery', rotulo: 'Delivery', para: '/admin/configuracoes/delivery' },
  { chave: 'loja', rotulo: 'Loja', para: '/admin/configuracoes/loja' },
]

const ICONES_DAS_ABAS = {
  atendimento: (
    <>
      <path d="M4 8h5M15 8h5M4 16h9M19 16h1" />
      <circle cx="12" cy="8" r="3" />
      <circle cx="16" cy="16" r="3" />
    </>
  ),
  horarios: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  delivery: (
    <>
      <path d="M3 7h9v8H3z" />
      <path d="M12 10h3l3 3v2h-6z" />
      <circle cx="6.5" cy="17.5" r="1.6" />
      <circle cx="16.5" cy="17.5" r="1.6" />
    </>
  ),
  loja: (
    <>
      <path d="M4 10v9h16v-9" />
      <path d="M3 10l2-6h14l2 6" />
      <path d="M9.5 19v-5h5v5" />
    </>
  ),
}

// A URL manda: é ela que diz qual aba está acesa, inclusive depois de F5.
function abaDaRota(pathname) {
  if (pathname.endsWith('/horarios')) return 'horarios'
  if (pathname.endsWith('/delivery')) return 'delivery'
  if (pathname.endsWith('/loja')) return 'loja'
  return 'atendimento'
}

export default function Configuracoes() {
  // A aba vem da URL — clicar nela é navegar, não trocar um estado escondido.
  const { pathname } = useLocation()
  const aba = abaDaRota(pathname)
  const faixaRef = useRef(null)

  // No celular a fileira rola de lado: ao abrir, a aba acesa vem para a vista.
  useEffect(() => {
    const faixa = faixaRef.current
    const ativa = faixa?.querySelector('[aria-selected="true"]')

    // No desktop a faixa está escondida (quem navega é a lateral).
    if (!faixa || !ativa || faixa.clientWidth === 0) return

    const centro = ativa.offsetLeft - (faixa.clientWidth - ativa.offsetWidth) / 2
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    faixa.scrollTo({ left: Math.max(0, centro), behavior: semMovimento ? 'auto' : 'smooth' })
  }, [aba])

  const [loja, setLoja] = useState(null)
  const [valores, setValores] = useState(() => comoTexto(TEMPOS_PADRAO))
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [sujo, setSujo] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erro, setErro] = useState('')

  const [identidade, setIdentidade] = useState(IDENTIDADE_VAZIA)
  const [identidadeSuja, setIdentidadeSuja] = useState(false)
  const [identidadeSalva, setIdentidadeSalva] = useState(false)
  const [salvandoIdentidade, setSalvandoIdentidade] = useState(false)
  const [erroIdentidade, setErroIdentidade] = useState('')
  // Upload em voo: salvar no meio perderia a imagem.
  const [envios, setEnvios] = useState({})

  const [fluxo, setFluxo] = useState(FLUXO_PADRAO)
  const [fluxoSujo, setFluxoSujo] = useState(false)
  const [fluxoSalvo, setFluxoSalvo] = useState(false)
  const [salvandoFluxo, setSalvandoFluxo] = useState(false)
  const [erroFluxo, setErroFluxo] = useState('')
  const [linkCopiado, setLinkCopiado] = useState(false)
  const [confirmandoNovoLink, setConfirmandoNovoLink] = useState(false)
  const [gerandoNovoLink, setGerandoNovoLink] = useState(false)
  const [novoLinkGerado, setNovoLinkGerado] = useState(false)

  const [contato, setContato] = useState(CONTATO_VAZIO)
  const [contatoSujo, setContatoSujo] = useState(false)
  const [contatoSalvo, setContatoSalvo] = useState(false)
  const [salvandoContato, setSalvandoContato] = useState(false)
  const [erroContato, setErroContato] = useState('')

  async function carregar() {
    setCarregando(true)

    try {
      const { loja: dados } = await servicoLojas.minha()

      setLoja(dados)
      setValores(comoTexto(dados.tempos))
      setIdentidade({
        nome: dados.nome || '',
        logo: dados.logo || '',
        capas: capasDaLoja(dados),
        aviso: dados.aviso || '',
        corPrimaria: corValida(dados.corPrimaria),
      })
      setFluxo({ ...FLUXO_PADRAO, ...(dados.fluxoPedidos || {}) })
      setContato(contatoDaLoja(dados))
      setSujo(false)
      setIdentidadeSuja(false)
      setFluxoSujo(false)
      setContatoSujo(false)
      setErro('')
      setErroIdentidade('')
      setErroFluxo('')
      setErroContato('')
    } catch (e) {
      setErro(e.message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  // "salvo" some sozinho, sem alert.
  useEffect(() => {
    if (!salvo) return undefined

    const timer = setTimeout(() => setSalvo(false), 1800)

    return () => clearTimeout(timer)
  }, [salvo])

  useEffect(() => {
    if (!identidadeSalva) return undefined

    const timer = setTimeout(() => setIdentidadeSalva(false), 1800)

    return () => clearTimeout(timer)
  }, [identidadeSalva])

  useEffect(() => {
    if (!fluxoSalvo) return undefined

    const timer = setTimeout(() => setFluxoSalvo(false), 1800)

    return () => clearTimeout(timer)
  }, [fluxoSalvo])

  useEffect(() => {
    if (!contatoSalvo) return undefined

    const timer = setTimeout(() => setContatoSalvo(false), 1800)

    return () => clearTimeout(timer)
  }, [contatoSalvo])

  function alterar(chave, valor) {
    setValores((atual) => ({ ...atual, [chave]: valor }))
    setSujo(true)
    setSalvo(false)
    setErro('')
  }

  function voltarAoPadrao() {
    setValores(comoTexto(TEMPOS_PADRAO))
    setSujo(true)
    setSalvo(false)
    setErro('')
  }

  function lerMinutos() {
    const numeros = {}

    for (const { chave, rotulo } of CAMPOS) {
      const valor = Number(valores[chave])

      if (!Number.isInteger(valor) || valor < TEMPO_MIN || valor > TEMPO_MAX) {
        throw new Error(
          `"${rotulo}" precisa ser um número inteiro de ${TEMPO_MIN} a ${TEMPO_MAX} minutos.`,
        )
      }

      numeros[chave] = valor
    }

    return numeros
  }

  async function salvar(evento) {
    evento.preventDefault()
    setErro('')

    let tempos

    try {
      tempos = lerMinutos()
    } catch (e) {
      setErro(e.message)
      return
    }

    setSalvando(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({ tempos })

      setLoja(dados)
      setValores(comoTexto(dados.tempos))
      setSujo(false)
      setSalvo(true)
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvando(false)
    }
  }

  const total = tempoTotal(
    Object.fromEntries(CAMPOS.map(({ chave, rotulo }) => [chave, Number(valores[chave]) || 0])),
  )

  /* ---------------- Fluxo de pedidos ---------------- */

  const ORDEM_DAS_ETAPAS = ETAPAS_DO_FLUXO.map((etapa) => etapa.status)

  function alterarFluxo(mudanca) {
    setFluxo(mudanca)
    setFluxoSujo(true)
    setFluxoSalvo(false)
    setErroFluxo('')
  }

  function alternarEtapa(status) {
    setFluxo((atual) => {
      const escolhidas = atual.etapas.includes(status)
        ? atual.etapas.filter((etapa) => etapa !== status)
        : [...atual.etapas, status]

      return {
        ...atual,
        // Sempre na ordem do atendimento, nunca na ordem dos cliques.
        etapas: ORDEM_DAS_ETAPAS.filter((etapa) => escolhidas.includes(etapa)),
      }
    })

    setFluxoSujo(true)
    setFluxoSalvo(false)
    setErroFluxo('')
  }

  function alternarAutoAceite() {
    alterarFluxo((atual) => ({ ...atual, autoAceite: !atual.autoAceite }))
  }

  function mudarModoBalcao(modo) {
    alterarFluxo((atual) => ({ ...atual, modoBalcao: modo }))
    setLinkCopiado(false)
    setConfirmandoNovoLink(false)
    setNovoLinkGerado(false)
  }

  // Link exclusivo do balcão. Só existe depois que o servidor gerou o código
  // (o primeiro "Salvar fluxo" no modo link).
  const linkDoBalcao = fluxo.codigoBalcao
    ? `${window.location.origin}/${loja?.slug || ''}?balcao=${fluxo.codigoBalcao}`
    : ''

  async function copiarLinkDoBalcao() {
    if (!linkDoBalcao) return

    try {
      await navigator.clipboard.writeText(linkDoBalcao)
      setLinkCopiado(true)
      setTimeout(() => setLinkCopiado(false), 2500)
    } catch {
      // Navegador antigo ou sem permissão: o campo já está selecionável.
      setErroFluxo('Não deu para copiar sozinho. Selecione o link e copie.')
    }
  }

  /*
   * Link vazado não se conserta escondendo: o código antigo continua valendo
   * para sempre. Aqui o servidor sorteia outro e o endereço anterior morre na
   * hora. Mando só a flag — o resto do formulário (com edições ainda não
   * salvas) fica como está.
   */
  async function gerarNovoLink() {
    setErroFluxo('')
    setGerandoNovoLink(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({
        fluxoPedidos: { renovarCodigoBalcao: true },
      })

      const codigoNovo = dados.fluxoPedidos?.codigoBalcao || ''

      setLoja(dados)
      setFluxo((atual) => ({ ...atual, codigoBalcao: codigoNovo }))
      setConfirmandoNovoLink(false)
      setLinkCopiado(false)
      setNovoLinkGerado(true)
      setTimeout(() => setNovoLinkGerado(false), 10000)
    } catch (e) {
      setErroFluxo(e.message)
    } finally {
      setGerandoNovoLink(false)
    }
  }

  const ultimaEtapa = ETAPAS_DO_FLUXO.find(
    (etapa) => etapa.status === fluxo.etapas[fluxo.etapas.length - 1],
  )

  async function salvarFluxo(evento) {
    evento.preventDefault()
    setErroFluxo('')

    if (fluxo.etapas.length === 0) {
      setErroFluxo('Escolha pelo menos uma etapa para o quadro.')
      return
    }

    setSalvandoFluxo(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({ fluxoPedidos: fluxo })

      setLoja(dados)
      setFluxo({ ...FLUXO_PADRAO, ...(dados.fluxoPedidos || {}) })
      setFluxoSujo(false)
      setFluxoSalvo(true)
    } catch (e) {
      setErroFluxo(e.message)
    } finally {
      setSalvandoFluxo(false)
    }
  }

  /* ---------------- Identidade da loja ---------------- */

  function alterarIdentidade(campo, valor) {
    setIdentidade((atual) => ({ ...atual, [campo]: valor }))
    setIdentidadeSuja(true)
    setIdentidadeSalva(false)
    setErroIdentidade('')
  }

  async function salvarIdentidade(evento) {
    evento.preventDefault()
    setErroIdentidade('')

    const nome = identidade.nome.trim()

    if (nome.length < 2) {
      setErroIdentidade('Informe o nome da loja.')
      return
    }

    setSalvandoIdentidade(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({
        nome,
        logo: identidade.logo,
        // `capas` manda; `capa` vai junto para o campo antigo continuar certo.
        capas: identidade.capas,
        capa: identidade.capas[0] || '',
        aviso: identidade.aviso.trim(),
        corPrimaria: corValida(identidade.corPrimaria),
      })

      setLoja(dados)
      setIdentidade({
        nome: dados.nome,
        logo: dados.logo || '',
        capas: capasDaLoja(dados),
        aviso: dados.aviso || '',
        corPrimaria: corValida(dados.corPrimaria),
      })
      setIdentidadeSuja(false)
      setIdentidadeSalva(true)
    } catch (e) {
      setErroIdentidade(e.message)
    } finally {
      setSalvandoIdentidade(false)
    }
  }

  /* ---------------- Contato e localização ---------------- */

  function alterarEndereco(campo, valor) {
    setContato((atual) => ({
      ...atual,
      endereco: { ...atual.endereco, [campo]: valor },
    }))
    setContatoSujo(true)
    setContatoSalvo(false)
    setErroContato('')
  }

  function alterarRede(chave, campo, valor) {
    setContato((atual) => ({
      ...atual,
      redesSociais: atual.redesSociais.map((rede) =>
        rede.chave === chave ? { ...rede, [campo]: valor } : rede,
      ),
    }))
    setContatoSujo(true)
    setContatoSalvo(false)
    setErroContato('')
  }

  function adicionarRede() {
    setContato((atual) => {
      if (atual.redesSociais.length >= LIMITE_REDES) return atual

      return {
        ...atual,
        redesSociais: [
          ...atual.redesSociais,
          { chave: novaChaveDeRede(), tipo: 'instagram', url: '' },
        ],
      }
    })
    setContatoSujo(true)
    setContatoSalvo(false)
    setErroContato('')
  }

  function removerRede(chave) {
    setContato((atual) => ({
      ...atual,
      redesSociais: atual.redesSociais.filter((rede) => rede.chave !== chave),
    }))
    setContatoSujo(true)
    setContatoSalvo(false)
    setErroContato('')
  }

  function alternarMostrarHorarios() {
    setContato((atual) => ({ ...atual, mostrarHorarios: !atual.mostrarHorarios }))
    setContatoSujo(true)
    setContatoSalvo(false)
    setErroContato('')
  }

  async function salvarContato(evento) {
    evento.preventDefault()
    setErroContato('')

    const { endereco } = contato

    // Endereço pela metade não abre mapa nenhum: número sem rua não é lugar.
    if (!endereco.rua.trim() && endereco.numero.trim()) {
      setErroContato('Informe a rua junto com o número do endereço.')
      return
    }

    setSalvandoContato(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({
        endereco,
        // A chave da linha é só da tela — não vai para o servidor.
        redesSociais: contato.redesSociais.map(({ tipo, url }) => ({ tipo, url })),
        mostrarHorarios: contato.mostrarHorarios,
      })

      setLoja(dados)
      setContato(contatoDaLoja(dados))
      setContatoSujo(false)
      setContatoSalvo(true)
    } catch (e) {
      setErroContato(e.message)
    } finally {
      setSalvandoContato(false)
    }
  }

  const enviandoImagem = Object.values(envios).some(Boolean)

  return (
    <div className="painel">
      <main className="painel__conteudo">
        <div className="painel__cabecalho">
          <div>
            <h1 className="painel__titulo">Configurações</h1>
            <p className="painel__ajuda">
              Como a loja atende: prazos, horário de funcionamento e a cara do cardápio.
            </p>
          </div>
        </div>

        <div className="config__abas" role="tablist" aria-label="Seções" ref={faixaRef}>
          {ABAS.map(({ chave, rotulo, para }) => (
            <NavLink
              key={chave}
              to={para}
              end
              role="tab"
              aria-selected={aba === chave}
              className={`config__aba ${aba === chave ? 'config__aba--ativa' : ''}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {ICONES_DAS_ABAS[chave]}
              </svg>
              <span>{rotulo}</span>
            </NavLink>
          ))}
        </div>

        <div className="config__painel" hidden={aba !== 'atendimento'}>
          {erro && <p className="painel__aviso painel__aviso--erro">{erro}</p>}

          {carregando && <p className="painel__ajuda">Carregando configurações…</p>}

          {!carregando && (
            <>
              <section className="painel__secao">
                <h2 className="painel__subtitulo">Tempos de atendimento</h2>
                <p className="painel__ajuda">
                  Em minutos. Passou do prazo, o pedido fica vermelho no quadro — não é bloqueio,
                  é aviso para você correr.
                </p>

                <form id="form-tempos" className="config__tempos" onSubmit={salvar}>
                  {CAMPOS.map(({ chave, rotulo, ajuda }) => (
                    <label className="config__campo" key={chave}>
                      <span className="config__campo-nome">{rotulo}</span>
                      <span className="config__campo-ajuda">{ajuda}</span>

                      <span className="config__entrada">
                        <input
                          type="number"
                          min={TEMPO_MIN}
                          max={TEMPO_MAX}
                          step="1"
                          inputMode="numeric"
                          value={valores[chave]}
                          aria-label={`${rotulo} em minutos`}
                          onChange={(evento) => alterar(chave, evento.target.value)}
                        />
                        <span>min</span>
                      </span>
                    </label>
                  ))}
                </form>

                <div className="config__resumo">
                  <span>
                    Um pedido de ponta a ponta: <strong>{formatarDuracao(total)}</strong>
                  </span>

                  {/* O salvar acompanha a seção: cada aba responde pela própria
                      alteração, sem botão solto no topo da página. */}
                  <span className="config__acoes">
                    {sujo && <span className="horarios__pendente">alterações não salvas</span>}
                    {salvo && !sujo && <span className="horarios__salvo">salvo</span>}

                    <button
                      className="botao botao--secundario botao--pequeno"
                      type="button"
                      onClick={voltarAoPadrao}
                      disabled={salvando}
                    >
                      Voltar ao padrão
                    </button>

                    <button
                      className="botao botao--secundario botao--pequeno"
                      type="button"
                      onClick={carregar}
                      disabled={salvando || !sujo}
                    >
                      Descartar
                    </button>

                    <button
                      className="botao botao--pequeno"
                      type="submit"
                      form="form-tempos"
                      disabled={salvando || !sujo}
                    >
                      {salvando ? 'Salvando…' : 'Salvar'}
                    </button>
                  </span>
                </div>
              </section>

              <section className="painel__secao">
                <h2 className="painel__subtitulo">Fluxo de pedidos</h2>
                <p className="painel__ajuda">
                  Quais etapas aparecem no quadro — e na tela de acompanhamento do cliente. Etapa
                  desmarcada não desaparece do sistema: o pedido passa por ela sem parar.
                </p>

                {erroFluxo && <p className="painel__aviso painel__aviso--erro">{erroFluxo}</p>}

                <form className="fluxo" onSubmit={salvarFluxo}>
                  <fieldset className="fluxo__grupo">
                    <legend className="config__campo-nome">Etapas visíveis</legend>

                    <div className="fluxo__etapas">
                      {ETAPAS_DO_FLUXO.map((etapa) => (
                        <label
                          className={`fluxo__etapa ${
                            fluxo.etapas.includes(etapa.status) ? 'fluxo__etapa--ativa' : ''
                          }`}
                          key={etapa.status}
                        >
                          <input
                            type="checkbox"
                            checked={fluxo.etapas.includes(etapa.status)}
                            onChange={() => alternarEtapa(etapa.status)}
                          />
                          <span className="fluxo__etapa-texto">
                            <strong>{etapa.rotulo}</strong>
                            <span className="config__campo-ajuda">{etapa.ajuda}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <label className="fluxo__auto">
                    <span className="fluxo__auto-texto">
                      <strong>Aceitar pedidos automaticamente</strong>
                      <span className="config__campo-ajuda">
                        O pedido que chega já entra como “Aceito”. Você só avança para o preparo.
                      </span>
                    </span>

                    <input
                      type="checkbox"
                      className="fluxo__interruptor"
                      checked={fluxo.autoAceite}
                      onChange={alternarAutoAceite}
                      aria-label="Aceitar pedidos automaticamente"
                    />
                  </label>

                  <fieldset className="fluxo__grupo">
                    <legend className="config__campo-nome">Retirada no balcão</legend>

                    <div className="balcao__modos" role="radiogroup" aria-label="Quem pode pedir no balcão">
                      {MODOS_DE_BALCAO.map((modo) => (
                        <label
                          className={`balcao__modo ${
                            fluxo.modoBalcao === modo.valor ? 'balcao__modo--ativo' : ''
                          }`}
                          key={modo.valor}
                        >
                          <input
                            type="radio"
                            name="modoBalcao"
                            value={modo.valor}
                            checked={fluxo.modoBalcao === modo.valor}
                            onChange={() => mudarModoBalcao(modo.valor)}
                          />
                          <span className="balcao__modo-texto">
                            <strong>{modo.rotulo}</strong>
                            <span className="config__campo-ajuda">{modo.ajuda}</span>
                          </span>
                        </label>
                      ))}
                    </div>

                    {fluxo.modoBalcao === 'link' && (
                      <div className="balcao__link-area">
                        {linkDoBalcao ? (
                          <>
                            <div className="balcao__link">
                              <label className="config__campo">
                                <span className="config__campo-nome">Link exclusivo do balcão</span>
                                <input
                                  type="text"
                                  readOnly
                                  value={linkDoBalcao}
                                  onFocus={(evento) => evento.target.select()}
                                />
                              </label>

                              <div className="balcao__acoes">
                                <button
                                  className="botao botao--pequeno balcao__copiar"
                                  type="button"
                                  onClick={copiarLinkDoBalcao}
                                >
                                  {linkCopiado ? 'Copiado' : 'Copiar link'}
                                </button>

                                <button
                                  className="botao botao--pequeno balcao__renovar"
                                  type="button"
                                  onClick={() => {
                                    setNovoLinkGerado(false)
                                    setConfirmandoNovoLink(true)
                                  }}
                                  disabled={gerandoNovoLink}
                                >
                                  Gerar novo link
                                </button>
                              </div>
                            </div>

                            {confirmandoNovoLink && (
                              <div className="balcao__confirmar" role="alert">
                                <p className="balcao__confirmar-texto">
                                  Gerar um link novo? O link atual para de funcionar na hora — quem
                                  estiver com ele não vai mais conseguir pedir para retirar.
                                </p>

                                <div className="balcao__confirmar-botoes">
                                  <button
                                    className="balcao__confirmar-nao"
                                    type="button"
                                    onClick={() => setConfirmandoNovoLink(false)}
                                    disabled={gerandoNovoLink}
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    className="balcao__confirmar-sim"
                                    type="button"
                                    onClick={gerarNovoLink}
                                    disabled={gerandoNovoLink}
                                  >
                                    {gerandoNovoLink ? 'Gerando...' : 'Gerar novo link'}
                                  </button>
                                </div>
                              </div>
                            )}

                            {novoLinkGerado && (
                              <p className="balcao__novo-aviso" role="status">
                                Novo link gerado. O antigo não vale mais.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="config__campo-ajuda">
                            Salve o fluxo para gerar o link exclusivo. Quem abrir esse endereço
                            consegue pedir para retirar; o resto do cardápio segue só com entrega.
                          </p>
                        )}
                      </div>
                    )}

                    {fluxo.modoBalcao === 'off' && (
                      <p className="config__campo-ajuda">
                        O cliente ainda navega no cardápio, mas o checkout só oferece entrega.
                      </p>
                    )}
                  </fieldset>

                  <div className="config__resumo">
                    <span>
                      {fluxo.etapas.length === 0 ? (
                        'Nenhuma etapa escolhida.'
                      ) : (
                        <>
                          A última etapa do quadro é <strong>{ultimaEtapa?.rotulo}</strong>: quem
                          chega nela finaliza o pedido.
                        </>
                      )}
                    </span>

                    <span className="fluxo__acoes">
                      {fluxoSujo && <span className="horarios__pendente">alterações não salvas</span>}
                      {fluxoSalvo && !fluxoSujo && <span className="horarios__salvo">salvo</span>}

                      <button
                        className="botao botao--pequeno"
                        type="submit"
                        disabled={salvandoFluxo || !fluxoSujo}
                      >
                        {salvandoFluxo ? 'Salvando…' : 'Salvar fluxo'}
                      </button>
                    </span>
                  </div>
                </form>
              </section>

              <section className="painel__secao">
                <h2 className="painel__subtitulo">Alerta sonoro</h2>
                <p className="painel__ajuda">
                  O sino toca no navegador sempre que entra pedido novo, em qualquer tela do
                  painel. Para ligar ou desligar, use o botão de som no topo — a escolha fica
                  salva neste aparelho, então cada um da equipe decide o seu.
                </p>

                {loja?.nome && (
                  <p className="config__loja">
                    Configurações valendo para <strong>{loja.nome}</strong>.
                  </p>
                )}
              </section>
            </>
          )}
        </div>

        <div className="config__painel" hidden={aba !== 'loja'}>
          {carregando && <p className="painel__ajuda">Carregando configurações…</p>}

          {!carregando && (
            <>
              <section className="painel__secao">
                <h2 className="painel__subtitulo">Identidade da loja</h2>
                <p className="painel__ajuda">
                  Nome, logo, banner, aviso do topo e cor. É a primeira coisa que o cliente vê quando
                  abre o cardápio.
                </p>

                {erroIdentidade && <p className="painel__aviso painel__aviso--erro">{erroIdentidade}</p>}

                <div className="identidade">
                  <div className="identidade__previa">
                    <span className="identidade__previa-titulo">como o cliente vê</span>

                    <div
                      className="identidade__previa-capa"
                      style={
                        identidade.capas[0]
                          ? { backgroundImage: `url("${identidade.capas[0]}")` }
                          : { backgroundColor: corValida(identidade.corPrimaria) }
                      }
                    >
                      {!identidade.capas[0] && (
                        <span className="identidade__previa-dica">
                          sem banner — o topo fica na cor da loja
                        </span>
                      )}
                    </div>

                    <div className="identidade__previa-rodape">
                      <span
                        className="identidade__previa-logo"
                        style={{ backgroundColor: corValida(identidade.corPrimaria) }}
                      >
                        {identidade.logo ? (
                          <img src={identidade.logo} alt="" />
                        ) : (
                          (identidade.nome || 'Loja').charAt(0).toUpperCase()
                        )}
                      </span>

                      <span className="identidade__previa-texto">
                        <strong>{identidade.nome || 'Nome da loja'}</strong>
                        {loja?.slug && <code>/{loja.slug}</code>}
                      </span>
                    </div>
                  </div>

                  <form className="identidade__form" onSubmit={salvarIdentidade}>
                    <label className="campo">
                      <span>Nome da loja</span>
                      <input
                        value={identidade.nome}
                        onChange={(evento) => alterarIdentidade('nome', evento.target.value)}
                        placeholder="Ex: Pizzaria do Zé"
                        maxLength={60}
                        required
                      />
                    </label>

                    <div className="campo">
                      <span>Cor principal</span>

                      <div className="identidade__cor">
                        <input
                          type="color"
                          value={corValida(identidade.corPrimaria)}
                          onChange={(evento) => alterarIdentidade('corPrimaria', evento.target.value)}
                          aria-label="Cor principal da loja"
                        />
                        <code>{corValida(identidade.corPrimaria)}</code>

                        {corValida(identidade.corPrimaria) !== COR_PADRAO && (
                          <button
                            className="img__link-abrir"
                            type="button"
                            onClick={() => alterarIdentidade('corPrimaria', COR_PADRAO)}
                          >
                            voltar ao padrão
                          </button>
                        )}
                      </div>

                      <span className="identidade__dica">
                        Usada nos botões, no topo e no destaque do cardápio.
                      </span>
                    </div>

                    <CampoImagem
                      rotulo="Logo"
                      ajuda="De preferência quadrada e com fundo transparente (PNG). Aparece no topo do cardápio."
                      tipo="logo"
                      formato="logo"
                      valor={identidade.logo}
                      onMudar={(url) => alterarIdentidade('logo', url)}
                      aoEnviando={(ativo) => setEnvios((atual) => ({ ...atual, logo: ativo }))}
                      desabilitado={salvandoIdentidade}
                    />

                    <GaleriaBanners
                      capas={identidade.capas}
                      limite={5}
                      onMudar={(lista) => alterarIdentidade('capas', lista)}
                      aoEnviando={(ativo) => setEnvios((atual) => ({ ...atual, capa: ativo }))}
                      desabilitado={salvandoIdentidade}
                    />

                    <label className="campo">
                      <span>Aviso no cardápio (opcional)</span>
                      <textarea
                        value={identidade.aviso}
                        onChange={(evento) => alterarIdentidade('aviso', evento.target.value)}
                        placeholder="Ex: Hoje não abrimos por causa do feriado."
                        maxLength={160}
                        rows={2}
                      />
                      <span className="identidade__dica">
                        Aparece numa faixa vermelha no topo do cardápio, abaixo do banner.{' '}
                        {160 - identidade.aviso.length} caracteres restantes.
                      </span>
                    </label>

                    <div className="painel__acoes identidade__acoes">
                      {identidadeSuja && (
                        <span className="horarios__pendente">alterações não salvas</span>
                      )}
                      {identidadeSalva && !identidadeSuja && (
                        <span className="horarios__salvo">salvo</span>
                      )}

                      <button
                        className="botao"
                        type="submit"
                        disabled={salvandoIdentidade || enviandoImagem}
                      >
                        {enviandoImagem
                          ? 'Enviando a imagem…'
                          : salvandoIdentidade
                            ? 'Salvando…'
                            : 'Salvar identidade'}
                      </button>
                    </div>
                  </form>
                </div>
              </section>

              <section className="painel__secao">
                <h2 className="painel__subtitulo">Contato e localização</h2>
                <p className="painel__ajuda">
                  É o rodapé do cardápio: endereço com botão de mapa, redes sociais e a grade de
                  horários. Tudo opcional — o que ficar vazio simplesmente não aparece.
                </p>

                {erroContato && <p className="painel__aviso painel__aviso--erro">{erroContato}</p>}

                <form className="contato" onSubmit={salvarContato}>
                  <div className="contato__bloco">
                    <h3 className="contato__titulo">Endereço</h3>
                    <p className="contato__dica">
                      Rua e número bastam para o botão "Abrir no mapa" acertar o lugar.
                    </p>

                    <div className="contato__endereco">
                      <label className="campo contato__rua">
                        <span>Rua</span>
                        <input
                          value={contato.endereco.rua}
                          onChange={(evento) => alterarEndereco('rua', evento.target.value)}
                          placeholder="Ex: Rua das Flores"
                          maxLength={120}
                        />
                      </label>

                      <label className="campo contato__numero">
                        <span>Número</span>
                        <input
                          value={contato.endereco.numero}
                          onChange={(evento) => alterarEndereco('numero', evento.target.value)}
                          placeholder="123"
                          maxLength={20}
                        />
                      </label>

                      <label className="campo contato__complemento">
                        <span>Complemento</span>
                        <input
                          value={contato.endereco.complemento}
                          onChange={(evento) => alterarEndereco('complemento', evento.target.value)}
                          placeholder="Loja 2, fundos…"
                          maxLength={80}
                        />
                      </label>

                      <label className="campo contato__cidade">
                        <span>Cidade</span>
                        <input
                          value={contato.endereco.cidade}
                          onChange={(evento) => alterarEndereco('cidade', evento.target.value)}
                          placeholder="São Paulo"
                          maxLength={80}
                        />
                      </label>

                      <label className="campo contato__estado">
                        <span>UF</span>
                        <input
                          value={contato.endereco.estado}
                          onChange={(evento) =>
                            alterarEndereco('estado', evento.target.value.toUpperCase().slice(0, 2))
                          }
                          placeholder="SP"
                          maxLength={2}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="contato__bloco">
                    <div className="contato__cabeca">
                      <div>
                        <h3 className="contato__titulo">Redes sociais</h3>
                        <p className="contato__dica">
                          Só as que você usa. Cada uma vira um botão no rodapé.
                        </p>
                      </div>

                      <span className="contato__contagem">
                        {contato.redesSociais.length} de {LIMITE_REDES}
                      </span>
                    </div>

                    {contato.redesSociais.length === 0 ? (
                      <p className="contato__vazio">
                        Nenhuma rede cadastrada. O rodapé mostra só endereço, horário e o botão de
                        WhatsApp — esse vem do telefone da loja.
                      </p>
                    ) : (
                      <ul className="contato__redes">
                        {contato.redesSociais.map((rede, indice) => (
                          <li className="contato__rede" key={rede.chave}>
                            <label className="contato__rede-tipo">
                              <span className="contato__oculto">Rede</span>
                              <select
                                value={rede.tipo}
                                onChange={(evento) =>
                                  alterarRede(rede.chave, 'tipo', evento.target.value)
                                }
                                aria-label={`Rede ${indice + 1}`}
                              >
                                {REDES.map((opcao) => (
                                  <option key={opcao.valor} value={opcao.valor}>
                                    {opcao.rotulo}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <input
                              className="contato__rede-url"
                              value={rede.url}
                              onChange={(evento) =>
                                alterarRede(rede.chave, 'url', evento.target.value)
                              }
                              placeholder="instagram.com/sualoja"
                              inputMode="url"
                              maxLength={200}
                              aria-label={`Link da rede ${indice + 1}`}
                            />

                            <button
                              className="contato__rede-remover"
                              type="button"
                              onClick={() => removerRede(rede.chave)}
                              aria-label={`Remover rede ${indice + 1}`}
                              title="Remover rede"
                            >
                              <IconeLixeira />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <button
                      className="botao botao--secundario botao--pequeno contato__adicionar"
                      type="button"
                      onClick={adicionarRede}
                      disabled={contato.redesSociais.length >= LIMITE_REDES}
                    >
                      Adicionar rede
                    </button>

                    {contato.redesSociais.length >= LIMITE_REDES && (
                      <p className="contato__dica contato__limite">
                        Chegou no limite de {LIMITE_REDES}. Remova uma para adicionar outra.
                      </p>
                    )}
                  </div>

                  <div className="contato__bloco">
                    <h3 className="contato__titulo">Horário no rodapé</h3>

                    <label className="contato__interruptor">
                      <input
                        type="checkbox"
                        checked={contato.mostrarHorarios}
                        onChange={alternarMostrarHorarios}
                      />

                      <span className="contato__trilho" aria-hidden="true">
                        <span className="contato__trilho-bola" />
                      </span>

                      <span className="contato__interruptor-texto">
                        <strong>
                          {contato.mostrarHorarios ? 'Mostrar os horários' : 'Esconder os horários'}
                        </strong>
                        <span>
                          Os 7 dias da semana, com hoje destacado. Desligado, o rodapé fica sem a
                          grade — o status de aberto/fechado continua no topo.
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="painel__acoes contato__acoes">
                    {contatoSujo && (
                      <span className="horarios__pendente">alterações não salvas</span>
                    )}
                    {contatoSalvo && !contatoSujo && (
                      <span className="horarios__salvo">salvo</span>
                    )}

                    <button className="botao" type="submit" disabled={salvandoContato}>
                      {salvandoContato ? 'Salvando…' : 'Salvar contato'}
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}
        </div>

        <div className="config__painel" hidden={aba !== 'horarios'}>
          <AbaHorarios />
        </div>

        <div className="config__painel" hidden={aba !== 'delivery'}>
          <Delivery />
        </div>
      </main>
    </div>
  )
}
