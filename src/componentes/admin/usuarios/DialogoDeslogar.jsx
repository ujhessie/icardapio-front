import { useEffect, useRef, useState } from 'react'

/*
 * Confirmação de "Deslogar" (um usuário ou todos) — sem `window.confirm`.
 * Enquanto o pedido roda, a caixa não fecha; erro do servidor aparece aqui.
 */

export default function DialogoDeslogar({
  titulo,
  texto,
  rotuloConfirmar = 'Deslogar',
  aoFechar,
  aoConfirmar,
}) {
  const caixa = useRef(null)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const elemento = caixa.current
    if (elemento && !elemento.open) elemento.showModal()
  }, [])

  function fechar() {
    if (processando) return
    aoFechar()
  }

  async function confirmar() {
    if (processando) return

    setProcessando(true)
    setErro('')

    try {
      await aoConfirmar()
    } catch (falha) {
      setErro(falha.message || 'Não foi possível deslogar. Tente de novo.')
      setProcessando(false)
    }
  }

  return (
    <dialog
      className="painel-modal painel-usuario-modal"
      ref={caixa}
      aria-labelledby="painel-deslogar-titulo"
      aria-describedby="painel-deslogar-texto"
      onClose={aoFechar}
      onCancel={(evento) => {
        if (processando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) fechar()
      }}
    >
      <div className="painel-usuario-confirmar__caixa">
        <span className="painel-usuario-confirmar__icone" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8" />
            <path d="M17 8l4 4-4 4M21 12h-9" />
          </svg>
        </span>

        <h2 className="painel-usuario-confirmar__titulo" id="painel-deslogar-titulo">
          {titulo}
        </h2>

        <p className="painel-usuario-confirmar__texto" id="painel-deslogar-texto">
          {texto}
        </p>

        {erro && (
          <p className="painel-usuario-confirmar__erro" role="alert">
            {erro}
          </p>
        )}

        <div className="painel-usuario-confirmar__acoes">
          <button
            className="painel-botao painel-botao--claro"
            type="button"
            onClick={fechar}
            disabled={processando}
          >
            Cancelar
          </button>
          <button
            className="painel-botao painel-usuario-confirmar__confirmar"
            type="button"
            onClick={confirmar}
            disabled={processando}
          >
            {processando ? 'Deslogando…' : rotuloConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  )
}
