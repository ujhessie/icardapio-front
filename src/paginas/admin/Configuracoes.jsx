import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import CampoImagem from '../../componentes/admin/CampoImagem.jsx'
import GaleriaBanners from '../../componentes/admin/GaleriaBanners.jsx'
import { IconeLixeira } from '../../componentes/admin/cardapio/icones.jsx'
import Delivery from './Delivery.jsx'
import { lojas as servicoLojas } from '../../servicos/lojas.js'
import { statusDaLoja } from '../../utils/horario.js'
import './Configuracoes.css'

/*
 * Configurações da loja, divididas em três abas.
 *
 * 1. Funcionamento — pausa de emergência, grade da semana, etapas do quadro e
 *    formas de pagamento que o cliente pode escolher no checkout.
 * 2. Entrega — bairros atendidos, taxas e tempos estimados (componente
 *    Delivery, com salvamento imediato).
 * 3. Loja — identidade, contato e localização: o que o cliente vê no cardápio.
 *
 * Cada aba é uma rota de verdade (/admin/configuracoes/funcionamento, ...,
 * .../entrega, .../loja): F5 mantém a aba aberta e o submenu da lateral marca a
 * seção. No desktop quem navega é a lateral; a faixa de abas só aparece em
 * telas de até 1024px.
 *
 * Funcionamento e Loja acumulam edições em rascunho e salvam pelo botão do
 * topo; "Descartar" devolve o rascunho da aba ativa ao último estado salvo. O
 * interruptor "recebendo pedidos" é a pausa de emergência e vale na hora — não
 * faz parte do rascunho. Salvar uma aba não descarta o rascunho da outra.
 */

const COR_PADRAO = '#e85d04'
const LIMITE_REDES = 6
const FORMAS_PADRAO = ['pix', 'cartao', 'dinheiro']

const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

// Semana de segunda a domingo, como o dono pensa.
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0]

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

const ORDEM_DAS_ETAPAS = ETAPAS_DO_FLUXO.map((etapa) => etapa.status)

// Formas de pagamento do checkout, na ordem em que aparecem para o cliente.
const FORMAS_DE_PAGAMENTO = [
  {
    valor: 'pix',
    rotulo: 'Pix',
    ajuda: 'O cliente paga por Pix na entrega ou na retirada.',
  },
  {
    valor: 'cartao',
    rotulo: 'Cartão na entrega',
    ajuda: 'Débito ou crédito na maquininha, na porta ou no balcão.',
  },
  {
    valor: 'dinheiro',
    rotulo: 'Dinheiro',
    ajuda: 'Em espécie. O cliente pode informar o troco para quanto precisa.',
  },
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

const ABAS = [
  { chave: 'funcionamento', rotulo: 'Funcionamento', para: '/admin/configuracoes/funcionamento' },
  { chave: 'entrega', rotulo: 'Entrega', para: '/admin/configuracoes/entrega' },
  { chave: 'loja', rotulo: 'Loja', para: '/admin/configuracoes/loja' },
]

const ICONES_DAS_ABAS = {
  funcionamento: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  entrega: (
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
  if (pathname.endsWith('/entrega')) return 'entrega'
  if (pathname.endsWith('/loja')) return 'loja'
  return 'funcionamento'
}

function gradePadrao() {
  return ORDEM_SEMANA.map((dia) => ({
    dia,
    aberto: true,
    abre: '18:00',
    fecha: '23:00',
  }))
}

function completarGrade(grade) {
  return ORDEM_SEMANA.map((dia) => {
    const salvo = grade.find((item) => item.dia === dia)

    return salvo
      ? { ...salvo }
      : { dia, aberto: false, abre: '18:00', fecha: '23:00' }
  })
}

// Lista de formas de pagamento válida; ausência ou valor antigo cai no padrão.
function formasDaLoja(dados) {
  const lista = dados?.formasPagamento

  if (!Array.isArray(lista)) return [...FORMAS_PADRAO]

  const validas = FORMAS_PADRAO.filter((forma) => lista.includes(forma))

  return validas.length > 0 ? validas : [...FORMAS_PADRAO]
}

function fluxoDaLoja(dados) {
  const fluxo = dados?.fluxoPedidos || {}

  return {
    etapas: Array.isArray(fluxo.etapas)
      ? ORDEM_DAS_ETAPAS.filter((etapa) => fluxo.etapas.includes(etapa))
      : [...ORDEM_DAS_ETAPAS],
    autoAceite: Boolean(fluxo.autoAceite),
  }
}

// Rascunho da aba Funcionamento a partir do que está salvo no servidor.
function rascunhoFunc(dados) {
  const grade = Array.isArray(dados?.horarios) ? dados.horarios : []

  return {
    dias: grade.length === 0 ? gradePadrao() : completarGrade(grade),
    fluxo: fluxoDaLoja(dados),
    formas: formasDaLoja(dados),
  }
}

// Loja antiga guarda uma arte só em `capa`; a nova guarda a lista em `capas`.
function capasDaLoja(dados) {
  if (Array.isArray(dados?.capas) && dados.capas.length > 0) return dados.capas
  return dados?.capa ? [dados.capa] : []
}

// O input de cor só aceita "#rrggbb": valor antigo ou digitado à mão cai no padrão.
function corValida(valor) {
  return /^#[0-9a-f]{6}$/i.test(valor || '') ? valor : COR_PADRAO
}

// Chave só da tela: o React precisa de uma identidade estável por linha, e o
// servidor não guarda esse campo.
let contadorDeRedes = 0

function novaChaveDeRede() {
  contadorDeRedes += 1
  return `rede-${contadorDeRedes}`
}

function contatoDaLoja(dados) {
  const endereco = dados?.endereco || {}

  return {
    endereco: {
      rua: endereco.rua || '',
      numero: endereco.numero || '',
      complemento: endereco.complemento || '',
      cidade: endereco.cidade || '',
      estado: endereco.estado || '',
    },
    redesSociais: (dados?.redesSociais || []).map((rede) => ({
      chave: novaChaveDeRede(),
      tipo: rede.tipo || 'outro',
      url: rede.url || '',
    })),
    // Loja antiga, sem o campo gravado: o padrão é mostrar.
    mostrarHorarios: dados?.mostrarHorarios !== false,
  }
}

function rascunhoLoja(dados) {
  const contato = contatoDaLoja(dados)

  return {
    nome: dados?.nome || '',
    logo: dados?.logo || '',
    capas: capasDaLoja(dados),
    aviso: dados?.aviso || '',
    corPrimaria: corValida(dados?.corPrimaria),
    endereco: contato.endereco,
    redesSociais: contato.redesSociais,
    mostrarHorarios: contato.mostrarHorarios,
  }
}

// Serializa sem a chave transitória das redes: ela muda a cada leitura do
// servidor e não pode contar como "alteração não salva".
function serializarLoja(rascunho) {
  return JSON.stringify({
    ...rascunho,
    redesSociais: rascunho.redesSociais.map(({ tipo, url }) => ({ tipo, url })),
  })
}

function urlDeFundo(url) {
  return `url("${String(url).replace(/["\\]/g, '\\$&')}")`
}

export default function Configuracoes() {
  const { pathname } = useLocation()
  const aba = abaDaRota(pathname)

  const [loja, setLoja] = useState(null)
  const [func, setFunc] = useState(null)
  const [lojaForm, setLojaForm] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [erroFunc, setErroFunc] = useState('')
  const [erroLoja, setErroLoja] = useState('')
  const [salvandoFunc, setSalvandoFunc] = useState(false)
  const [salvandoLoja, setSalvandoLoja] = useState(false)
  const [pausando, setPausando] = useState(false)
  // Upload em voo: salvar no meio perderia a imagem.
  const [envios, setEnvios] = useState({})
  const [salvoAgora, setSalvoAgora] = useState('')
  const [aplicado, setAplicado] = useState(null)

  const erroFuncRef = useRef(null)
  const erroLojaRef = useRef(null)

  async function carregar() {
    setCarregando(true)
    setErroCarga('')

    try {
      const { loja: dados } = await servicoLojas.minha()

      setLoja(dados)
      setFunc(rascunhoFunc(dados))
      setLojaForm(rascunhoLoja(dados))
      setErroFunc('')
      setErroLoja('')
    } catch (e) {
      setErroCarga(e.message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  // "salvo" some sozinho, sem alert.
  useEffect(() => {
    if (!salvoAgora) return undefined

    const timer = setTimeout(() => setSalvoAgora(''), 1800)

    return () => clearTimeout(timer)
  }, [salvoAgora])

  useEffect(() => {
    if (aplicado === null) return undefined

    const timer = setTimeout(() => setAplicado(null), 1800)

    return () => clearTimeout(timer)
  }, [aplicado])

  useEffect(() => {
    if (erroFunc) erroFuncRef.current?.scrollIntoView({ block: 'center' })
  }, [erroFunc])

  useEffect(() => {
    if (erroLoja) erroLojaRef.current?.scrollIntoView({ block: 'center' })
  }, [erroLoja])

  const funcSalvo = useMemo(() => (loja ? rascunhoFunc(loja) : null), [loja])
  const lojaSalva = useMemo(() => (loja ? rascunhoLoja(loja) : null), [loja])

  const funcSujo = Boolean(func && funcSalvo && JSON.stringify(func) !== JSON.stringify(funcSalvo))
  const lojaSujo = Boolean(
    lojaForm && lojaSalva && serializarLoja(lojaForm) !== serializarLoja(lojaSalva),
  )
  const enviandoImagem = Object.values(envios).some(Boolean)

  const abaAtiva = aba === 'loja' ? 'loja' : 'funcionamento'
  const sujoAtivo = aba === 'funcionamento' ? funcSujo : aba === 'loja' ? lojaSujo : false
  const salvandoAtivo = aba === 'funcionamento' ? salvandoFunc : aba === 'loja' ? salvandoLoja : false
  const mostrarSalvo = salvoAgora === abaAtiva && !sujoAtivo
  const formId = aba === 'funcionamento' ? 'config-form-funcionamento' : 'config-form-loja'
  const podeSalvar =
    Boolean(loja) && !carregando && sujoAtivo && !salvandoAtivo && !enviandoImagem && !pausando

  /* ---------------- Funcionamento ---------------- */

  const recebendo = loja?.aberta !== false
  const gradeSalva = Array.isArray(loja?.horarios) ? loja.horarios : []
  const semGrade = gradeSalva.length === 0
  const semanaSuja = semGrade && JSON.stringify(func?.dias || []) !== JSON.stringify(gradePadrao())
  // Loja sem grade salva vive só do interruptor; a prévia do status mostra o
  // que o cliente vê hoje até o dono mexer na semana.
  const status = statusDaLoja({
    aberta: recebendo,
    horarios: semGrade && !semanaSuja ? [] : func?.dias || [],
    datasEspeciais: loja?.datasEspeciais || [],
  })
  const aceitando = recebendo && status.aberto
  const tituloStatus = !recebendo
    ? 'Pedidos pausados'
    : status.aberto
      ? 'Aceitando pedidos'
      : 'Fora do horário'
  const textoStatus = recebendo
    ? status.texto
    : 'Você desligou o recebimento. Nada entra até religar.'
  const ultimaEtapa =
    func && func.fluxo.etapas.length > 0
      ? ETAPAS_DO_FLUXO.find((etapa) => etapa.status === func.fluxo.etapas[func.fluxo.etapas.length - 1])
      : null

  async function alternarRecebimento() {
    if (pausando || !loja) return

    const anterior = loja.aberta !== false
    const novo = !anterior

    setErroFunc('')
    setPausando(true)
    // Otimista: o status muda na hora; se a API recusar, volta como estava.
    setLoja((atual) => (atual ? { ...atual, aberta: novo } : atual))

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({ aberta: novo })
      setLoja(dados)
    } catch (e) {
      setLoja((atual) => (atual ? { ...atual, aberta: anterior } : atual))
      setErroFunc(e.message)
    } finally {
      setPausando(false)
    }
  }

  function alterarDia(dia, mudanca) {
    setFunc((atual) => ({
      ...atual,
      dias: atual.dias.map((item) => (item.dia === dia ? { ...item, ...mudanca } : item)),
    }))
    setErroFunc('')
    setSalvoAgora('')
  }

  function aplicarHorario(referencia) {
    setFunc((atual) => ({
      ...atual,
      dias: atual.dias.map((item) => ({
        ...item,
        abre: referencia.abre,
        fecha: referencia.fecha,
      })),
    }))
    setAplicado(referencia.dia)
    setErroFunc('')
    setSalvoAgora('')
  }

  function alternarEtapa(statusDaEtapa) {
    setFunc((atual) => {
      const escolhidas = atual.fluxo.etapas.includes(statusDaEtapa)
        ? atual.fluxo.etapas.filter((etapa) => etapa !== statusDaEtapa)
        : [...atual.fluxo.etapas, statusDaEtapa]

      return {
        ...atual,
        fluxo: {
          ...atual.fluxo,
          // Sempre na ordem do atendimento, nunca na ordem dos cliques.
          etapas: ORDEM_DAS_ETAPAS.filter((etapa) => escolhidas.includes(etapa)),
        },
      }
    })
    setErroFunc('')
    setSalvoAgora('')
  }

  function alternarAutoAceite() {
    setFunc((atual) => ({
      ...atual,
      fluxo: { ...atual.fluxo, autoAceite: !atual.fluxo.autoAceite },
    }))
    setErroFunc('')
    setSalvoAgora('')
  }

  function alternarForma(valor) {
    const ligada = func.formas.includes(valor)

    // A API recusaria a lista vazia; aqui o clique simplesmente não desliga a
    // última forma e explica o porquê.
    if (ligada && func.formas.length === 1) {
      setErroFunc('Deixe pelo menos uma forma de pagamento ligada.')
      return
    }

    const escolhidas = ligada
      ? func.formas.filter((forma) => forma !== valor)
      : [...func.formas, valor]

    setFunc((atual) => ({
      ...atual,
      formas: FORMAS_PADRAO.filter((forma) => escolhidas.includes(forma)),
    }))
    setErroFunc('')
    setSalvoAgora('')
  }

  async function salvarFunc(evento) {
    evento.preventDefault()

    if (!loja || !func || salvandoFunc || pausando || enviandoImagem) return

    setErroFunc('')

    if (func.fluxo.etapas.length === 0) {
      setErroFunc('Escolha pelo menos uma etapa para o quadro.')
      return
    }

    const diaSemHorario = func.dias.find((dia) => dia.aberto && (!dia.abre || !dia.fecha))

    if (diaSemHorario) {
      setErroFunc(
        `Informe a abertura e o fechamento de ${NOMES_DIAS[diaSemHorario.dia].toLowerCase()}.`,
      )
      return
    }

    if (func.formas.length === 0) {
      setErroFunc('Deixe pelo menos uma forma de pagamento ligada.')
      return
    }

    // Loja sem grade salva continua vivendo só do interruptor enquanto o dono
    // não mexe na semana: salvar outra seção não liga um horário que ninguém pediu.
    const enviarHorarios = !semGrade || semanaSuja
    const corpo = {
      fluxoPedidos: { etapas: func.fluxo.etapas, autoAceite: func.fluxo.autoAceite },
      formasPagamento: func.formas,
    }

    if (enviarHorarios) {
      corpo.horarios = func.dias.map((dia) => ({
        dia: dia.dia,
        aberto: dia.aberto,
        abre: dia.abre || '18:00',
        fecha: dia.fecha || '23:00',
      }))
    }

    setSalvandoFunc(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha(corpo)

      setLoja(dados)
      setFunc(rascunhoFunc(dados))
      setSalvoAgora('funcionamento')
    } catch (e) {
      setErroFunc(e.message)
    } finally {
      setSalvandoFunc(false)
    }
  }

  /* ---------------- Loja ---------------- */

  function alterarLoja(campo, valor) {
    setLojaForm((atual) => ({ ...atual, [campo]: valor }))
    setErroLoja('')
    setSalvoAgora('')
  }

  function alterarEndereco(campo, valor) {
    setLojaForm((atual) => ({
      ...atual,
      endereco: { ...atual.endereco, [campo]: valor },
    }))
    setErroLoja('')
    setSalvoAgora('')
  }

  function alterarRede(chave, campo, valor) {
    setLojaForm((atual) => ({
      ...atual,
      redesSociais: atual.redesSociais.map((rede) =>
        rede.chave === chave ? { ...rede, [campo]: valor } : rede,
      ),
    }))
    setErroLoja('')
    setSalvoAgora('')
  }

  function adicionarRede() {
    setLojaForm((atual) => {
      if (atual.redesSociais.length >= LIMITE_REDES) return atual

      return {
        ...atual,
        redesSociais: [
          ...atual.redesSociais,
          { chave: novaChaveDeRede(), tipo: 'instagram', url: '' },
        ],
      }
    })
    setErroLoja('')
    setSalvoAgora('')
  }

  function removerRede(chave) {
    setLojaForm((atual) => ({
      ...atual,
      redesSociais: atual.redesSociais.filter((rede) => rede.chave !== chave),
    }))
    setErroLoja('')
    setSalvoAgora('')
  }

  async function salvarLoja(evento) {
    evento.preventDefault()

    if (!loja || !lojaForm || salvandoLoja || enviandoImagem) return

    setErroLoja('')

    const nome = lojaForm.nome.trim()

    if (nome.length < 2) {
      setErroLoja('Informe o nome da loja.')
      return
    }

    const { endereco } = lojaForm

    // Endereço pela metade não abre mapa nenhum: número sem rua não é lugar.
    if (!endereco.rua.trim() && endereco.numero.trim()) {
      setErroLoja('Informe a rua junto com o número do endereço.')
      return
    }

    setSalvandoLoja(true)

    try {
      const { loja: dados } = await servicoLojas.atualizarMinha({
        nome,
        logo: lojaForm.logo,
        // `capas` manda; `capa` vai junto para o campo antigo continuar certo.
        capas: lojaForm.capas,
        capa: lojaForm.capas[0] || '',
        aviso: lojaForm.aviso.trim(),
        corPrimaria: corValida(lojaForm.corPrimaria),
        endereco: {
          ...endereco,
          rua: endereco.rua.trim(),
          numero: endereco.numero.trim(),
          complemento: endereco.complemento.trim(),
          cidade: endereco.cidade.trim(),
          estado: endereco.estado.trim().toUpperCase(),
        },
        // A chave da linha é só da tela — não vai para o servidor.
        redesSociais: lojaForm.redesSociais.map(({ tipo, url }) => ({ tipo, url: url.trim() })),
        mostrarHorarios: lojaForm.mostrarHorarios,
      })

      setLoja(dados)
      setLojaForm(rascunhoLoja(dados))
      setSalvoAgora('loja')
    } catch (e) {
      setErroLoja(e.message)
    } finally {
      setSalvandoLoja(false)
    }
  }

  function descartar() {
    if (salvandoAtivo || enviandoImagem || pausando) return

    if (aba === 'funcionamento' && loja) {
      setFunc(rascunhoFunc(loja))
      setErroFunc('')
    }

    if (aba === 'loja' && loja) {
      setLojaForm(rascunhoLoja(loja))
      setErroLoja('')
    }

    setSalvoAgora('')
  }

  const corDaLoja = lojaForm ? corValida(lojaForm.corPrimaria) : COR_PADRAO
  const capaDaLoja = lojaForm?.capas[0] || ''
  const inicialDaLoja = ((lojaForm?.nome || '').trim() || 'Loja').charAt(0).toUpperCase()

  return (
    <div className="config">
      <header className="config__cabecalho">
        <div className="config__titulo-bloco">
          <h1 className="config__titulo">Configurações</h1>
          <p className="config__subtitulo">
            Como a loja funciona, recebe pedidos e aparece para o cliente.
          </p>
        </div>

        <div className="config__abas" role="tablist" aria-label="Seções de configurações">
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

        {/* Entrega salva sozinha (cada bairro na hora): sem botões globais. */}
        {aba !== 'entrega' && (
          <div className="config__acoes">
            {sujoAtivo && <span className="config__pendente">alterações não salvas</span>}
            {mostrarSalvo && (
              <span className="config__salvo" role="status">
                salvo
              </span>
            )}

            <button
              className="config__botao config__botao--claro"
              type="button"
              onClick={descartar}
              disabled={!sujoAtivo || salvandoAtivo || enviandoImagem || pausando}
            >
              Descartar
            </button>

            <button
              className="config__botao config__botao--laranja"
              type="submit"
              form={formId}
              disabled={!podeSalvar}
            >
              {salvandoAtivo
                ? 'Salvando…'
                : enviandoImagem
                  ? 'Enviando imagem…'
                  : 'Salvar alterações'}
            </button>
          </div>
        )}
      </header>

      {aba === 'entrega' && (
        <div className="config__painel">
          <Delivery />
        </div>
      )}

      {aba !== 'entrega' &&
        (carregando ? (
          <p className="config__carregando" role="status">
            Carregando configurações…
          </p>
        ) : !loja ? (
          <div className="config__falha" role="alert">
            <p>{erroCarga || 'Não foi possível carregar as configurações.'}</p>
            <button className="config__botao config__botao--claro" type="button" onClick={carregar}>
              Tentar de novo
            </button>
          </div>
        ) : aba === 'funcionamento' && func ? (
          <form
            id="config-form-funcionamento"
            className="config__painel config__form"
            onSubmit={salvarFunc}
            noValidate
          >
            {erroFunc && (
              <p className="config__aviso config__aviso--erro" role="alert" ref={erroFuncRef}>
                {erroFunc}
              </p>
            )}

            <section className="config-secao">
              <div className="config-status">
                <div className="config-status__texto">
                  <span
                    className={`config-status__farol ${aceitando ? 'config-status__farol--aberto' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="config-status__bloco">
                    <h2 className="config-status__titulo">{tituloStatus}</h2>
                    <p className="config-status__ajuda">{textoStatus}</p>
                  </div>
                </div>

                <div className="config-status__controle">
                  <input
                    type="checkbox"
                    role="switch"
                    className="config-switch config-switch--grande config-switch--verde"
                    checked={recebendo}
                    onChange={alternarRecebimento}
                    disabled={pausando}
                    aria-label="Receber pedidos"
                  />
                  <span className="config-status__legenda" aria-hidden="true">
                    {recebendo ? 'Ligado' : 'Desligado'}
                  </span>
                </div>
              </div>
            </section>

            <section className="config-secao">
              <h2 className="config-secao__titulo">Semana</h2>
              <p className="config-secao__ajuda">
                Um horário por dia. “Aplicar a todos” repete o horário nos outros dias.
              </p>

              {semGrade && (
                <p className="config-secao__recado">
                  Sua loja ainda não tem grade salva — hoje vale só o interruptor. A semana abaixo
                  é um ponto de partida: ao salvar, ela passa a valer de verdade.
                </p>
              )}

              <ul className="semana">
                {func.dias.map((dia) => (
                  <li
                    className={`semana__dia ${dia.aberto ? '' : 'semana__dia--fechado'}`}
                    key={dia.dia}
                  >
                    <span className="semana__nome">{NOMES_DIAS[dia.dia]}</span>

                    <div className="semana__horas">
                      <input
                        className="semana__hora"
                        type="time"
                        value={dia.abre}
                        disabled={!dia.aberto}
                        aria-label={`Abertura de ${NOMES_DIAS[dia.dia]}`}
                        onChange={(evento) => alterarDia(dia.dia, { abre: evento.target.value })}
                      />
                      <span className="semana__as">às</span>
                      <input
                        className="semana__hora"
                        type="time"
                        value={dia.fecha}
                        disabled={!dia.aberto}
                        aria-label={`Fechamento de ${NOMES_DIAS[dia.dia]}`}
                        onChange={(evento) => alterarDia(dia.dia, { fecha: evento.target.value })}
                      />
                    </div>

                    <label className="semana__aberto">
                      <input
                        type="checkbox"
                        className="config-check config-check--verde"
                        checked={dia.aberto}
                        onChange={(evento) =>
                          alterarDia(dia.dia, { aberto: evento.target.checked })
                        }
                      />
                      <span>aberto</span>
                    </label>

                    <button
                      className="semana__aplicar"
                      type="button"
                      onClick={() => aplicarHorario(dia)}
                      disabled={!dia.aberto}
                    >
                      {aplicado === dia.dia ? 'aplicado' : 'aplicar a todos'}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="config-secao">
              <h2 className="config-secao__titulo">Fluxo de pedidos</h2>
              <p className="config-secao__ajuda">
                Escolha o que aparece no quadro e na tela de acompanhamento do cliente.
              </p>

              <div className="config-fluxo__cabeca">
                <span className="config-fluxo__rotulo">Etapas visíveis</span>
                <span className="config-fluxo__contagem">
                  {func.fluxo.etapas.length} de {ETAPAS_DO_FLUXO.length} visíveis
                </span>
              </div>

              <div className="config-fluxo__cards">
                {ETAPAS_DO_FLUXO.map((etapa, indice) => {
                  const ativa = func.fluxo.etapas.includes(etapa.status)

                  return (
                    <label
                      className={`config-fluxo__card ${ativa ? 'config-fluxo__card--ativa' : ''}`}
                      key={etapa.status}
                    >
                      <input
                        type="checkbox"
                        className="config-check config-check--laranja config-fluxo__check"
                        checked={ativa}
                        onChange={() => alternarEtapa(etapa.status)}
                        aria-label={`Mostrar etapa ${etapa.rotulo}`}
                      />
                      <span className="config-fluxo__numero" aria-hidden="true">
                        {String(indice + 1).padStart(2, '0')}
                      </span>
                      <span className="config-fluxo__nome">{etapa.rotulo}</span>
                      <span className="config-fluxo__ajuda">{etapa.ajuda}</span>
                    </label>
                  )
                })}
              </div>

              <div className="config-fluxo__auto">
                <div className="config-fluxo__auto-texto">
                  <strong className="config-fluxo__auto-titulo">
                    Aceitar pedidos automaticamente
                  </strong>
                  <span className="config-fluxo__auto-ajuda">
                    Todo pedido novo já entra como Aceito. Você só avança para o preparo.
                  </span>
                </div>

                <input
                  type="checkbox"
                  role="switch"
                  className="config-switch config-switch--laranja"
                  checked={func.fluxo.autoAceite}
                  onChange={alternarAutoAceite}
                  aria-label="Aceitar pedidos automaticamente"
                />
              </div>

              <p className="config-fluxo__nota">
                {ultimaEtapa ? (
                  <>
                    A última etapa do quadro é <strong>{ultimaEtapa.rotulo}</strong>: quem chega
                    nela finaliza o pedido.
                  </>
                ) : (
                  'Nenhuma etapa escolhida.'
                )}
              </p>
            </section>

            <div className="config__rodape-secao">
              <section className="config-secao">
                <h2 className="config-secao__titulo">Formas de pagamento</h2>
                <p className="config-secao__ajuda">
                  O que o cliente pode escolher para pagar. Deixe pelo menos uma forma ligada.
                </p>

                <div className="config-pagamentos">
                  {FORMAS_DE_PAGAMENTO.map((forma) => {
                    const ligada = func.formas.includes(forma.valor)

                    return (
                      <label
                        className={`config-pagamento ${ligada ? '' : 'config-pagamento--desligado'}`}
                        key={forma.valor}
                      >
                        <div className="config-pagamento__topo">
                          <strong className="config-pagamento__nome">{forma.rotulo}</strong>
                          <input
                            type="checkbox"
                            role="switch"
                            className="config-switch config-switch--laranja"
                            checked={ligada}
                            onChange={() => alternarForma(forma.valor)}
                            aria-label={`Aceitar ${forma.rotulo}`}
                          />
                        </div>
                        <span className="config-pagamento__ajuda">{forma.ajuda}</span>
                      </label>
                    )
                  })}
                </div>
              </section>

              <p className="config-nota">
                O som de pedido novo é ligado pelo sino no topo do painel e vale só neste aparelho.
              </p>
            </div>
          </form>
        ) : aba === 'loja' && lojaForm ? (
          <form
            id="config-form-loja"
            className="config__painel config__form"
            onSubmit={salvarLoja}
            noValidate
          >
            {erroLoja && (
              <p className="config__aviso config__aviso--erro" role="alert" ref={erroLojaRef}>
                {erroLoja}
              </p>
            )}

            <section className="config-secao">
              <h2 className="config-secao__titulo">Identidade da loja</h2>
              <p className="config-secao__ajuda">
                Nome, logo, banner, aviso do topo e cor. É a primeira coisa que o cliente vê quando
                abre o cardápio.
              </p>

              <div className="loja-identidade">
                <div className="loja-identidade__lado">
                  <div className="loja-previa">
                    <span className="loja-previa__topo">como o cliente vê</span>

                    <div
                      className="loja-previa__capa"
                      style={
                        capaDaLoja
                          ? { backgroundImage: urlDeFundo(capaDaLoja) }
                          : { backgroundColor: corDaLoja }
                      }
                    >
                      {!capaDaLoja && (
                        <span className="loja-previa__dica">
                          sem banner — o topo fica na cor da loja
                        </span>
                      )}
                    </div>

                    <div className="loja-previa__rodape">
                      <span
                        className="loja-previa__logo"
                        style={{ backgroundColor: corDaLoja }}
                        aria-hidden="true"
                      >
                        {lojaForm.logo ? (
                          <img src={lojaForm.logo} alt="" />
                        ) : (
                          inicialDaLoja
                        )}
                      </span>

                      <span className="loja-previa__texto">
                        <strong className="loja-previa__nome">
                          {lojaForm.nome.trim() || 'Nome da loja'}
                        </strong>
                        {loja?.slug && (
                          <span className="loja-previa__slug">/{loja.slug}</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="loja-identidade__campos">
                    <label className="config-campo">
                      <span className="config-campo__rotulo">Nome da loja</span>
                      <input
                        className="config-campo__entrada"
                        value={lojaForm.nome}
                        onChange={(evento) => alterarLoja('nome', evento.target.value)}
                        placeholder="Ex: Pizzaria do Zé"
                        maxLength={60}
                      />
                    </label>

                    <div className="config-campo">
                      <span className="config-campo__rotulo">Cor principal</span>

                      <div className="loja-cor">
                        <input
                          type="color"
                          className="loja-cor__amostra"
                          value={corDaLoja}
                          onChange={(evento) => alterarLoja('corPrimaria', evento.target.value)}
                          aria-label="Cor principal da loja"
                        />
                        <code className="loja-cor__hex">{corDaLoja.toUpperCase()}</code>

                        {corDaLoja !== COR_PADRAO && (
                          <button
                            className="loja-cor__voltar"
                            type="button"
                            onClick={() => alterarLoja('corPrimaria', COR_PADRAO)}
                          >
                            voltar ao padrão
                          </button>
                        )}
                      </div>

                      <p className="loja-dica">
                        Usada nos botões, no topo e no destaque do cardápio.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="loja-identidade__arquivos">
                  <CampoImagem
                    rotulo="Logo"
                    ajuda="De preferência quadrada e com fundo transparente (PNG). Aparece no topo do cardápio."
                    tipo="logo"
                    formato="logo"
                    valor={lojaForm.logo}
                    onMudar={(url) => alterarLoja('logo', url)}
                    aoEnviando={(ativo) => setEnvios((atual) => ({ ...atual, logo: ativo }))}
                    desabilitado={salvandoLoja}
                  />

                  <GaleriaBanners
                    capas={lojaForm.capas}
                    limite={5}
                    onMudar={(lista) => alterarLoja('capas', lista)}
                    aoEnviando={(ativo) => setEnvios((atual) => ({ ...atual, capas: ativo }))}
                    desabilitado={salvandoLoja}
                  />

                  <label className="config-campo loja-aviso">
                    <span className="config-campo__rotulo">Aviso no cardápio (opcional)</span>
                    <textarea
                      className="config-textarea"
                      value={lojaForm.aviso}
                      onChange={(evento) => alterarLoja('aviso', evento.target.value)}
                      placeholder="Ex: Hoje não abrimos por causa do feriado."
                      maxLength={160}
                      rows={2}
                    />
                    <span className="loja-dica">
                      Aparece numa faixa vermelha no topo do cardápio, abaixo do banner.{' '}
                      {160 - lojaForm.aviso.length} caracteres restantes.
                    </span>
                  </label>
                </div>
              </div>
            </section>

            <section className="config-secao">
              <h2 className="config-secao__titulo">Contato e localização</h2>
              <p className="config-secao__ajuda">
                É o rodapé do cardápio: endereço com botão de mapa, redes sociais e a grade de
                horários. Tudo opcional — o que ficar vazio simplesmente não aparece.
              </p>

              <div className="config-contato">
                <div className="config-bloco">
                  <h3 className="config-bloco__titulo">Endereço</h3>
                  <p className="config-bloco__ajuda">
                    Rua e número bastam para o botão “Abrir no mapa” acertar o lugar.
                  </p>

                  <div className="config-endereco">
                    <div className="config-endereco__linha config-endereco__linha--rua">
                      <label className="config-campo config-endereco__campo--rua">
                        <span className="config-campo__rotulo">Rua</span>
                        <input
                          className="config-campo__entrada"
                          value={lojaForm.endereco.rua}
                          onChange={(evento) => alterarEndereco('rua', evento.target.value)}
                          placeholder="Ex: Rua das Flores"
                          maxLength={120}
                        />
                      </label>

                      <label className="config-campo config-endereco__campo--numero">
                        <span className="config-campo__rotulo">Número</span>
                        <input
                          className="config-campo__entrada"
                          value={lojaForm.endereco.numero}
                          onChange={(evento) => alterarEndereco('numero', evento.target.value)}
                          placeholder="123"
                          maxLength={20}
                        />
                      </label>
                    </div>

                    <div className="config-endereco__linha config-endereco__linha--cidade">
                      <label className="config-campo config-endereco__campo--complemento">
                        <span className="config-campo__rotulo">Complemento</span>
                        <input
                          className="config-campo__entrada"
                          value={lojaForm.endereco.complemento}
                          onChange={(evento) => alterarEndereco('complemento', evento.target.value)}
                          placeholder="Loja 2, fundos…"
                          maxLength={80}
                        />
                      </label>

                      <label className="config-campo config-endereco__campo--cidade">
                        <span className="config-campo__rotulo">Cidade</span>
                        <input
                          className="config-campo__entrada"
                          value={lojaForm.endereco.cidade}
                          onChange={(evento) => alterarEndereco('cidade', evento.target.value)}
                          placeholder="São Paulo"
                          maxLength={80}
                        />
                      </label>

                      <label className="config-campo config-endereco__campo--estado">
                        <span className="config-campo__rotulo">UF</span>
                        <input
                          className="config-campo__entrada"
                          value={lojaForm.endereco.estado}
                          onChange={(evento) =>
                            alterarEndereco(
                              'estado',
                              evento.target.value.toUpperCase().slice(0, 2),
                            )
                          }
                          placeholder="SP"
                          maxLength={2}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="config-bloco">
                  <div className="config-bloco__cabeca">
                    <div>
                      <h3 className="config-bloco__titulo">Redes sociais</h3>
                      <p className="config-bloco__ajuda">
                        Só as que você usa. Cada uma vira um botão no rodapé.
                      </p>
                    </div>

                    <span className="config-bloco__contagem">
                      {lojaForm.redesSociais.length} de {LIMITE_REDES}
                    </span>
                  </div>

                  {lojaForm.redesSociais.length === 0 ? (
                    <p className="config-redes__vazio">
                      Nenhuma rede cadastrada. O rodapé mostra só endereço, horário e o botão de
                      WhatsApp — esse vem do telefone da loja.
                    </p>
                  ) : (
                    <ul className="config-redes">
                      {lojaForm.redesSociais.map((rede, indice) => (
                        <li className="config-redes__item" key={rede.chave}>
                          <select
                            className="config-redes__tipo"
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

                          <input
                            className="config-redes__url"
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
                            className="config-redes__remover"
                            type="button"
                            onClick={() => removerRede(rede.chave)}
                            aria-label={`Remover rede ${indice + 1}`}
                            title="Remover rede"
                          >
                            <IconeLixeira tamanho={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <button
                    className="config__botao config__botao--pequeno config__botao--claro config-redes__adicionar"
                    type="button"
                    onClick={adicionarRede}
                    disabled={lojaForm.redesSociais.length >= LIMITE_REDES}
                  >
                    Adicionar rede
                  </button>

                  {lojaForm.redesSociais.length >= LIMITE_REDES && (
                    <p className="config-bloco__dica">
                      Chegou no limite de {LIMITE_REDES}. Remova uma para adicionar outra.
                    </p>
                  )}
                </div>

                <div className="config-bloco config-bloco--horario">
                  <h3 className="config-bloco__titulo">Horário no rodapé</h3>

                  <label className="config-switch-linha">
                    <input
                      type="checkbox"
                      role="switch"
                      className="config-switch config-switch--verde config-switch--medio"
                      checked={lojaForm.mostrarHorarios}
                      onChange={(evento) => alterarLoja('mostrarHorarios', evento.target.checked)}
                    />
                    <span className="config-switch-linha__rotulo">Mostrar os horários</span>
                  </label>

                  <p className="config-bloco__ajuda">
                    Os 7 dias da semana, com hoje destacado. Desligado, o rodapé fica sem a grade —
                    o status de aberto/fechado continua no topo.
                  </p>
                </div>
              </div>
            </section>
          </form>
        ) : null)}
    </div>
  )
}
