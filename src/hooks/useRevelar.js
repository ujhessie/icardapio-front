import { useEffect, useRef, useState } from 'react'

/*
 * "Já apareceu?": revela o bloco na primeira vez que ele entra na tela.
 *
 * Devolve o ref que vai no elemento e um booleano. O observador só é ligado
 * depois que o React monta o bloco e é desligado no primeiro cruzamento —
 * rolar de volta não esconde nada de novo. A margem negativa no rodapé faz a
 * animação começar um pouco antes de o bloco encostar de vez na borda de
 * baixo. Sem IntersectionObserver, o conteúdo aparece direto.
 */
export default function useRevelar() {
  const ref = useRef(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const alvo = ref.current

    if (!alvo) return undefined

    if (typeof IntersectionObserver === 'undefined') {
      setVisivel(true)
      return undefined
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((entrada) => entrada.isIntersecting)) return

        setVisivel(true)
        observador.disconnect()
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    )

    observador.observe(alvo)

    return () => observador.disconnect()
  }, [])

  return [ref, visivel]
}
