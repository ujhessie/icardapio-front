/*
 * Sino do painel.
 *
 * O som é gerado no próprio navegador (Web Audio), sem arquivo: não pesa no
 * bundle, não depende de licença e toca na hora.
 *
 * Navegador só libera áudio depois de um gesto do usuário, então chamamos
 * prepararSom() no primeiro clique/tecla — daí em diante o alerta funciona.
 */

const CHAVE = 'sistema-delivery:som'

let contexto = null

// Osciladores já agendados, com o grupo de origem. Guardar a lista é o que
// permite calar a rajada inteira quando o pedido é atendido: sem isso, as
// notas marcadas para os próximos 15 s tocariam sozinhas depois do "aceitar".
// O grupo separa o alerta do toque de confirmação do botão de som — calar o
// alerta não pode cortar o "tocou, então funcionou".
const agendados = new Set()

export function somLigado() {
  return localStorage.getItem(CHAVE) !== 'mudo'
}

export function guardarSom(ligado) {
  localStorage.setItem(CHAVE, ligado ? 'ligado' : 'mudo')
}

function obterContexto() {
  const Contexto = window.AudioContext || window.webkitAudioContext

  if (!Contexto) return null

  if (!contexto) contexto = new Contexto()

  return contexto
}

/*
 * Buffer mudo de uma amostra. Parece inútil, mas é o que realmente abre a
 * sessão de áudio em alguns Androids: sem ele o contexto fica "running" e
 * nenhum som sai. Custa nada e é tocado só no gesto do usuário.
 */
function abrirSessaoDeAudio(ctx) {
  try {
    const fonte = ctx.createBufferSource()
    fonte.buffer = ctx.createBuffer(1, 1, 22050)
    fonte.connect(ctx.destination)
    fonte.start(0)
  } catch {
    // Navegador sem buffer: o resto do caminho continua valendo.
  }
}

/** O navegador já liberou o áudio? (contexto criado e tocando) */
export function somDestravado() {
  return Boolean(contexto && contexto.state === 'running')
}

/**
 * Destrava o áudio. Devolve uma promessa com "ficou pronto?".
 *
 * Tem que ser chamada dentro de um gesto do usuário — é regra do navegador.
 * Fora de um gesto (o sino tocando sozinho) o celular recusa a retomada, e aí
 * quem resolve é a faixa "Toque para ativar o som" do painel.
 */
export function prepararSom() {
  let ctx

  try {
    ctx = obterContexto()
  } catch {
    return Promise.resolve(false)
  }

  if (!ctx) return Promise.resolve(false)

  abrirSessaoDeAudio(ctx)

  if (ctx.state === 'running') return Promise.resolve(true)

  return ctx.resume().then(
    () => ctx.state === 'running',
    () => false,
  )
}

/*
 * Retomada sem gesto, na hora do alerta. Pode falhar no celular; falhar aqui
 * não quebra nada, só deixa o som para a próxima tentativa.
 */
function garantirContexto() {
  const ctx = obterContexto()

  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})

  return ctx
}

/* Vibração junto do sino: reforço para quem está com o volume baixo. */
function vibrar(padrao) {
  try {
    // Sem gesto do usuário o Chrome bloqueia a vibração e ainda escreve erro no
    // console. Esperar o primeiro toque evita esse barulho.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
    if (navigator.vibrate) navigator.vibrate(padrao)
  } catch {
    // Sem vibração (desktop, iPhone): o sino já avisa.
  }
}

/*
 * Saída do sino: um compressor segura os picos e o ganho final entrega o
 * alarme no maior volume seguro. O pico renderizado fica em ~0,94 (-0,5 dBFS),
 * contra ~0,47 do sino antigo; acima de 1,0 o alto-falante distorce.
 */
const SAIDA = {
  threshold: -16,
  knee: 20,
  ratio: 3,
  attack: 0.006,
  release: 0.3,
  ganho: 1.2038, // calibrado no OfflineAudioContext: pico renderizado em 0,94
}

let saida = null

function obterSaida(ctx) {
  if (saida && saida.ctx === ctx) return saida.no

  const compressor = ctx.createDynamicsCompressor()

  compressor.threshold.value = SAIDA.threshold
  compressor.knee.value = SAIDA.knee
  compressor.ratio.value = SAIDA.ratio
  compressor.attack.value = SAIDA.attack
  compressor.release.value = SAIDA.release

  const ganho = ctx.createGain()

  ganho.gain.value = SAIDA.ganho

  compressor.connect(ganho).connect(ctx.destination)

  saida = { ctx, no: compressor }

  return compressor
}

// Parciais de um sino de cristal: a fundamental domina, e os harmônicos de 2 e
// 3 kHz ficam bem mais fracos e morrem antes dela. Antes eram 0,32 e 0,13
// sustentados por toda a nota — era isso que dava o brilho metálico e cansava
// o ouvido sem precisar de mais volume.
const PARCIAIS = [
  { multiplicador: 1, volume: 1, decaimento: 1 },
  { multiplicador: 2.01, volume: 0.12, decaimento: 0.45 },
  { multiplicador: 3.03, volume: 0.03, decaimento: 0.28 },
]

function tocarNota(ctx, destino, frequencia, quando, duracao, volume, ataque, grupo) {
  for (const parcial of PARCIAIS) {
    const duracaoParcial = duracao * parcial.decaimento
    const oscilador = ctx.createOscillator()
    const ganho = ctx.createGain()

    oscilador.type = 'sine'
    oscilador.frequency.value = frequencia * parcial.multiplicador

    // Ataque macio + queda exponencial: é isso que soa como sino, e não como
    // tom contínuo. O harmônico, mais curto que a fundamental, dá o brilho
    // sem a estridência de antes.
    ganho.gain.setValueAtTime(0.0001, quando)
    ganho.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, volume * parcial.volume),
      quando + ataque,
    )
    ganho.gain.exponentialRampToValueAtTime(0.0001, quando + duracaoParcial)

    oscilador.connect(ganho).connect(destino)
    oscilador.start(quando)
    oscilador.stop(quando + duracaoParcial + 0.05)

    const registro = { oscilador, grupo }

    agendados.add(registro)
    oscilador.onended = () => agendados.delete(registro)
  }
}

// Volume e ataque de cada nota do sino. O volume foi calibrado junto com o
// ganho da SAIDA para o pico do alarme ficar em ~0,94.
const VOLUME_DO_SINO = 0.62
const ATAQUE_DO_SINO = 0.012

/**
 * Agenda uma badalada de duas notas ("dim-dom") no instante dado. São as
 * mesmas notas de antes (B5 → E5), então o alarme continua agudo; o que muda
 * é a duração maior, o intervalo mais folgado entre elas e o timbre sem o
 * brilho metálico de antes.
 */
function agendarSino(ctx, quando, grupo) {
  const destino = obterSaida(ctx)

  tocarNota(ctx, destino, 987.77, quando, 0.95, VOLUME_DO_SINO, ATAQUE_DO_SINO, grupo) // B5
  tocarNota(ctx, destino, 659.25, quando + 0.2, 1.45, VOLUME_DO_SINO, ATAQUE_DO_SINO, grupo) // E5
}

/** Ding-dong único, na hora. Usado no teste do botão de som. */
export function tocarSino() {
  if (!somLigado()) return

  let ctx

  try {
    ctx = garantirContexto()
  } catch {
    return
  }

  if (!ctx) return

  agendarSino(ctx, ctx.currentTime + 0.02, 'teste')
  vibrar(120)
}

/**
 * Alerta de pedido novo: o sino toca `vezes` vezes, com `intervalo` segundos
 * entre uma e outra (padrão: 3 toques a cada 3,0 s).
 *
 * O agendamento é feito no relógio do próprio áudio, e não em setInterval.
 * Isso importa: aba em segundo plano tem timers estrangulados pelo navegador
 * (chega a 1 min de atraso) e o alerta saía fora de hora — ou não saía. No
 * relógio do áudio os toques já ficam marcados e disparam no tempo certo.
 */
export function tocarAlerta({ vezes = 3, intervalo = 3.0 } = {}) {
  if (!somLigado()) return

  let ctx

  try {
    ctx = garantirContexto()
  } catch {
    return
  }

  if (!ctx) return

  // Um respiro depois do resume(): o contexto recém-retomado ainda está
  // acertando o relógio.
  const base = ctx.currentTime + 0.05

  for (let i = 0; i < vezes; i += 1) {
    agendarSino(ctx, base + i * intervalo, 'alerta')
  }

  // A vibração é uma só no começo da rajada: não dá para agendar no relógio do
  // áudio, e um celular vibrando a cada toque incomoda mais do que avisa.
  vibrar([280, 140, 280])
}

/**
 * Cala na hora a rajada de alerta que já estava agendada.
 *
 * O agendamento no relógio do áudio tem um efeito colateral: parar o timer
 * não cala as notas que já estavam marcadas. Sem isto, o lojista aceitava o
 * pedido e o sino continuava tocando depois.
 *
 * Só o grupo do alerta para: o toque de confirmação do botão de som continua
 * até o fim.
 */
export function pararAlerta() {
  for (const registro of [...agendados]) {
    if (registro.grupo !== 'alerta') continue

    try {
      registro.oscilador.stop()
    } catch {
      // Já parado: nada a fazer.
    }

    agendados.delete(registro)
  }

  // A vibração também para: sem isto o celular continuava tremendo depois de o
  // pedido ser aceito.
  vibrar(0)
}
