import { requisitar } from './api.js'

/*
 * Notificação de pedido novo no aparelho.
 *
 * O sino do painel só alcança a aba aberta: celular bloqueado, app em segundo
 * plano ou navegador fechado ficam sem aviso. Push resolve isso — o serviço de
 * notificação do navegador entrega a mensagem mesmo com o site fechado.
 *
 * Quem envia é a API (lib/push.js dela); aqui só registramos o aparelho e
 * guardamos a inscrição lá.
 */

const CAMINHO_SW = '/sw.js'

let registroEmCurso = null

export function alertasSuportados() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function permissaoDeNotificacao() {
  if (!('Notification' in window)) return 'indisponivel'

  return Notification.permission
}

/** Registra o service worker uma vez e reaproveita a mesma promessa. */
function obterRegistro() {
  if (!registroEmCurso) {
    registroEmCurso = navigator.serviceWorker
      .register(CAMINHO_SW)
      .then(() => navigator.serviceWorker.ready)
      .catch((erro) => {
        // Sem registro o push não existe; deixar a promessa travada impediria
        // uma segunda tentativa depois de um erro de rede.
        registroEmCurso = null
        throw erro
      })
  }

  return registroEmCurso
}

/* A chave VAPID vem em base64url; o navegador quer bytes. */
function emBytes(chave) {
  const base64 = chave.replace(/-/g, '+').replace(/_/g, '/')
  const preenchida = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const bruta = atob(preenchida)

  return Uint8Array.from(bruta, (letra) => letra.charCodeAt(0))
}

function nomeDoAparelho() {
  const navegador = navigator.userAgentData?.brands?.find((m) => m.brand !== 'Not.A/Brand')

  return (navegador?.brand || navigator.userAgent.slice(0, 60)).slice(0, 120)
}

/** Estado atual, para a tela mostrar o que está ligado e o que falta. */
export async function estadoDosAlertas() {
  if (!alertasSuportados()) {
    return { suportado: false, permissao: 'indisponivel', inscrito: false }
  }

  const permissao = Notification.permission
  let inscrito = false

  try {
    const registro = await obterRegistro()
    inscrito = Boolean(await registro.pushManager.getSubscription())
  } catch {
    // Sem service worker (http sem localhost, por exemplo): segue sem inscrição.
  }

  return { suportado: true, permissao, inscrito }
}

/*
 * Ativa: pede a permissão, registra o aparelho na API e devolve o que
 * aconteceu. Precisa ser chamada dentro de um clique — o navegador exige.
 */
export async function ativarNotificacoes() {
  if (!alertasSuportados()) return { ok: false, motivo: 'sem-suporte' }

  let permissao = Notification.permission

  if (permissao === 'default') {
    permissao = await Notification.requestPermission()
  }

  if (permissao !== 'granted') {
    return { ok: false, motivo: permissao === 'denied' ? 'bloqueado' : 'recusado' }
  }

  const { chave } = await requisitar('/push/chave')
  const registro = await obterRegistro()

  let inscricao = await registro.pushManager.getSubscription()

  if (!inscricao) {
    try {
      inscricao = await registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: emBytes(chave),
      })
    } catch (erro) {
      // Aba anônima não tem serviço de push; alguns Androids também recusam
      // com o modo de economia de bateria. A mensagem crua não ajuda ninguém.
      throw new Error(
        'O navegador não liberou o serviço de notificação. Se estiver em aba anônima, saia dela e tente de novo.',
      )
    }
  }

  // Reenviar sempre: se o banco perdeu a inscrição, isto conserta sem que o
  // lojista precise desativar e ativar de novo.
  const dados = inscricao.toJSON()

  await requisitar('/push/inscricao', {
    method: 'POST',
    corpo: {
      endpoint: dados.endpoint,
      chaves: dados.keys,
      navegador: nomeDoAparelho(),
    },
  })

  return { ok: true, inscrito: true }
}

/** Notificação de teste: prova, na hora, que o caminho até o aparelho funciona. */
export async function testarNotificacao() {
  return requisitar('/push/teste', { method: 'POST' })
}

export async function desativarNotificacoes() {
  if (!alertasSuportados()) return

  const registro = await obterRegistro()
  const inscricao = await registro.pushManager.getSubscription()

  if (!inscricao) return

  await requisitar('/push/inscricao', {
    method: 'DELETE',
    corpo: { endpoint: inscricao.endpoint },
  }).catch(() => {})

  await inscricao.unsubscribe().catch(() => {})
}
