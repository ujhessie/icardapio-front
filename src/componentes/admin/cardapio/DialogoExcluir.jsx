import { useEffect, useRef, useState } from 'react'
import { IconeLixeira } from './icones.jsx'

/*
 * Confirmação de exclusão — sem `window.confirm`.
 *
 * O Figma não desenha esta caixa; ela usa as primitivas do painel v2 (cartão
 * branco, raio 22, título 20/27, texto 13/19 e ações à direita). O botão de
 * confirmar é o único vermelho cheio do cardápio, para o toque ser consciente.
 *
 * Quando a categoria ainda tem itens (`bloqueio`), a caixa só explica o que
 * fazer: o botão de excluir nem aparece.
 */
export default function DialogoExcluir({
  tipo,
  nome,
  bloqueio = '',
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
    if (processando || bloqueio) return

    setProcessando(true)
    setErro('')

    try {
      await aoConfirmar()
    } catch (falha) {
      setErro(falha.message || 'Não foi possível excluir. Tente de novo.')
      setProcessando(false)
    }
  }

  const ehCategoria = tipo === 'categoria'

  return (
    <dialog
      className="cardapio-dialogo painel-modal"
      ref={caixa}
      aria-labelledby="cardapio-dialogo-titulo"
      aria-describedby="cardapio-dialogo-texto"
      onClose={aoFechar}
      onCancel={(evento) => {
        if (processando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) fechar()
      }}
    >
      <div className="cardapio-dialogo__caixa">
        <span className="cardapio-dialogo__icone" aria-hidden="true">
          <IconeLixeira tamanho={20} />
        </span>

        <h2 className="cardapio-dialogo__titulo" id="cardapio-dialogo-titulo">
          {bloqueio
            ? 'Categoria com itens'
            : ehCategoria
              ? 'Excluir categoria?'
              : 'Excluir produto?'}
        </h2>

        <p className="cardapio-dialogo__texto" id="cardapio-dialogo-texto">
          {bloqueio || (
            <>
              {ehCategoria ? 'A categoria ' : 'O produto '}
              <strong>“{nome}”</strong>
              {ehCategoria
                ? ' será removida do cardápio e deixa de aparecer para os clientes. Essa ação não pode ser desfeita.'
                : ' será removido do cardápio e deixa de aparecer para os clientes. Essa ação não pode ser desfeita.'}
            </>
          )}
        </p>

        {ehCategoria && bloqueio && (
          <p className="cardapio-dialogo__texto">
            Abra os itens de <strong>“{nome}”</strong> e mude a categoria de cada um (ou exclua os
            itens) antes de remover o grupo.
          </p>
        )}

        {erro && (
          <p className="cardapio-dialogo__erro" role="alert">
            {erro}
          </p>
        )}

        <div className="cardapio-dialogo__acoes">
          {bloqueio ? (
            <button className="painel-botao painel-botao--claro" type="button" onClick={fechar}>
              Entendi
            </button>
          ) : (
            <>
              <button
                className="painel-botao painel-botao--claro"
                type="button"
                onClick={fechar}
                disabled={processando}
              >
                Cancelar
              </button>
              <button
                className="painel-botao cardapio-dialogo__confirmar"
                type="button"
                onClick={confirmar}
                disabled={processando}
              >
                {processando
                  ? 'Excluindo…'
                  : ehCategoria
                    ? 'Excluir categoria'
                    : 'Excluir produto'}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
