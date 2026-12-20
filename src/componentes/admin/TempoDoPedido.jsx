import useAgora from '../../hooks/useAgora.js'
import { formatarContagem, formatarIdade, tempoNaTela } from '../../utils/tempos.js'
import './TempoDoPedido.css'

/*
 * Tempo total do pedido: há quanto tempo ele está em andamento.
 *
 * O relógio mora aqui dentro, de propósito: cada cartão atualiza só o próprio
 * chip a cada 30s, em vez de obrigar a tela inteira a redesenhar.
 */
export default function TempoDoPedido({ pedido }) {
  const agora = useAgora(true, 30000)
  const total = tempoNaTela(pedido, agora)

  if (total === null) return null

  return (
    <span className="tempo" title={`Pedido em andamento há ${formatarContagem(total)}`}>
      {formatarIdade(total)}
    </span>
  )
}
