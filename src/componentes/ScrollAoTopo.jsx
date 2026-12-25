import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

/*
 * Trocar de tela começa do topo.
 *
 * Sem isto o React Router mantém o scroll da tela anterior: quem estava
 * rolando o cardápio lá embaixo e abria o checkout ou o acompanhamento caía
 * no meio do formulário. O efeito roda antes da pintura, só quando o caminho
 * muda — query string (?pedido=, ?carrinho=) e âncora não puxam a página de
 * volta. `scrollRestoration = 'manual'` impede o navegador de restaurar a
 * posição antiga por cima no botão de voltar.
 */
export default function ScrollAoTopo() {
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return null
}
