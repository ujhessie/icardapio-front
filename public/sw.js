/*
 * Service Worker do iCardápio.
 *
 * Existe por um motivo só: mostrar a notificação de pedido novo quando o
 * painel não está aberto. É o navegador que exige um service worker registrado
 * para entregar notificação em segundo plano — sem ele, a página fechada não
 * recebe nada.
 *
 * Sem cache de propósito: o painel vive do servidor, e cache aqui só criaria o
 * clássico "atualizei e continua a versão velha".
 */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(self.clients.claim())
})

self.addEventListener('push', (evento) => {
  let dados = {}

  try {
    dados = evento.data ? evento.data.json() : {}
  } catch {
    dados = { corpo: evento.data ? evento.data.text() : '' }
  }

  evento.waitUntil(
    self.registration.showNotification(dados.titulo || 'Novo pedido', {
      body: dados.corpo || 'Chegou um pedido novo.',
      icon: '/icone-192.png',
      badge: '/selo-96.png',
      // A mesma tag substitui a notificação anterior em vez de empilhar uma
      // por pedido — o lojista não precisa fechar cinco avisos.
      tag: 'pedido-novo',
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 120, 300],
      data: { url: dados.url || '/admin/pedidos' },
    }),
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()

  const url = evento.notification.data?.url || '/admin/pedidos'

  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })

      // Painel já aberto: foca a aba em vez de abrir outra.
      for (const janela of janelas) {
        if (!janela.url.includes('/admin')) continue

        await janela.focus()

        if ('navigate' in janela) {
          await janela.navigate(url).catch(() => {})
        }

        return
      }

      await self.clients.openWindow(url)
    })(),
  )
})
