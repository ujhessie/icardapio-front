import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IconeMaisAcoes } from './icones.jsx'

/*
 * Menu "…" de um item ou categoria.
 *
 * O Figma não desenha este menu; ele segue as primitivas do painel v2: cartão
 * branco com borda fina, sombra, itens de 13px e o Excluir em vermelho.
 *
 * - Abre para cima quando não cabe embaixo do gatilho.
 * - Fecha com clique fora, Esc ou ao escolher uma ação.
 * - Setas, Home e End andam entre os itens habilitados.
 */
export default function MenuAcoes({ rotulo, itens, desabilitado = false, className = '' }) {
  const [aberto, setAberto] = useState(false)
  const [paraCima, setParaCima] = useState(false)
  const raiz = useRef(null)
  const lista = useRef(null)
  const gatilho = useRef(null)

  useEffect(() => {
    if (!aberto) return undefined

    function aoClicarFora(evento) {
      if (raiz.current && !raiz.current.contains(evento.target)) setAberto(false)
    }

    function aoTeclarFora(evento) {
      if (evento.key !== 'Escape') return
      evento.stopPropagation()
      setAberto(false)
      gatilho.current?.focus()
    }

    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclarFora)

    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclarFora)
    }
  }, [aberto])

  // Mede depois de montar: se não couber abaixo, abre para cima. Também leva
  // o foco para o primeiro item habilitado.
  useLayoutEffect(() => {
    if (!aberto || !lista.current || !gatilho.current) return

    const caixa = lista.current.getBoundingClientRect()
    const botao = gatilho.current.getBoundingClientRect()
    const naoCabeEmbaixo = botao.bottom + caixa.height + 12 > window.innerHeight
    const cabeEmCima = botao.top - caixa.height - 12 > 0

    setParaCima(naoCabeEmbaixo && cabeEmCima)

    const primeiro = lista.current.querySelector('button:not(:disabled)')
    primeiro?.focus()
  }, [aberto])

  function aoTeclarNaLista(evento) {
    const botoes = Array.from(lista.current?.querySelectorAll('button:not(:disabled)') || [])
    if (botoes.length === 0) return

    const atual = botoes.indexOf(document.activeElement)
    let proximo = -1

    if (evento.key === 'ArrowDown') proximo = (atual + 1) % botoes.length
    else if (evento.key === 'ArrowUp') proximo = (atual - 1 + botoes.length) % botoes.length
    else if (evento.key === 'Home') proximo = 0
    else if (evento.key === 'End') proximo = botoes.length - 1
    else if (evento.key === 'Tab') {
      setAberto(false)
      return
    }

    if (proximo >= 0) {
      evento.preventDefault()
      botoes[proximo].focus()
    }
  }

  return (
    <div
      className={`cardapio-menu ${aberto ? 'cardapio-menu--aberto' : ''} ${
        paraCima ? 'cardapio-menu--cima' : ''
      } ${className}`.trim()}
      ref={raiz}
    >
      <button
        className="cardapio-menu__gatilho"
        type="button"
        ref={gatilho}
        disabled={desabilitado}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label={rotulo}
        title={rotulo}
        onClick={(evento) => {
          evento.stopPropagation()
          setParaCima(false)
          setAberto((valor) => !valor)
        }}
      >
        <IconeMaisAcoes tamanho={18} />
      </button>

      {aberto && (
        <div
          className="cardapio-menu__lista"
          role="menu"
          aria-label={rotulo}
          ref={lista}
          onKeyDown={aoTeclarNaLista}
        >
          {itens.map((item, indice) =>
            item.divisor ? (
              // eslint-disable-next-line react/no-array-index-key
              <hr key={`divisor-${indice}`} className="cardapio-menu__divisor" />
            ) : (
              <button
                key={item.rotulo}
                className={`cardapio-menu__item ${
                  item.perigo ? 'cardapio-menu__item--perigo' : ''
                }`}
                type="button"
                role="menuitem"
                disabled={item.desabilitado}
                onClick={() => {
                  setAberto(false)
                  item.aoClicar()
                }}
              >
                <span className="cardapio-menu__icone" aria-hidden="true">
                  {item.icone}
                </span>
                <span>{item.rotulo}</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
