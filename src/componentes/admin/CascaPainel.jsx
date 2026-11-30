import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contextos/AuthContexto.jsx'
import { lojas as servicoLojas } from '../../servicos/lojas.js'
import { guardarSom, pararAlerta, prepararSom, somDestravado, somLigado, tocarAlerta, tocarSino } from '../../servicos/som.js'
import { abrirCanalDaLoja, ehPedidoLocal } from '../../servicos/tempoReal.js'
import './CascaPainel.css'

/*
 * Casca do painel: a moldura de todas as telas do lojista.
 *
 * Desktop = barra lateral fixa. Mobile = cabeçalho curto + barra inferior.
 * A ideia é que cada página cuide só do próprio conteúdo, e aqui fique tudo
 * que precisa estar em todas: marca, navegação, status do sistema e sair.
 *
 * Também é aqui que mora o sino: uma consulta só para a aba inteira, então o
 * alerta de pedido novo toca em qualquer tela do painel, não só no quadro.
 */

const MENU_LOJA = [
  { para: '/admin', fim: true, rotulo: 'Painel', icone: 'painel' },
  {
    para: '/admin/pedidos',
    fim: true,
    rotulo: 'Pedidos',
    icone: 'pedidos',
    // O quadro e o histórico são navegação, não botões dentro da tela: quem
    // procura pedido velho vem aqui na lateral.
    sub: [
      { para: '/admin/pedidos/gerenciar', rotulo: 'Gerenciar pedidos' },
      { para: '/admin/pedidos/todos', rotulo: 'Todos os pedidos' },
    ],
  },
  { para: '/admin/cardapio', rotulo: 'Cardápio', icone: 'cardapio' },
  { para: '/admin/delivery', rotulo: 'Delivery', icone: 'delivery' },
  {
    // Uma porta para o que é configuração da loja, com as três áreas à vista:
    // quem procura horário não precisa adivinhar que ele mora aqui dentro.
    para: '/admin/configuracoes',
    fim: true,
    rotulo: 'Configurações',
    icone: 'config',
    sub: [
      { para: '/admin/configuracoes/atendimento', rotulo: 'Atendimento' },
      { para: '/admin/configuracoes/horarios', rotulo: 'Horários' },
      { para: '/admin/configuracoes/loja', rotulo: 'Loja' },
    ],
  },
]

// Ainda não são páginas. Ficam visíveis para o lojista saber que vêm aí,
// mas sem clique — botão morto com cara de pronto é pior que ausência.
const MENU_EM_BREVE = [{ rotulo: 'Relatórios', icone: 'relatorios' }]

/*
 * Tela cheia do quadro: a casca (lateral + topo) sai de cena e sobram as
 * colunas. Fica salvo no navegador porque quem passa o dia no quadro escolhe
 * isso uma vez e não quer escolher de novo a cada F5.
 */
const CHAVE_TELA_CHEIA = 'icardapio:telaCheia'

function lerTelaCheia() {
  try {
    return localStorage.getItem(CHAVE_TELA_CHEIA) === '1'
  } catch {
    return false
  }
}

function guardarTelaCheia(valor) {
  try {
    localStorage.setItem(CHAVE_TELA_CHEIA, valor ? '1' : '0')
  } catch {
    // Navegador sem storage (aba anônima travada): só não lembra no F5.
  }
}

const MENU_PLATAFORMA = [{ para: '/admin', fim: true, rotulo: 'Plataforma', icone: 'painel' }]

// No celular cabem cinco: as ações do dia a dia + os ajustes.
const MENU_MOBILE = [
  { para: '/admin', fim: true, rotulo: 'Painel', icone: 'painel' },
  { para: '/admin/pedidos', rotulo: 'Pedidos', icone: 'pedidos' },
  { para: '/admin/cardapio', rotulo: 'Cardápio', icone: 'cardapio' },
  { para: '/admin/delivery', rotulo: 'Delivery', icone: 'delivery' },
  { para: '/admin/configuracoes', rotulo: 'Config.', icone: 'config' },
]

const ICONES = {
  painel: <path d="M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />,
  pedidos: (
    <>
      <rect x="6" y="4" width="12" height="16" rx="2" />
      <path d="M9 9h6M9 13h6M9 17h3" />
    </>
  ),
  cardapio: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v18H6.5A2.5 2.5 0 0 1 4 18.5z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v18h4.5A2.5 2.5 0 0 0 20 18.5z" />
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
  relatorios: <path d="M4 20V10M10 20V4M16 20v-7M2.5 20h19" />,
  config: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.9M12 18.3v2.9M2.8 12h2.9M18.3 12h2.9M5.4 5.4l2 2M16.6 16.6l2 2M18.6 5.4l-2 2M7.4 16.6l-2 2" />
    </>
  ),
  sino: (
    <>
      <path d="M6 9a6 6 0 0 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </>
  ),
  sair: (
    <>
      <path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8" />
      <path d="M17 8l4 4-4 4M21 12h-9" />
    </>
  ),
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </>
  ),
  som: (
    <>
      <path d="M4 9.5h3L11.5 5v14L7 14.5H4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12" />
    </>
  ),
  mudo: (
    <>
      <path d="M4 9.5h3L11.5 5v14L7 14.5H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  link: (
    <>
      <path d="M10.5 13.5a3.6 3.6 0 0 0 5.1 0l2.4-2.4a3.6 3.6 0 0 0-5.1-5.1l-1.3 1.3" />
      <path d="M13.5 10.5a3.6 3.6 0 0 0-5.1 0L6 12.9a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3" />
    </>
  ),
  copiado: <path d="M4.5 12.5l5 5 10-11" />,
}

function Icone({ nome }) {
  return (
    <svg
      className="casca__icone"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONES[nome]}
    </svg>
  )
}

function itemClasse({ isActive }) {
  return isActive ? 'casca__item casca__item--ativo' : 'casca__item'
}

/*
 * Subitem da lateral. O traço à esquerda é a "régua" do grupo: sem ela o
 * item solto parece irmão dos outros e não filho de Pedidos.
 */
function subitemClasse({ isActive }) {
  return isActive ? 'casca__subitem casca__subitem--ativo' : 'casca__subitem'
}

// Ids de pedidos já vistos, guardados na sessão do navegador. Sem isso, um F5
// (ou sair do painel para o cardápio e voltar) fazia o pedido que chegou nesse
// meio-tempo passar por histórico — e o sino ficava calado.
const CHAVE_CONHECIDOS = 'sistema-delivery:pedidos-conhecidos'

function lerConhecidos() {
  try {
    const salvo = JSON.parse(sessionStorage.getItem(CHAVE_CONHECIDOS) || 'null')

    return Array.isArray(salvo) ? new Set(salvo) : null
  } catch {
    return null
  }
}

// Alerta de pedido novo: 5 toques, um a cada 3,5 s, e 8 s de silêncio antes de
// a rajada recomeçar. A pausa existe para o alerta insistir sem virar sirene.
const VEZES_DO_ALERTA = 5
const INTERVALO_DO_ALERTA_S = 3.5
const PAUSA_ENTRE_RAJADAS_S = 8

export default function CascaPainel() {
  const { usuario, sair } = useAuth()
  const navegar = useNavigate()
  const daLoja = usuario.papel !== 'superadmin'

  const [novos, setNovos] = useState(0)
  // O selo "Sistema online" reflete a última consulta, não é enfeite: se a API
  // cair, ele avisa em vez de mentir que está tudo bem.
  const [online, setOnline] = useState(true)
  // Preferência do sino: fica salva no navegador, não na loja — quem atende de
  // manhã pode querer som e quem atende à noite não.
  const [som, setSom] = useState(() => somLigado())
  // Recado curto do botão de som. Sem ele, o primeiro clique só deixava o
  // ícone cinza — parecia que o som tinha quebrado, não que foi desligado.
  const [avisoSom, setAvisoSom] = useState('')
  const avisoSomTimer = useRef(null)
  // Tela cheia do quadro: esconde a moldura e deixa só o conteúdo.
  const [telaCheia, setTelaCheia] = useState(() => lerTelaCheia())
  // Ids já conhecidos. Serve para o sino não tocar de novo a cada consulta:
  // só toca quando aparece um id que não estava na lista anterior.
  const conhecidos = useRef(undefined)

  if (conhecidos.current === undefined) conhecidos.current = lerConhecidos()
  // O pedido mais recente que chegou e ainda não foi atendido (clicado no
  // pop-up ou aberto na tela de pedidos). Guarda o objeto para o pop-up
  // mostrar número e cliente.
  const [pedidoPendente, setPedidoPendente] = useState(null)
  // Timer do repique: o sino toca em rajadas de 3 enquanto o pedido estiver
  // pendente e o usuário longe da tela de pedidos.
  const somTimer = useRef(null)

  // Link do cardápio público. Vive na faixa acima da barra de cima, então
  // aparece em toda tela do painel — o lojista copia de onde estiver.
  const [linkLoja, setLinkLoja] = useState('')
  const [linkCopiado, setLinkCopiado] = useState(false)

  const localizacao = useLocation()
  /*
   * O aviso vira pop-up fora da tela de pedidos. Dentro dela o pedido já
   * aparece no quadro — mas só no desktop, onde as colunas cabem na tela. No
   * celular a coluna "Novo" fica fora do campo de visão, e o pop-up é o único
   * jeito de o lojista ver o pedido chegar.
   */
  const estaNaTelaDePedidos = localizacao.pathname.startsWith('/admin/pedidos')
  const [ehCelular, setEhCelular] = useState(
    () => window.matchMedia('(max-width: 1024px)').matches,
  )

  useEffect(() => {
    const consulta = window.matchMedia('(max-width: 1024px)')

    function aoMudar(evento) {
      setEhCelular(evento.matches)
    }

    consulta.addEventListener('change', aoMudar)

    return () => consulta.removeEventListener('change', aoMudar)
  }, [])

  /*
   * O navegador só libera áudio depois de um toque na página. Enquanto não
   * liberar, o painel mostra a faixa "Toque para ativar o som" — sem ela o
   * lojista deixava o painel aberto e o sino simplesmente não tocava.
   */
  const [audioPronto, setAudioPronto] = useState(false)

  useEffect(() => {
    if (!daLoja) return undefined

    function conferir() {
      setAudioPronto(somDestravado())
    }

    conferir()

    // O Android suspende o áudio quando o app sai da frente e não avisa:
    // conferir de tempos em tempos é o que traz a faixa de volta. Curto o
    // bastante para ela sumir logo depois do primeiro toque.
    const timer = setInterval(conferir, 1500)

    document.addEventListener('visibilitychange', conferir)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [daLoja])

  /*
   * Tela acesa enquanto o painel está aberto. No celular, bloquear a tela
   * congela a página: o canal para de consultar e o sino não toca. A trava só
   * vale com a aba na frente — o navegador solta sozinho ao esconder.
   */
  useEffect(() => {
    if (!daLoja || !('wakeLock' in navigator)) return undefined

    let trava = null

    async function pedir() {
      if (document.hidden || trava) return

      try {
        trava = await navigator.wakeLock.request('screen')
        trava.addEventListener('release', () => {
          trava = null
        })
      } catch {
        // Bateria fraca ou política do navegador: segue sem a trava.
      }
    }

    pedir()

    function aoTrocarVisibilidade() {
      if (!document.hidden) pedir()
    }

    document.addEventListener('visibilitychange', aoTrocarVisibilidade)

    return () => {
      document.removeEventListener('visibilitychange', aoTrocarVisibilidade)
      trava?.release?.().catch(() => {})
    }
  }, [daLoja])

  /*
   * Endereço do cardápio público. O login só traz `lojaId`, não o slug — por
   * isso a loja é buscada aqui, uma vez por sessão de painel. Se falhar, tenta
   * de novo antes de desistir: a primeira chamada do dia pega o banco frio.
   */
  useEffect(() => {
    if (!daLoja) return undefined

    let ativo = true
    let tentativas = 0
    let timer = null

    function buscar() {
      servicoLojas
        .minha()
        .then((dados) => {
          if (!ativo) return

          if (dados.loja?.slug) {
            setLinkLoja(`${window.location.origin}/${dados.loja.slug}`)
            return
          }

          tentarDeNovo()
        })
        .catch(() => {
          if (ativo) tentarDeNovo()
        })
    }

    function tentarDeNovo() {
      if (tentativas >= 2) return

      tentativas += 1
      timer = setTimeout(buscar, 4000)
    }

    buscar()

    return () => {
      ativo = false
      clearTimeout(timer)
    }
  }, [daLoja])

  function copiarLinkDaLoja() {
    if (!linkLoja) return

    navigator.clipboard
      .writeText(linkLoja)
      .then(() => {
        setLinkCopiado(true)
        setTimeout(() => setLinkCopiado(false), 1600)
      })
      // Navegador sem permissão de área de transferência: não anuncia cópia que
      // não aconteceu — o endereço continua na faixa para copiar à mão.
      .catch(() => {})
  }

  // Esc sai da tela cheia: quem entrou sem querer precisa de saída óbvia.
  useEffect(() => {
    if (!telaCheia) return undefined

    function aoTeclar(evento) {
      if (evento.key !== 'Escape') return

      setTelaCheia(false)
      guardarTelaCheia(false)
    }

    window.addEventListener('keydown', aoTeclar)

    return () => window.removeEventListener('keydown', aoTeclar)
  }, [telaCheia])

  function alterarTelaCheia(valor) {
    setTelaCheia((atual) => {
      const novo = typeof valor === 'boolean' ? valor : !atual

      guardarTelaCheia(novo)

      return novo
    })
  }

  /*
   * Rajada de alerta: 5 toques, um a cada 3,5 s (0 s a 14 s). Terminada a
   * rajada, espera a pausa e repete — o pedido continua sem dono.
   *
   * Toca em qualquer tela do painel, inclusive no quadro de pedidos: é ali que
   * o painel fica aberto o dia inteiro. Sai do ar quando o pedido é atendido
   * (pedidoPendente some) ou quando o som é desligado.
   */
  useEffect(() => {
    if (!pedidoPendente || !som) {
      pararSom()
      return undefined
    }

    function rajada() {
      tocarAlerta({ vezes: VEZES_DO_ALERTA, intervalo: INTERVALO_DO_ALERTA_S })
      somTimer.current = setTimeout(
        rajada,
        (VEZES_DO_ALERTA * INTERVALO_DO_ALERTA_S + PAUSA_ENTRE_RAJADAS_S) * 1000,
      )
    }

    rajada()

    return () => pararSom()
  }, [pedidoPendente, som])

  // O recado do som some sozinho; se a casca sair antes, o timer morre junto.
  useEffect(() => () => clearTimeout(avisoSomTimer.current), [])

  function pararSom() {
    if (somTimer.current) {
      clearTimeout(somTimer.current)
      somTimer.current = null
    }

    // O timer só segura a próxima rajada; as notas desta já estão marcadas no
    // relógio do áudio e continuariam tocando depois do pedido aceito.
    pararAlerta()
  }

  // Navegador só libera áudio depois de um gesto do usuário. O primeiro
  // clique/toque/tecla destrava — daí o sino pode tocar sozinho.
  useEffect(() => {
    if (!daLoja) return undefined

    function destravar() {
      // Só destrava. Quem esconde a faixa é a conferência periódica: atualizar
      // o estado aqui removeria o botão no pointerdown, antes do clique chegar
      // nele — e o toque de confirmação nunca tocava.
      prepararSom()
    }

    // Aba voltou ao primeiro plano: o navegador costuma suspender o áudio de
    // aba parada. Retomar aqui evita o "tocou uma vez e sumiu".
    function aoVoltar() {
      if (document.visibilityState === 'visible') prepararSom()
    }

    window.addEventListener('pointerdown', destravar, { once: true })
    window.addEventListener('keydown', destravar, { once: true })
    document.addEventListener('visibilitychange', aoVoltar)

    return () => {
      window.removeEventListener('pointerdown', destravar)
      window.removeEventListener('keydown', destravar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [daLoja])

  /*
   * Um canal só para a aba inteira: conta os pedidos novos, marca online/offline
   * e dispara o sino. Assim o alerta funciona em qualquer tela do painel, não
   * só no quadro de pedidos.
   */
  useEffect(() => {
    if (!daLoja) return undefined

    const canal = abrirCanalDaLoja()

    function absorver(lista = []) {
      const pedidos = Array.isArray(lista) ? lista : []
      const anteriores = conhecidos.current

      /*
       * Pedido que pede atenção: o que acabou de chegar e o que o auto-aceite
       * já marcou como "aceito" — esse ainda precisa começar o preparo.
       */
      const pendentes = pedidos.filter(
        (pedido) =>
          pedido.status === 'novo' ||
          (pedido.aceitoAutomaticamente === true && pedido.status === 'aceito'),
      )

      setNovos(pendentes.length)

      // O sino toca enquanto o pedido está sem dono. Quando ele sai da fila
      // (aceito, preparando, cancelado), o alerta para sozinho — o lojista não
      // precisa fechar aviso nenhum.
      setPedidoPendente((atual) =>
        atual && !pendentes.some((pedido) => pedido._id === atual._id) ? null : atual,
      )

      // Chegou pedido novo = id que não existia antes. Sem lista anterior
      // (primeira visita da sessão) tudo que já estava aberto é histórico.
      if (anteriores) {
        const chegou = pendentes.find(
          (pedido) => !anteriores.has(pedido._id) && !ehPedidoLocal(pedido._id),
        )

        if (chegou) {
          // O efeito abaixo cuida do sino: basta marcar o pedido pendente.
          setPedidoPendente(chegou)
        }
      }

      const ids = pedidos.map((pedido) => pedido._id)
      conhecidos.current = new Set(ids)

      try {
        sessionStorage.setItem(CHAVE_CONHECIDOS, JSON.stringify(ids.slice(-200)))
      } catch {
        // Sem sessionStorage o sino segue funcionando; só perde a memória
        // entre recargas.
      }
    }

    const paradas = [
      canal.on('connect', () => setOnline(true)),
      canal.on('disconnect', () => setOnline(false)),
      // `podeTocar` some daqui: quem decide se é histórico é a lista de ids
      // conhecidos. Primeira visita (sem lista) não toca; recarga com lista
      // toca para o que chegou enquanto o painel estava fechado.
      canal.on('pedidos:iniciais', ({ pedidos }) => absorver(pedidos)),
      canal.on('pedido:atualizado', ({ pedidos }) => absorver(pedidos)),
    ]

    return () => {
      canal.disconnect()
      pararSom()
      for (const parar of paradas) parar()
    }
  }, [daLoja])

  function atenderPedido() {
    setPedidoPendente(null)
    pararSom()
    navegar('/admin/pedidos')
  }

  function alternarSom() {
    const proximo = !som

    setSom(proximo)
    guardarSom(proximo)

    // O recado aparece nos dois sentidos: desligar precisa ser tão visível
    // quanto ligar, senão o lojista acha que o som quebrou.
    setAvisoSom(proximo ? 'Som ligado' : 'Som desligado')

    if (avisoSomTimer.current) clearTimeout(avisoSomTimer.current)
    avisoSomTimer.current = setTimeout(() => setAvisoSom(''), 2600)

    // Ligar o som sem nenhum retorno deixa a dúvida "funcionou?". Toca na hora.
    if (proximo) {
      prepararSom().then(setAudioPronto)
      tocarSino()
    }

    // Se já tem um pedido pendendo, o efeito do alerta retoma sozinho.
  }

  /*
   * Toque na faixa "ativar som". É o gesto que o navegador exige para liberar
   * o áudio; o sino toca junto como confirmação audível de que funcionou.
   */
  function ativarSom() {
    prepararSom().then((pronto) => {
      setAudioPronto(pronto)

      if (pronto) tocarSino()
    })
  }

  function sairAgora() {
    sair()
    navegar('/admin/login', { replace: true })
  }

  const menu = daLoja ? MENU_LOJA : MENU_PLATAFORMA
  const inicial = (usuario.nome || '?').trim().charAt(0).toUpperCase()

  return (
    <div
      className={`casca ${telaCheia ? 'casca--cheia' : ''} ${
        daLoja && linkLoja ? 'casca--com-faixa' : ''
      }`}
    >
      <aside className="casca__lateral">
        <Link className="casca__marca" to="/admin">
          <span className="casca__marca-icone" aria-hidden="true">
            iC
          </span>
          <span className="casca__marca-texto">
            iCardápio
            <span className="casca__marca-selo">painel</span>
          </span>
        </Link>

        <nav className="casca__menu" aria-label="Menu do painel">
          {menu.map((item) => (
            <Fragment key={item.para}>
              <NavLink
                to={item.para}
                end={item.fim}
                className={(estado) => {
                  // Grupo aberto por causa do filho: o pai não fica laranja
                  // (quem está na tela é o subitem), só clareia.
                  const noGrupo =
                    !estado.isActive &&
                    item.sub?.some((filho) => localizacao.pathname.startsWith(filho.para))

                  return `${itemClasse(estado)}${noGrupo ? ' casca__item--secao' : ''}`
                }}
              >
                <Icone nome={item.icone} />
                <span>{item.rotulo}</span>
              </NavLink>

              {item.sub && (
                <div className="casca__submenu">
                  {item.sub.map((filho) => (
                    <NavLink key={filho.para} to={filho.para} className={subitemClasse}>
                      {filho.rotulo}
                    </NavLink>
                  ))}
                </div>
              )}
            </Fragment>
          ))}

          {daLoja &&
            MENU_EM_BREVE.map((item) => (
              <span
                key={item.rotulo}
                className="casca__item casca__item--breve"
                aria-disabled="true"
                title="Em breve"
              >
                <Icone nome={item.icone} />
                <span>{item.rotulo}</span>
                <span className="casca__selo">em breve</span>
              </span>
            ))}
        </nav>

        <div className="casca__lateral-rodape">
          <div className="casca__usuario">
            <span className="casca__avatar" aria-hidden="true">
              {inicial}
            </span>

            <span className="casca__usuario-texto">
              <strong>{usuario.nome}</strong>
              <span>{daLoja ? 'Administrador' : 'Plataforma'}</span>
            </span>

            <button
              className="casca__sair-icone"
              type="button"
              onClick={sairAgora}
              aria-label="Sair"
              title="Sair"
            >
              <Icone nome="sair" />
            </button>
          </div>
        </div>
      </aside>

      <div className="casca__coluna">
        {/* Faixa do cardápio: acima da barra de cima, fixa, em toda tela. */}
        {daLoja && linkLoja && (
          <div className="casca__faixa">
            <span className="casca__faixa-rotulo">Seu cardápio</span>

            <span className="casca__faixa-url" title={linkLoja}>
              {linkLoja.replace(/^https?:\/\//, '')}
            </span>

            <button
              className="casca__faixa-copiar"
              type="button"
              onClick={copiarLinkDaLoja}
              aria-label={linkCopiado ? 'Link copiado' : 'Copiar o link do cardápio'}
              title="Copiar o link do cardápio"
            >
              <Icone nome={linkCopiado ? 'copiado' : 'link'} />
              <span className="casca__faixa-copiar-texto">
                {linkCopiado ? 'Copiado!' : 'Copiar link'}
              </span>
            </button>
          </div>
        )}

        <header className="casca__topo">
          <Link className="casca__topo-marca" to="/admin">
            <span className="casca__marca-icone" aria-hidden="true">
              iC
            </span>
            <span className="casca__marca-texto">iCardápio</span>
          </Link>

          <label className="casca__busca">
            <Icone nome="busca" />
            <input type="search" placeholder="Buscar pedidos, clientes…" disabled />
            <span className="casca__busca-selo">em breve</span>
          </label>

          <div className="casca__topo-acoes">
            {daLoja && (
              <span className={`casca__online ${online ? '' : 'casca__online--fora'}`}>
                {online ? 'Sistema online' : 'Sem conexão'}
              </span>
            )}

            {daLoja && (
              <button
                className={`casca__som ${som ? '' : 'casca__som--mudo'}`}
                type="button"
                onClick={alternarSom}
                aria-pressed={som}
                aria-label={som ? 'Desligar o som de pedido novo' : 'Ligar o som de pedido novo'}
                title={som ? 'Som ligado: sino toca a cada pedido novo' : 'Som desligado'}
              >
                <Icone nome={som ? 'som' : 'mudo'} />
              </button>
            )}

            <Link className="casca__sino" to="/admin/pedidos" aria-label="Pedidos novos">
              <Icone nome="sino" />
              {novos > 0 && <span className="casca__sino-contagem">{novos}</span>}
            </Link>

            <button className="casca__sair" type="button" onClick={sairAgora}>
              <Icone nome="sair" />
              <span>Sair</span>
            </button>

            <span className="casca__avatar casca__avatar--topo" aria-hidden="true">
              {inicial}
            </span>
          </div>
        </header>

        <div className="casca__conteudo">
          <Outlet context={{ telaCheia, alterarTelaCheia }} />
        </div>
      </div>

      {daLoja && (
        <nav className="casca__inferior" aria-label="Menu rápido">
          {MENU_MOBILE.map((item) => (
            <NavLink key={item.para} to={item.para} end={item.fim} className={itemClasse}>
              <Icone nome={item.icone} />
              <span>{item.rotulo}</span>
            </NavLink>
          ))}
        </nav>
      )}

      {/*
        * Faixa "ativar som": o navegador do celular só libera áudio depois de
        * um toque na página. Sem este aviso o lojista deixava o painel aberto e
        * o sino nunca tocava — e nada na tela dizia por quê.
        */}
      {daLoja && som && !audioPronto && (
        <button className="casca__ativar-som" type="button" onClick={ativarSom}>
          <span className="casca__ativar-som-icone" aria-hidden="true">
            <Icone nome="sino" />
          </span>

          <span className="casca__ativar-som-texto">
            <strong>Toque para ativar o som</strong>
            <span>O navegador só libera o alerta de pedido depois de um toque.</span>
          </span>
        </button>
      )}

      {/* Pop-up de pedido novo: aparece fora da tela de pedidos e também nela
          quando é celular, onde a coluna "Novo" fica fora da tela. */}
      {pedidoPendente && (!estaNaTelaDePedidos || ehCelular) && (
        <div className="casca__popup">
          <div className="casca__popup-card">
            <div className="casca__popup-titulo">
              {pedidoPendente.aceitoAutomaticamente
                ? 'Pedido aceito automaticamente.'
                : 'Novo pedido'}
            </div>
            <div className="casca__popup-dados">
              <strong>#{pedidoPendente.numero}</strong>
              <span>{pedidoPendente.cliente.nome}</span>
              {pedidoPendente.cliente.telefone && (
                <span>· {pedidoPendente.cliente.telefone}</span>
              )}
            </div>
            <div className="casca__popup-acoes">
              <button
                className="casca__popup-fechar"
                type="button"
                onClick={() => {
                  setPedidoPendente(null)
                  pararSom()
                }}
                aria-label="Fechar aviso"
              >
                ✕
              </button>
              <button
                className="casca__popup-ver"
                type="button"
                onClick={atenderPedido}
              >
                Ver pedidos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recado do botão de som: confirma na tela que ele ligou ou desligou. */}
      {avisoSom && (
        <div className={`casca__aviso-som ${som ? '' : 'casca__aviso-som--mudo'}`} role="status">
          {avisoSom}
        </div>
      )}

      {/* Saída da tela cheia. Fica flutuando porque, sem a lateral, é o único
          caminho de volta em telas que não são o quadro. */}
      {telaCheia && (
        <button
          className="casca__sair-cheia"
          type="button"
          onClick={() => alterarTelaCheia(false)}
          title="Sair da tela cheia (Esc)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M9 4H4v5M15 20h5v-5M20 9V4h-5M4 15v5h5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Sair da tela cheia
        </button>
      )}
    </div>
  )
}
