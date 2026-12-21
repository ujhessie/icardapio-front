/*
 * Interruptor do cardápio (42×24, do Figma).
 *
 * É a mesma chave no cabeçalho da categoria, no card do produto e nos modais
 * de produto e categoria. O `role="switch"` faz o leitor de tela anunciar
 * "ligado/desligado" em vez de só "botão".
 */
export default function Interruptor({
  ligado,
  onAlternar,
  rotulo,
  desabilitado = false,
  className = '',
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      title={rotulo}
      disabled={desabilitado}
      className={`cardapio-toggle ${ligado ? 'cardapio-toggle--ligado' : ''} ${className}`.trim()}
      onClick={(evento) => {
        // O interruptor pode morar dentro de algo clicável/arrastável:
        // o clique não deve borbulhar para o pai.
        evento.stopPropagation()
        onAlternar()
      }}
    >
      <span className="cardapio-toggle__botao" aria-hidden="true" />
    </button>
  )
}
