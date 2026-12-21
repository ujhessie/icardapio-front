import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import TempoDoPedido from '../../componentes/admin/TempoDoPedido.jsx'
import { lerToken } from '../../servicos/api.js'
import { bairros as servicoBairros } from '../../servicos/bairros.js'
import { cardapio as servicoCardapio } from '../../servicos/cardapio.js'
import { lojas as servicoLojas } from '../../servicos/lojas.js'
import { pedidos as servicoPedidos } from '../../servicos/pedidos.js'
import { abrirCanalDaLoja, marcarPedidoLocal } from '../../servicos/tempoReal.js'
import { formatarDinheiro, paraCentavos, precoEfetivo } from '../../utils/dinheiro.js'
import './Painel.css'
import './Pedidos.css'

/*
 * Quadro de pedidos.
 *
 * A fila anda da esquerda para a direita e o status só avança — quem garante
 * isso é a API. No desktop o lojista pode arrastar a ficha até a etapa
 * seguinte; no celular a mesma coisa é feita pelo botão do cartão.
 *
 * Cancelado não ocupa espaço no quadro: fica fechado no fim da tela, para
 * consulta, e no histórico (Arquivados) quando é arquivado.
 */

/*
 * Cores das etapas.
 *
 * Servem para o lojista achar a coluna de longe, sem ler: cada etapa tem a sua.
 * A ordem vai do quente (esperando) ao frio (terminado) de propósito — é a
 * leitura natural de quem chega no quadro e quer saber onde está o trabalho.
 */
const COLUNAS = [
  { status: 'novo', titulo: 'Novo', curto: 'Novo', acao: 'Aceitar', cor: 'var(--fluxo-novo)' },
  { status: 'aceito', titulo: 'Aceito', curto: 'Aceito', acao: 'Preparar', cor: 'var(--fluxo-aceito)' },
  {
    status: 'preparando',
    titulo: 'Preparando',
    curto: 'Preparo',
    acao: 'Pronto',
    cor: 'var(--fluxo-preparando)',
  },
  { status: 'pronto', titulo: 'Pronto', curto: 'Pronto', acao: 'Despachar', cor: 'var(--fluxo-pronto)' },
  {
    status: 'saiu_entrega',
    titulo: 'Saiu para entrega',
    curto: 'Saída',
    acao: 'Concluir',
    cor: 'var(--fluxo-saida)',
  },
  { status: 'entregue', titulo: 'Entregue', curto: 'Entregue', acao: null, cor: 'var(--fluxo-entregue)' },
]

// Ordem do atendimento: define até onde cada pedido pode ser arrastado.
const ORDEM = COLUNAS.map((coluna) => coluna.status)

// Fluxo de fábrica. A loja escolhe quais etapas aparecem em Configurações.
const FLUXO_PADRAO = { etapas: [...ORDEM], autoAceite: false }

/*
 * Colunas que o quadro vai mostrar.
 *
 * `alvo` é para onde o botão da coluna leva e `acao` é o texto dele. A última
 * coluna visível finaliza o pedido: se a loja escondeu "Entregue", "Pronto"
 * vira o fim da linha — sem isso o pedido ficaria preso no quadro para sempre.
 */
function colunasDa(etapas) {
  const visiveis = COLUNAS.filter((coluna) => etapas.includes(coluna.status))
  const lista = visiveis.length ? visiveis : COLUNAS

  return lista.map((coluna, indice) => {
    const proxima = lista[indice + 1]
    const ultima = !proxima
    const alvo = ultima ? (coluna.status === 'entregue' ? null : 'entregue') : proxima.status

    // Etapa escondida no meio do caminho: o texto diz para onde o pedido vai.
    const pulaEtapa =
      !ultima && ORDEM.indexOf(proxima.status) !== ORDEM.indexOf(coluna.status) + 1

    let acao = coluna.acao

    if (ultima) acao = alvo ? 'Concluir' : null
    else if (pulaEtapa) acao = `Mover para ${proxima.titulo}`

    return { ...coluna, acao, alvo }
  })
}

/*
 * Em que coluna um pedido aparece: a do próprio status. Se essa etapa estiver
 * escondida, ele cai na próxima etapa visível — pedido nenhum pode sumir.
 */
function colunaDoPedido(pedido, colunas) {
  const posicao = ORDEM.indexOf(pedido.status)

  return (
    colunas.find((coluna) => ORDEM.indexOf(coluna.status) >= posicao) ||
    colunas[colunas.length - 1]
  )
}

const PAGAMENTO = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao: 'Cartão',
}

// Busca sem frescura: "jose" acha "José", "#58" acha o 58.
function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/*
 * O que a busca procura: nome do cliente, número do pedido e código (_id).
 * O telefone entrou de brinde — é o que o lojista tem na mão quando o cliente
 * liga perguntando do pedido.
 */
function combinaBusca(pedido, termo) {
  const alvo = normalizar(termo)

  if (!alvo) return true

  const limpo = alvo.replace(/^#/, '')
  const numero = String(pedido.numero ?? '')
  const id = String(pedido._id ?? '').toLowerCase()
  const nome = normalizar(pedido.cliente?.nome)
  const telefone = String(pedido.cliente?.telefone ?? '').replace(/\D/g, '')
  const digitos = limpo.replace(/\D/g, '')

  if (nome.includes(alvo)) return true
  if (numero && numero.startsWith(limpo)) return true
  // Código só a partir de 4 dígitos: senão "1" chamaria meio banco.
  if (limpo.length >= 4 && id.endsWith(limpo)) return true
  if (digitos.length >= 4 && telefone.includes(digitos)) return true

  return false
}

// Mesa ainda é rara: o filtro só aparece quando existe pedido de mesa na tela.
// Delivery e Balcão ficam sempre — são os dois tipos que a loja usa todo dia.
const FILTROS_TIPO = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'delivery', rotulo: 'Delivery' },
  { valor: 'balcao', rotulo: 'Retirada' },
  { valor: 'mesa', rotulo: 'Mesa' },
]

// ---------- Histórico ----------

// Pedidos por página. A API aceita até 100; 30 é o que cabe numa tela sem
// transformar "carregar mais" em botão de rolagem infinita.
const LIMITE_HISTORICO = 30

const PERIODOS_HISTORICO = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7', rotulo: '7 dias' },
  { valor: '30', rotulo: '30 dias' },
  { valor: 'tudo', rotulo: 'Tudo' },
]

const SITUACOES_HISTORICO = [
  { valor: '', rotulo: 'Tudo' },
  { valor: 'em_andamento', rotulo: 'Em andamento' },
  { valor: 'entregue', rotulo: 'Entregue' },
  { valor: 'cancelado', rotulo: 'Cancelado' },
]

// Como o status aparece no histórico e na etiqueta da linha.
const ROTULO_STATUS = {
  novo: 'Novo',
  aceito: 'Aceito',
  preparando: 'Preparando',
  pronto: 'Pronto',
  saiu_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
}

const NOME_DO_TIPO = {
  delivery: 'Delivery',
  mesa: 'Mesa',
  balcao: 'Retirada',
}

// Situação do quadro. "Entregue" deixou de ser coluna: virou o filtro
// Concluídos, junto com Cancelados (que antes ficava num bloco no fim).
const SITUACOES = [
  { valor: 'andamento', rotulo: 'Em andamento', curto: 'Andamento' },
  { valor: 'concluidos', rotulo: 'Concluídos', curto: 'Concluídos' },
  { valor: 'cancelados', rotulo: 'Cancelados', curto: 'Cancelados' },
]

function dataDoPedido(criadoEm) {
  return new Date(criadoEm).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function podeAvancarPara(pedido, status) {
  return ORDEM.indexOf(status) > ORDEM.indexOf(pedido.status)
}

// Voltar é só para etapa anterior de verdade: pedido que já está na frente
// não pode "voltar" para uma coluna que na prática é a mesma coisa.
function podeVoltarPara(pedido, status) {
  const alvo = ORDEM.indexOf(status)

  return alvo >= 0 && alvo < ORDEM.indexOf(pedido.status)
}

/*
 * Texto curto do pedido: serve para copiar e para a mensagem do WhatsApp.
 * Sem HTML e sem enfeite — é o que o lojista cola no balcão.
 */
function resumoDoPedido(pedido) {
  const linhas = pedido.itens.map(
    (item) => `${item.quantidade}× ${item.nome} — ${formatarDinheiro(item.precoUnitario * item.quantidade)}`,
  )

  const partes = [
    `Pedido #${pedido.numero} — ${pedido.cliente.nome}`,
    NOME_DO_TIPO[pedido.tipo] || pedido.tipo,
    '',
    ...linhas,
    '',
    `Total: ${formatarDinheiro(pedido.total)}`,
  ]

  if (pedido.tipo === 'delivery' && pedido.endereco?.rua) {
    partes.push(
      `Entrega: ${pedido.endereco.rua}, ${pedido.endereco.numero}${
        pedido.bairroNome ? ` · ${pedido.bairroNome}` : ''
      }`,
    )
  }

  if (pedido.pagamento) {
    partes.push(
      `Pagamento: ${PAGAMENTO[pedido.pagamento] || pedido.pagamento}${
        pedido.pagamento === 'dinheiro' && pedido.trocoPara > 0
          ? ` (troco para ${formatarDinheiro(pedido.trocoPara)})`
          : ''
      }`,
    )
  }

  if (pedido.observacao) partes.push(`Observação: ${pedido.observacao}`)

  return partes.join('\n')
}

// Janela curta de impressão: só o pedido, sem a casca do painel.
function imprimirPedido(pedido) {
  const janela = window.open('', '_blank', 'width=420,height=640')

  if (!janela) return

  const linhas = pedido.itens
    .map(
      (item) =>
        `<li>${item.quantidade}× ${item.nome} — ${formatarDinheiro(
          item.precoUnitario * item.quantidade,
        )}${item.observacao ? `<br><small>${item.observacao}</small>` : ''}</li>`,
    )
    .join('')

  janela.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
    <title>Pedido ${pedido.numero}</title>
    <style>
      body{font-family:Poppins,system-ui,sans-serif;padding:16px;color:#0b0b0b}
      h1{font-size:18px;margin:0 0 2px}
      p{margin:0 0 12px;font-size:12px;color:#6e6e69}
      ul{padding:0;margin:0 0 12px;list-style:none;font-size:12px}
      li{padding:6px 0;border-bottom:1px solid #e3e3df}
      strong{font-size:16px}
      small{color:#6e6e69}
    </style></head><body>
    <h1>Pedido #${pedido.numero}</h1>
    <p>${pedido.cliente.nome} · ${NOME_DO_TIPO[pedido.tipo] || pedido.tipo}</p>
    <ul>${linhas}</ul>
    <strong>Total: ${formatarDinheiro(pedido.total)}</strong>
    </body></html>`)

  janela.document.close()
  janela.focus()
  janela.print()
}

/*
 * Endereço do pedido como o cliente preencheu, pronto para o mapa.
 *
 * O texto usa "·" para ficar legível no card; a consulta usa vírgulas, que é
 * o que o Google Maps entende melhor. Sem rua não há localização — o card
 * desabilita o atalho em vez de abrir um mapa vazio.
 */
function localizacaoDoPedido(pedido) {
  if (pedido.tipo !== 'delivery') return null

  const partes = [
    pedido.endereco?.rua,
    pedido.endereco?.numero,
    pedido.endereco?.complemento,
    pedido.bairroNome,
  ].filter(Boolean)

  if (partes.length === 0) return null

  return {
    texto: partes.join(' · '),
    url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      partes.join(', '),
    )}`,
  }
}

function Ficha({
  pedido,
  acao,
  anterior,
  confirmando,
  ocupado,
  arrastando,
  onAvancar,
  onEditar,
  onPedirConfirmacao,
  onDesistir,
  onConfirmar,
  onComecarArrasto,
  onTerminarArrasto,
}) {
  const [detalhes, setDetalhes] = useState(false)
  const [copiado, setCopiado] = useState(false)

  const telefoneLimpo = (pedido.cliente.telefone || '').replace(/\D/g, '')
  const observacao = pedido.observacao
  const entrega = pedido.tipo === 'delivery'
  const rotuloTipo = NOME_DO_TIPO[pedido.tipo] || pedido.tipo
  const localizacao = localizacaoDoPedido(pedido)
  const bairro = pedido.tipo === 'delivery' ? String(pedido.bairroNome || '').trim() : ''
  const endereco = entrega
    ? [pedido.endereco?.rua, pedido.endereco?.numero, pedido.endereco?.complemento]
        .map((parte) => String(parte || '').trim())
        .filter(Boolean)
        .join(' · ')
    : ''
  const subtotal =
    typeof pedido.subtotal === 'number'
      ? pedido.subtotal
      : (pedido.itens || []).reduce(
          (soma, item) => soma + item.precoUnitario * item.quantidade,
          0,
        )
  const taxaEntrega = pedido.taxaEntrega || 0
  const pagamento = pedido.pagamento ? PAGAMENTO[pedido.pagamento] || pedido.pagamento : ''
  const troco =
    pedido.pagamento === 'dinheiro' && pedido.trocoPara > 0
      ? ` (troco para ${formatarDinheiro(pedido.trocoPara)})`
      : ''

  function copiar() {
    navigator.clipboard
      .writeText(resumoDoPedido(pedido))
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 1600)
      })
      .catch(() => {})
  }

  return (
    <article
      className={`ficha ${arrastando ? 'ficha--arrastando' : ''}`}
      id={`pedido-${pedido.numero}`}
      draggable={!confirmando}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', pedido._id)
        e.dataTransfer.effectAllowed = 'move'
        onComecarArrasto(pedido._id)
      }}
      onDragEnd={onTerminarArrasto}
    >
      <header className="ficha__topo">
        <div className="ficha__topo-inicio">
          <strong className="ficha__numero">#{pedido.numero}</strong>

          {/* O selo do tipo fica sempre no topo, em qualquer tela. A forma de
              pagamento entra na mesma linha, depois do tipo. Para delivery, o
              bairro fecha o conjunto: no celular/tablet ele desce de linha
              quando não cabe e encurta em elipse se ainda faltar espaço; no
              desktop a grade do topo o leva para a linha de baixo. */}
          <span className={`ficha__tipo ficha__tipo--${pedido.tipo}`}>
            {pedido.tipo === 'mesa' && pedido.mesa ? `Mesa ${pedido.mesa}` : rotuloTipo}
          </span>

          {pagamento && (
            <span className="ficha__pagamento" title={`Pagamento: ${pagamento}${troco}`}>
              {pagamento}
            </span>
          )}

          {bairro && (
            <span className="ficha__bairro" title={`Bairro: ${bairro}`}>
              {bairro}
            </span>
          )}
        </div>

        {pedido.status !== 'entregue' && pedido.status !== 'cancelado' && (
          <div className="ficha__topo-fim">
            <TempoDoPedido pedido={pedido} />
          </div>
        )}
      </header>

      <p className="ficha__cliente">
        <span className="ficha__cliente-nome" title={pedido.cliente.nome}>
          {pedido.cliente.nome}
        </span>
      </p>

      <ul className="ficha__itens">
        {pedido.itens.map((item, indice) => (
          <li className="ficha__item" key={`${item.nome}-${indice}`}>
            <span className="ficha__item-qtd">{item.quantidade}×</span>
            <span className="ficha__item-nome">
              {item.nome}
              {item.observacao && <span className="ficha__obs">“{item.observacao}”</span>}
            </span>
            <span className="ficha__item-valor">
              {formatarDinheiro(item.precoUnitario * item.quantidade)}
            </span>
          </li>
        ))}
      </ul>

      {observacao && (
        <p className="ficha__observacao">
          <span>Obs.</span> {observacao}
        </p>
      )}

      {/* No desktop a barra de atalhos e o botão de detalhes continuam em
          dois blocos (o wrapper usa display: contents). No celular e no
          tablet os dois dividem uma linha só, para o cartão ficar baixo. */}
      <div className="ficha__barra">
        <div className="ficha__acoes" role="group" aria-label="Ações do pedido">
          <a
            className={`painel-icone-botao ficha__acao-icone ${telefoneLimpo ? '' : 'ficha__acao-icone--off'}`}
            href={telefoneLimpo ? `https://wa.me/55${telefoneLimpo}` : undefined}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Abrir conversa no WhatsApp"
            title="WhatsApp"
            onClick={(evento) => {
              if (!telefoneLimpo) evento.preventDefault()
            }}
          >
            <IconeWhatsapp />
          </a>

          {entrega && (
            <a
              className={`painel-icone-botao ficha__acao-icone ${
                localizacao ? '' : 'ficha__acao-icone--off'
              }`}
              href={localizacao?.url}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={
                localizacao
                  ? `Abrir localização no mapa: ${localizacao.texto}`
                  : 'Endereço não informado'
              }
              aria-disabled={localizacao ? undefined : 'true'}
              title={localizacao ? localizacao.texto : 'Endereço não informado'}
              onClick={(evento) => {
                if (!localizacao) evento.preventDefault()
              }}
            >
              <IconeMapa />
            </a>
          )}

          <button
            className="painel-icone-botao ficha__acao-icone"
            type="button"
            onClick={copiar}
            aria-label={copiado ? 'Pedido copiado' : 'Copiar pedido'}
            title={copiado ? 'Copiado!' : 'Copiar'}
          >
            {copiado ? <IconeCheck /> : <IconeCopiar />}
          </button>

          <button
            className="painel-icone-botao ficha__acao-icone"
            type="button"
            onClick={() => imprimirPedido(pedido)}
            aria-label="Imprimir pedido"
            title="Imprimir"
          >
            <IconeImprimir />
          </button>

          {pedido.status !== 'entregue' && pedido.status !== 'cancelado' && (
            <button
              className="painel-icone-botao ficha__acao-icone"
              type="button"
              disabled={ocupado}
              onClick={onEditar}
              aria-label="Editar pedido"
              title="Editar"
            >
              <IconeEditar />
            </button>
          )}
        </div>

        <button
          className="ficha__detalhes-botao"
          type="button"
          onClick={() => setDetalhes((aberto) => !aberto)}
          aria-expanded={detalhes}
          aria-label={detalhes ? 'Ocultar detalhes do pedido' : 'Exibir mais detalhes do pedido'}
          title={detalhes ? 'Ocultar detalhes' : 'Exibir mais detalhes'}
        >
          <span className="ficha__detalhes-rotulo ficha__detalhes-rotulo--longo">
            {detalhes ? 'Ocultar detalhes' : 'Exibir mais detalhes'}
          </span>
          <span className="ficha__detalhes-rotulo ficha__detalhes-rotulo--curto">
            {detalhes ? 'Ocultar' : 'Detalhes'}
          </span>
          <svg
            className={`ficha__detalhes-seta ${detalhes ? 'ficha__detalhes-seta--aberta' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {detalhes && (
        <div className="ficha__detalhes">
          <div className="ficha__detalhes-info">
            {endereco && (
              <p className="ficha__detalhe ficha__detalhe--largo">
                <span>Endereço</span>
                <a
                  className="ficha__endereco"
                  href={localizacao?.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  title="Abrir no Google Maps"
                >
                  {endereco}
                </a>
                {pedido.endereco.referencia && (
                  <em>Referência: {pedido.endereco.referencia}</em>
                )}
              </p>
            )}

            {bairro && (
              <p className="ficha__detalhe">
                <span>Bairro</span>
                {bairro}
              </p>
            )}

            {pagamento && (
              <p className="ficha__detalhe">
                <span>Pagamento</span>
                {pagamento}
                {pedido.pagamento === 'dinheiro' && pedido.trocoPara > 0 && (
                  <em>troco para {formatarDinheiro(pedido.trocoPara)}</em>
                )}
              </p>
            )}
          </div>

          <div className="ficha__valores" aria-label="Resumo de valores do pedido">
            <p>
              <span>Subtotal</span>
              <strong>{formatarDinheiro(subtotal)}</strong>
            </p>

            {entrega && (
              <p>
                <span>Taxa de entrega</span>
                <strong>{taxaEntrega > 0 ? formatarDinheiro(taxaEntrega) : 'Grátis'}</strong>
              </p>
            )}

            <p className="ficha__valores-total">
              <span>Total</span>
              <strong>{formatarDinheiro(pedido.total)}</strong>
            </p>
          </div>

          <div className="ficha__detalhes-links">
            {anterior && podeVoltarPara(pedido, anterior.status) && (
              <button
                className="ficha__link"
                type="button"
                disabled={ocupado}
                onClick={() => onPedirConfirmacao('voltar')}
              >
                Voltar etapa
              </button>
            )}

            {pedido.status !== 'entregue' && pedido.status !== 'cancelado' && (
              <button
                className="ficha__link ficha__link--perigo"
                type="button"
                disabled={ocupado}
                onClick={() => onPedirConfirmacao('cancelar')}
              >
                Cancelar pedido
              </button>
            )}
          </div>
        </div>
      )}

      {confirmando ? (
        <div className={`ficha__confirmar ${confirmando === 'voltar' ? 'ficha__confirmar--neutro' : ''}`}>
          <span className="ficha__confirmar-texto">
            {confirmando === 'remover'
              ? 'Apagar de vez?'
              : confirmando === 'voltar'
                ? 'Voltar um status anterior?'
                : 'Cancelar este pedido?'}
          </span>
          <div className="ficha__confirmar-botoes">
            <button
              className="ficha__confirmar-nao"
              type="button"
              disabled={ocupado}
              onClick={onDesistir}
            >
              Não
            </button>
            <button
              className="ficha__confirmar-sim"
              type="button"
              disabled={ocupado}
              onClick={onConfirmar}
            >
              {confirmando === 'remover'
                ? 'Apagar'
                : confirmando === 'voltar'
                  ? 'Voltar etapa'
                  : 'Cancelar pedido'}
            </button>
          </div>
        </div>
      ) : (
        <footer className="ficha__rodape">
          <strong className="ficha__total">{formatarDinheiro(pedido.total)}</strong>

          {acao && (
            <button
              className="ficha__acao"
              type="button"
              disabled={ocupado}
              onClick={onAvancar}
            >
              {ocupado ? 'Salvando…' : acao}
            </button>
          )}
        </footer>
      )}
    </article>
  )
}

function IconeWhatsapp() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2a8.7 8.7 0 0 0-7.5 13.2L3.2 21l4.7-1.2A8.7 8.7 0 1 0 12 3.2Zm0 1.7a7 7 0 1 1-3.5 13.1l-.4-.2-2.3.6.6-2.2-.2-.4A7 7 0 0 1 12 4.9Zm-2.6 3.5c-.2 0-.4.1-.6.3-.2.2-.7.7-.7 1.7 0 1 .7 1.9.8 2 .2.2 1.4 2.2 3.4 3 1.7.7 2 .5 2.3.5.4 0 1.2-.5 1.4-1 .2-.5.2-.9.1-1l-.3-.2-1.5-.7c-.2-.1-.4-.1-.5.1l-.6.8c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.3.1-.4l.4-.5c.1-.2.2-.3.2-.5.1-.2 0-.3 0-.5l-.6-1.4c-.2-.4-.3-.4-.5-.4h-.3Z" />
    </svg>
  )
}

function IconeMapa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 1 1 13 0c0 5.3-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  )
}

function IconeCopiar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 5.5V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h.5" />
    </svg>
  )
}

function IconeImprimir() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M7 9V4h10v5" />
      <rect x="4" y="9" width="16" height="7" rx="2" />
      <path d="M7 14h10v6H7z" />
    </svg>
  )
}

function IconeEditar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m15 5 4 4L8 20H4v-4z" />
      <path d="m13 7 4 4" />
    </svg>
  )
}

function IconeCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/*
 * Lista de itens editável, usada nos dois modais (editar e novo pedido).
 *
 * O preço de cada linha já vem resolvido por quem chama: item que estava no
 * pedido mantém o preço da compra; item novo entra com o preço de hoje.
 */
function EditorDeItens({
  itens,
  produtos,
  aoMudarQuantidade,
  aoRemover,
  aoAdicionar,
  minimo = 1,
  erro = '',
  aoTocar,
}) {
  const [busca, setBusca] = useState('')

  // Produto que saiu do cardápio continua no pedido, mas não entra novo.
  const disponiveis = produtos.filter((produto) => produto.disponivel !== false)
  const termo = normalizar(busca)
  const filtrados = disponiveis.filter((produto) => normalizar(produto.nome).includes(termo))

  return (
    <div className="itens-editor">
      <div className="itens-editor__cabecalho">
        <span className="itens-editor__titulo">Itens do pedido</span>
        <span className="itens-editor__contagem">
          {itens.reduce((soma, item) => soma + item.quantidade, 0)} un.
        </span>
      </div>

      {itens.length === 0 && (
        <p className="itens-editor__vazio">Nenhum item ainda. Escolha no cardápio abaixo.</p>
      )}

      {erro && (
        <p className="itens-editor__erro" id="erro-itens" role="alert">
          {erro}
        </p>
      )}

      {itens.length > 0 && (
        <ul className="itens-editor__lista">
          {itens.map((item) => (
            <li className="itens-editor__item" key={item.produtoId}>
              <div className="itens-editor__dados">
                <strong>{item.nome}</strong>
                <span>{formatarDinheiro(item.precoUnitario)} cada</span>
              </div>

              <div className="itens-editor__passo">
                <button
                  type="button"
                  onClick={() => aoMudarQuantidade(item.produtoId, -1)}
                  disabled={item.quantidade <= 1}
                  aria-label={`Diminuir ${item.nome}`}
                >
                  −
                </button>
                <span>{item.quantidade}</span>
                <button
                  type="button"
                  onClick={() => aoMudarQuantidade(item.produtoId, 1)}
                  disabled={item.quantidade >= 99}
                  aria-label={`Aumentar ${item.nome}`}
                >
                  +
                </button>
              </div>

              <span className="itens-editor__total">
                {formatarDinheiro(item.precoUnitario * item.quantidade)}
              </span>

              <button
                className="itens-editor__remover"
                type="button"
                disabled={itens.length <= minimo}
                onClick={() => aoRemover(item.produtoId)}
                aria-label={`Remover ${item.nome}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className={`itens-editor__busca ${erro ? 'itens-editor__busca--erro' : ''}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.6-3.6" strokeLinecap="round" />
        </svg>

        <input
          type="search"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
          onBlur={aoTocar}
          placeholder="Buscar item do cardápio…"
          aria-label="Buscar item do cardápio"
          aria-invalid={erro ? 'true' : undefined}
          aria-describedby={erro ? 'erro-itens' : undefined}
        />
      </label>

      <ul className="itens-editor__produtos painel-rolagem">
        {filtrados.length === 0 && (
          <li className="itens-editor__produto-vazio">Nenhum item encontrado.</li>
        )}

        {filtrados.map((produto) => (
          <li key={produto._id}>
            <button
              className="itens-editor__produto"
              type="button"
              onClick={() => aoAdicionar(produto)}
            >
              <span className="itens-editor__produto-nome">{produto.nome}</span>
              <span className="itens-editor__produto-preco">
                {formatarDinheiro(precoEfetivo(produto))}
              </span>
              <span className="itens-editor__produto-mais" aria-hidden="true">
                +
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/*
 * Editar pedido em andamento.
 *
 * O lojista corrige o que o cliente errou — nome, endereço, item trocado —
 * sem cancelar e refazer, que perderia o número e a posição na fila.
 *
 * Regra do preço: item que já estava no pedido mantém o preço da compra.
 * Produto novo entra com o preço de hoje. É a mesma regra que a API aplica,
 * aqui só mostramos a conta antes de salvar.
 */
function EditarPedido({ pedido, produtos, bairros, salvando, erro, onFechar, onSalvar }) {
  const caixa = useRef(null)

  const listaBairros = bairros || []
  const bairroAtual =
    listaBairros.find((bairro) => String(bairro._id) === String(pedido.bairroId || '')) ||
    listaBairros.find(
      (bairro) =>
        String(bairro.nome || '').trim() === String(pedido.bairroNome || '').trim(),
    )
  const opcoesBairro = listaBairros.filter((bairro) => bairro.ativo !== false)

  if (bairroAtual && !opcoesBairro.some((bairro) => String(bairro._id) === String(bairroAtual._id))) {
    opcoesBairro.unshift(bairroAtual)
  }

  // Pedido antigo sem bairroId (ou bairro apagado do cadastro): mostra o que
  // está gravado no pedido para não trocar a taxa sem o lojista escolher.
  const bairroSalvo =
    !bairroAtual && (pedido.bairroNome || pedido.bairroId)
      ? {
          _id: '__salvo__',
          nome: pedido.bairroNome || 'Bairro atual',
          taxaEntrega: pedido.taxaEntrega || 0,
          sintetico: true,
        }
      : null

  if (bairroSalvo) opcoesBairro.unshift(bairroSalvo)

  const bairroInicial = bairroAtual
    ? String(bairroAtual._id)
    : bairroSalvo
      ? '__salvo__'
      : ''

  const [form, setForm] = useState(() => ({
    nome: pedido.cliente?.nome || '',
    telefone: pedido.cliente?.telefone || '',
    rua: pedido.endereco?.rua || '',
    numero: pedido.endereco?.numero || '',
    complemento: pedido.endereco?.complemento || '',
    referencia: pedido.endereco?.referencia || '',
    observacao: pedido.observacao || '',
    bairroId: bairroInicial,
    itens: pedido.itens.map((item) => ({
      produtoId: String(item.produtoId),
      nome: item.nome,
      precoUnitario: item.precoUnitario,
      quantidade: item.quantidade,
    })),
  }))

  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const elemento = caixa.current

    if (elemento && !elemento.open) elemento.showModal()
  }, [])

  const delivery = pedido.tipo === 'delivery'
  const bairroSelecionado = opcoesBairro.find(
    (bairro) => String(bairro._id) === form.bairroId,
  )
  const mudouBairro = form.bairroId !== bairroInicial
  // Bairro inalterado mantém a taxa da compra; bairro novo entra com a taxa
  // dele de hoje — mesma regra que a API aplica ao salvar.
  const taxa = !delivery
    ? 0
    : mudouBairro
      ? bairroSelecionado?.taxaEntrega || 0
      : pedido.taxaEntrega || 0
  const subtotal = form.itens.reduce(
    (soma, item) => soma + item.precoUnitario * item.quantidade,
    0,
  )

  function alterar(campo, valor) {
    setAviso('')
    setForm((atual) => ({ ...atual, [campo]: valor }))
  }

  function mudarQuantidade(produtoId, delta) {
    setAviso('')
    setForm((atual) => ({
      ...atual,
      itens: atual.itens.map((item) =>
        item.produtoId === produtoId
          ? { ...item, quantidade: Math.min(99, Math.max(1, item.quantidade + delta)) }
          : item,
      ),
    }))
  }

  function removerItem(produtoId) {
    setAviso('')
    // Um item é o mínimo: pedido vazio não existe.
    setForm((atual) =>
      atual.itens.length === 1
        ? atual
        : { ...atual, itens: atual.itens.filter((item) => item.produtoId !== produtoId) },
    )
  }

  function adicionarItem(produto) {
    setAviso('')
    setForm((atual) => {
      const jaTem = atual.itens.find((item) => item.produtoId === String(produto._id))

      if (jaTem) {
        return {
          ...atual,
          itens: atual.itens.map((item) =>
            item.produtoId === String(produto._id)
              ? { ...item, quantidade: Math.min(99, item.quantidade + 1) }
              : item,
          ),
        }
      }

      return {
        ...atual,
        itens: [
          ...atual.itens,
          {
            produtoId: String(produto._id),
            nome: produto.nome,
            precoUnitario: precoEfetivo(produto),
            quantidade: 1,
          },
        ],
      }
    })
  }

  function enviar(evento) {
    evento.preventDefault()

    if (!form.nome.trim()) return setAviso('Informe o nome do cliente')
    if (!form.telefone.trim()) return setAviso('Informe o telefone do cliente')

    if (
      delivery &&
      (!form.bairroId || (mudouBairro && (!bairroSelecionado || bairroSelecionado.sintetico)))
    ) {
      return setAviso('Escolha o bairro da entrega')
    }

    if (delivery && (!form.rua.trim() || !form.numero.trim())) {
      return setAviso('Informe a rua e o número da entrega')
    }

    setAviso('')

    const corpo = {
      cliente: { nome: form.nome.trim(), telefone: form.telefone.trim() },
      observacao: form.observacao,
      itens: form.itens.map((item) => ({
        produtoId: item.produtoId,
        quantidade: item.quantidade,
      })),
    }

    if (delivery) {
      // Bairro inalterado não vai no corpo: a API preserva a taxa da compra.
      if (mudouBairro && bairroSelecionado && !bairroSelecionado.sintetico) {
        corpo.bairroId = String(bairroSelecionado._id)
      }

      corpo.endereco = {
        rua: form.rua.trim(),
        numero: form.numero.trim(),
        complemento: form.complemento,
        referencia: form.referencia,
      }
    }

    onSalvar(corpo)
  }

  const mensagem = aviso || erro
  const rotuloTipo = NOME_DO_TIPO[pedido.tipo] || pedido.tipo
  const total = subtotal + taxa

  return (
    <dialog
      className="editar painel-modal"
      ref={caixa}
      onClose={onFechar}
      onCancel={(evento) => {
        // Enquanto salva, Esc não fecha: fecha sozinho quando a API responder.
        if (salvando) evento.preventDefault()
      }}
      onClick={(evento) => {
        // Clique no fundo (fora da caixa) fecha, como qualquer modal.
        if (evento.target === caixa.current) onFechar()
      }}
    >
      <form className="editar__caixa painel-modal__caixa" onSubmit={enviar}>
        <header className="painel-modal__topo">
          <div>
            <h2 className="painel-modal__titulo">Editar pedido #{pedido.numero}</h2>
            <p className="painel-modal__subtitulo">
              {rotuloTipo} · {form.itens.length}{' '}
              {form.itens.length === 1 ? 'item no pedido' : 'itens no pedido'}
            </p>
          </div>

          <button
            className="painel-icone-botao"
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
          >
            ✕
          </button>
        </header>

        <div className="editar__corpo painel-modal__corpo">
          <div className="painel-modal__principal">
            <section className="editar__grupo">
              <h3 className="editar__legenda">Tipo do pedido</h3>

              <div className="editar__tipos" role="radiogroup" aria-label="Tipo do pedido">
                {[
                  { valor: 'delivery', rotulo: 'Delivery' },
                  { valor: 'balcao', rotulo: 'Retirada' },
                  { valor: 'mesa', rotulo: 'Mesa' },
                ].map((opcao) => {
                  const ativo = pedido.tipo === opcao.valor

                  return (
                    <button
                      key={opcao.valor}
                      className={`editar__tipo ${ativo ? 'editar__tipo--ativo' : ''}`}
                      type="button"
                      role="radio"
                      aria-checked={ativo}
                      disabled={!ativo}
                      title={ativo ? undefined : 'Trocar o tipo chega em breve'}
                      onClick={() => {}}
                    >
                      {opcao.rotulo}
                    </button>
                  )
                })}
              </div>

              <p className="editar__fixo">
                Trocar o tipo do pedido <span className="painel-selo painel-selo--breve">em breve</span>
              </p>
            </section>

            <section className="editar__grupo">
              <h3 className="editar__legenda">Cliente</h3>

              <div className="editar__linha">
                <label className="painel-campo editar__campo">
                  <span className="painel-campo__rotulo">Nome</span>
                  <input
                    type="text"
                    value={form.nome}
                    onChange={(evento) => alterar('nome', evento.target.value)}
                    autoComplete="off"
                  />
                </label>

                <label className="painel-campo editar__campo">
                  <span className="painel-campo__rotulo">Telefone</span>
                  <input
                    type="tel"
                    value={form.telefone}
                    onChange={(evento) => alterar('telefone', evento.target.value)}
                    autoComplete="off"
                  />
                </label>
              </div>
            </section>

            {delivery && (
              <section className="editar__grupo">
                <h3 className="editar__legenda">Endereço de entrega</h3>

                <div className="editar__linha editar__linha--endereco">
                  <label className="painel-campo editar__campo editar__campo--largo">
                    <span className="painel-campo__rotulo">Rua</span>
                    <input
                      type="text"
                      value={form.rua}
                      onChange={(evento) => alterar('rua', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="painel-campo editar__campo editar__campo--curto">
                    <span className="painel-campo__rotulo">Número</span>
                    <input
                      type="text"
                      value={form.numero}
                      onChange={(evento) => alterar('numero', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>
                </div>

                <div className="editar__linha">
                  <label className="painel-campo editar__campo">
                    <span className="painel-campo__rotulo">Complemento</span>
                    <input
                      type="text"
                      value={form.complemento}
                      onChange={(evento) => alterar('complemento', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="painel-campo editar__campo">
                    <span className="painel-campo__rotulo">Referência</span>
                    <input
                      type="text"
                      value={form.referencia}
                      onChange={(evento) => alterar('referencia', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>
                </div>

                <label
                  className={`painel-campo ${
                    delivery && form.bairroId === '' ? 'painel-campo--erro' : ''
                  }`}
                >
                  <span className="painel-campo__rotulo">Bairro</span>
                  <select
                    value={form.bairroId}
                    onChange={(evento) => alterar('bairroId', evento.target.value)}
                  >
                    <option value="">Escolha o bairro…</option>
                    {opcoesBairro.map((item) => (
                      <option key={String(item._id)} value={String(item._id)}>
                        {item.nome} — {formatarDinheiro(item.taxaEntrega || 0)}
                      </option>
                    ))}
                  </select>
                </label>

                <p className="editar__fixo">
                  A taxa de entrega acompanha o bairro escolhido.
                </p>
              </section>
            )}

            <section className="editar__grupo">
              <EditorDeItens
                itens={form.itens}
                produtos={produtos}
                aoMudarQuantidade={mudarQuantidade}
                aoRemover={removerItem}
                aoAdicionar={adicionarItem}
              />
            </section>

            <section className="editar__grupo">
              <h3 className="editar__legenda">Observação</h3>

              <label className="painel-campo">
                <span className="painel-campo__rotulo">Recado do pedido</span>
                <textarea
                  rows={2}
                  value={form.observacao}
                  onChange={(evento) => alterar('observacao', evento.target.value)}
                />
              </label>
            </section>
          </div>

          <aside className="painel-modal__lateral">
            <div className="editar__resumo">
              <h3 className="editar__legenda">Resumo</h3>

              <p>
                <span>Subtotal</span>
                <strong>{formatarDinheiro(subtotal)}</strong>
              </p>

              {delivery && (
                <p>
                  <span>Taxa de entrega</span>
                  <strong>{formatarDinheiro(taxa)}</strong>
                </p>
              )}

              <p className="editar__total">
                <span>Total</span>
                <strong>{formatarDinheiro(total)}</strong>
              </p>
            </div>

            <div className="editar__bloco">
              <h3 className="editar__legenda">Pagamento</h3>
              <p className="editar__valor-fixo">
                {PAGAMENTO[pedido.pagamento] || pedido.pagamento}
                {pedido.pagamento === 'dinheiro' && pedido.trocoPara > 0 && (
                  <em>troco para {formatarDinheiro(pedido.trocoPara)}</em>
                )}
              </p>
              <p className="editar__fixo">
                Alterar forma de pagamento{' '}
                <span className="painel-selo painel-selo--breve">em breve</span>
              </p>
            </div>

            <div className="editar__bloco">
              <h3 className="editar__legenda">Taxa de entrega</h3>
              <p className="editar__valor-fixo">{formatarDinheiro(taxa)}</p>
              <p className="editar__fixo">
                Definida pelo bairro escolhido para a entrega.
              </p>
            </div>
          </aside>
        </div>

        <footer className="painel-modal__rodape">
          {mensagem ? (
            <span className="editar__erro">{mensagem}</span>
          ) : (
            <span className="editar__dica">
              Item que já estava no pedido mantém o preço da compra.
            </span>
          )}

          <div className="painel-modal__acoes">
            <button className="painel-botao painel-botao--claro" type="button" onClick={onFechar}>
              Cancelar
            </button>
            <button className="painel-botao" type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}

/*
 * Novo pedido pelo painel.
 *
 * O que chegou por telefone, WhatsApp ou na mesa. Antes o lojista anotava no
 * papel e lançava depois — ou não lançava e o pedido sumia do histórico.
 *
 * Aqui ele entra na mesma fila dos pedidos do cardápio: mesmo número, mesmo
 * quadro, mesma tela de acompanhamento.
 */
function CriarPedido({ produtos, bairros, salvando, erro, onFechar, onSalvar }) {
  const caixa = useRef(null)

  const [form, setForm] = useState({
    tipo: 'delivery',
    nome: '',
    telefone: '',
    rua: '',
    numero: '',
    complemento: '',
    referencia: '',
    bairroId: '',
    mesa: '',
    itens: [],
    pagamento: 'dinheiro',
    troco: '',
    observacao: '',
  })

  const [aviso, setAviso] = useState('')
  const [tocados, setTocados] = useState({})

  useEffect(() => {
    const elemento = caixa.current

    if (elemento && !elemento.open) elemento.showModal()
  }, [])

  const bairrosAtivos = bairros.filter((bairro) => bairro.ativo !== false)
  const bairro = bairrosAtivos.find((item) => String(item._id) === form.bairroId)
  const taxa = form.tipo === 'delivery' && bairro ? bairro.taxaEntrega : 0

  const subtotal = form.itens.reduce(
    (soma, item) => soma + item.precoUnitario * item.quantidade,
    0,
  )
  const total = subtotal + taxa

  function errosDoPedido() {
    const erros = {}

    if (!form.nome.trim()) erros.nome = 'Informe o nome do cliente'
    if (form.itens.length === 0) erros.itens = 'Adicione pelo menos um item'

    if (form.tipo === 'delivery') {
      if (!form.bairroId) erros.bairroId = 'Escolha o bairro da entrega'
      if (!form.rua.trim()) erros.rua = 'Informe a rua'
      if (!form.numero.trim()) erros.numero = 'Informe o número'
    }

    if (form.tipo === 'mesa') {
      const mesa = Number(form.mesa)

      if (!Number.isInteger(mesa) || mesa < 1 || mesa > 999) {
        erros.mesa = 'Informe um número de mesa entre 1 e 999'
      }
    }

    if (form.pagamento === 'dinheiro' && form.troco.trim()) {
      const trocoPara = paraCentavos(form.troco)

      if (!Number.isFinite(trocoPara) || trocoPara <= 0) {
        erros.troco = 'Valor de troco inválido'
      } else if (trocoPara < total) {
        erros.troco = 'O troco é menor que o total do pedido'
      }
    }

    return erros
  }

  const erros = errosDoPedido()
  const formValido = Object.keys(erros).length === 0

  function erroVisivel(campo) {
    return tocados[campo] ? erros[campo] || '' : ''
  }

  function marcarTocado(campo) {
    setTocados((atual) => (atual[campo] ? atual : { ...atual, [campo]: true }))
  }

  function alterar(campo, valor) {
    setForm((atual) => ({ ...atual, [campo]: valor }))
    setAviso('')
  }

  function mudarQuantidade(produtoId, delta) {
    setForm((atual) => ({
      ...atual,
      itens: atual.itens.map((item) =>
        item.produtoId === produtoId
          ? { ...item, quantidade: Math.min(99, Math.max(1, item.quantidade + delta)) }
          : item,
      ),
    }))
  }

  function removerItem(produtoId) {
    setForm((atual) => ({
      ...atual,
      itens: atual.itens.filter((item) => item.produtoId !== produtoId),
    }))
    marcarTocado('itens')
  }

  function adicionarItem(produto) {
    setForm((atual) => {
      const jaTem = atual.itens.find((item) => item.produtoId === String(produto._id))

      if (jaTem) {
        return {
          ...atual,
          itens: atual.itens.map((item) =>
            item.produtoId === String(produto._id)
              ? { ...item, quantidade: Math.min(99, item.quantidade + 1) }
              : item,
          ),
        }
      }

      return {
        ...atual,
        itens: [
          ...atual.itens,
          {
            produtoId: String(produto._id),
            nome: produto.nome,
            precoUnitario: precoEfetivo(produto),
            quantidade: 1,
          },
        ],
      }
    })
    setAviso('')
  }

  function enviar(evento) {
    evento.preventDefault()

    const errosAtuais = errosDoPedido()

    if (Object.keys(errosAtuais).length > 0) {
      setTocados({
        nome: true,
        rua: true,
        numero: true,
        bairroId: true,
        mesa: true,
        itens: true,
        troco: true,
      })

      const primeiro = ['nome', 'rua', 'numero', 'bairroId', 'mesa', 'itens', 'troco'].find(
        (campo) => errosAtuais[campo],
      )

      setAviso(errosAtuais[primeiro] || 'Preencha os campos obrigatórios')

      requestAnimationFrame(() => {
        const campo =
          primeiro === 'itens'
            ? caixa.current?.querySelector('.itens-editor__busca input')
            : caixa.current?.querySelector(`#novo-${primeiro}`)

        campo?.focus()
      })

      return
    }

    // Campo de troco é em reais; a API trabalha em centavos.
    let trocoPara = 0

    if (form.pagamento === 'dinheiro' && form.troco.trim()) {
      trocoPara = paraCentavos(form.troco)
    }

    const corpo = {
      tipo: form.tipo,
      cliente: { nome: form.nome.trim(), telefone: form.telefone.trim() },
      itens: form.itens.map((item) => ({
        produtoId: item.produtoId,
        quantidade: item.quantidade,
      })),
      pagamento: form.pagamento,
      trocoPara,
      observacao: form.observacao,
    }

    if (form.tipo === 'delivery') {
      corpo.bairroId = form.bairroId
      corpo.endereco = {
        rua: form.rua.trim(),
        numero: form.numero.trim(),
        complemento: form.complemento,
        referencia: form.referencia,
      }
    }

    if (form.tipo === 'mesa') corpo.mesa = Number(form.mesa)

    setAviso('')
    onSalvar(corpo)
  }

  const mensagem = aviso || erro
  const dica = !formValido
    ? erros.itens
      ? 'Adicione pelo menos um item para lançar o pedido.'
      : 'Preencha os campos obrigatórios para lançar o pedido.'
    : 'Confira os itens antes de lançar.'

  const erroNome = erroVisivel('nome')
  const erroRua = erroVisivel('rua')
  const erroNumero = erroVisivel('numero')
  const erroBairro = erroVisivel('bairroId')
  const erroMesa = erroVisivel('mesa')
  const erroItens = erroVisivel('itens')
  const erroTroco = erroVisivel('troco')

  return (
    <dialog
      className="editar painel-modal"
      ref={caixa}
      onClose={onFechar}
      onCancel={(evento) => {
        if (salvando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) onFechar()
      }}
    >
      <form className="editar__caixa painel-modal__caixa" onSubmit={enviar} noValidate>
        <header className="painel-modal__topo">
          <div>
            <h2 className="painel-modal__titulo">Novo pedido</h2>
            <p className="painel-modal__subtitulo">
              Pedido que chegou por telefone, WhatsApp, balcão ou mesa.
            </p>
          </div>

          <button
            className="painel-icone-botao"
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
          >
            ✕
          </button>
        </header>

        <div className="editar__corpo painel-modal__corpo">
          <div className="painel-modal__principal">
            <section className="editar__grupo">
              <h3 className="editar__legenda">Tipo do pedido</h3>

              <div className="editar__tipos" role="radiogroup" aria-label="Tipo do pedido">
                {[
                  { valor: 'delivery', rotulo: 'Delivery' },
                  { valor: 'balcao', rotulo: 'Retirada' },
                  { valor: 'mesa', rotulo: 'Mesa' },
                ].map((opcao) => (
                  <button
                    key={opcao.valor}
                    className={`editar__tipo ${
                      form.tipo === opcao.valor ? 'editar__tipo--ativo' : ''
                    }`}
                    type="button"
                    role="radio"
                    aria-checked={form.tipo === opcao.valor}
                    onClick={() => alterar('tipo', opcao.valor)}
                  >
                    {opcao.rotulo}
                  </button>
                ))}
              </div>
            </section>

            <section className="editar__grupo">
              <h3 className="editar__legenda">Cliente</h3>

              <div className="editar__linha">
                <label
                  className={`painel-campo editar__campo ${
                    erroNome ? 'painel-campo--erro' : ''
                  }`}
                >
                  <span className="painel-campo__rotulo">
                    Nome <span className="painel-campo__obrigatorio" aria-hidden="true">*</span>
                  </span>
                  <input
                    id="novo-nome"
                    type="text"
                    value={form.nome}
                    onChange={(evento) => alterar('nome', evento.target.value)}
                    onBlur={() => marcarTocado('nome')}
                    aria-invalid={erroNome ? 'true' : undefined}
                    aria-describedby={erroNome ? 'erro-nome' : undefined}
                    required
                    autoComplete="off"
                  />
                  {erroNome && (
                    <span className="painel-campo__erro" id="erro-nome" role="alert">
                      {erroNome}
                    </span>
                  )}
                </label>

                <label className="painel-campo editar__campo">
                  <span className="painel-campo__rotulo">Telefone (opcional)</span>
                  <input
                    type="tel"
                    value={form.telefone}
                    onChange={(evento) => alterar('telefone', evento.target.value)}
                    autoComplete="off"
                  />
                </label>
              </div>
            </section>

            {form.tipo === 'delivery' && (
              <section className="editar__grupo">
                <h3 className="editar__legenda">Endereço de entrega</h3>

                <div className="editar__linha editar__linha--endereco">
                  <label
                    className={`painel-campo editar__campo editar__campo--largo ${
                      erroRua ? 'painel-campo--erro' : ''
                    }`}
                  >
                    <span className="painel-campo__rotulo">
                      Rua <span className="painel-campo__obrigatorio" aria-hidden="true">*</span>
                    </span>
                    <input
                      id="novo-rua"
                      type="text"
                      value={form.rua}
                      onChange={(evento) => alterar('rua', evento.target.value)}
                      onBlur={() => marcarTocado('rua')}
                      aria-invalid={erroRua ? 'true' : undefined}
                      aria-describedby={erroRua ? 'erro-rua' : undefined}
                      required
                      autoComplete="off"
                    />
                    {erroRua && (
                      <span className="painel-campo__erro" id="erro-rua" role="alert">
                        {erroRua}
                      </span>
                    )}
                  </label>

                  <label
                    className={`painel-campo editar__campo editar__campo--curto ${
                      erroNumero ? 'painel-campo--erro' : ''
                    }`}
                  >
                    <span className="painel-campo__rotulo">
                      Número <span className="painel-campo__obrigatorio" aria-hidden="true">*</span>
                    </span>
                    <input
                      id="novo-numero"
                      type="text"
                      value={form.numero}
                      onChange={(evento) => alterar('numero', evento.target.value)}
                      onBlur={() => marcarTocado('numero')}
                      aria-invalid={erroNumero ? 'true' : undefined}
                      aria-describedby={erroNumero ? 'erro-numero' : undefined}
                      required
                      autoComplete="off"
                    />
                    {erroNumero && (
                      <span className="painel-campo__erro" id="erro-numero" role="alert">
                        {erroNumero}
                      </span>
                    )}
                  </label>
                </div>

                <div className="editar__linha">
                  <label className="painel-campo editar__campo">
                    <span className="painel-campo__rotulo">Complemento</span>
                    <input
                      type="text"
                      value={form.complemento}
                      onChange={(evento) => alterar('complemento', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>

                  <label className="painel-campo editar__campo">
                    <span className="painel-campo__rotulo">Referência</span>
                    <input
                      type="text"
                      value={form.referencia}
                      onChange={(evento) => alterar('referencia', evento.target.value)}
                      autoComplete="off"
                    />
                  </label>
                </div>

                <label
                  className={`painel-campo ${erroBairro ? 'painel-campo--erro' : ''}`}
                >
                  <span className="painel-campo__rotulo">
                    Bairro <span className="painel-campo__obrigatorio" aria-hidden="true">*</span>
                  </span>
                  <select
                    id="novo-bairroId"
                    value={form.bairroId}
                    onChange={(evento) => alterar('bairroId', evento.target.value)}
                    onBlur={() => marcarTocado('bairroId')}
                    aria-invalid={erroBairro ? 'true' : undefined}
                    aria-describedby={erroBairro ? 'erro-bairroId' : undefined}
                    required
                  >
                    <option value="">Escolha o bairro…</option>
                    {bairrosAtivos.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.nome} — {formatarDinheiro(item.taxaEntrega)}
                      </option>
                    ))}
                  </select>
                  {erroBairro && (
                    <span className="painel-campo__erro" id="erro-bairroId" role="alert">
                      {erroBairro}
                    </span>
                  )}
                </label>
              </section>
            )}

            {form.tipo === 'mesa' && (
              <section className="editar__grupo">
                <h3 className="editar__legenda">Mesa</h3>

                <label
                  className={`painel-campo editar__campo editar__campo--curto ${
                    erroMesa ? 'painel-campo--erro' : ''
                  }`}
                >
                  <span className="painel-campo__rotulo">
                    Número da mesa{' '}
                    <span className="painel-campo__obrigatorio" aria-hidden="true">
                      *
                    </span>
                  </span>
                  <input
                    id="novo-mesa"
                    type="number"
                    min="1"
                    max="999"
                    value={form.mesa}
                    onChange={(evento) => alterar('mesa', evento.target.value)}
                    onBlur={() => marcarTocado('mesa')}
                    aria-invalid={erroMesa ? 'true' : undefined}
                    aria-describedby={erroMesa ? 'erro-mesa' : undefined}
                    required
                  />
                  {erroMesa && (
                    <span className="painel-campo__erro" id="erro-mesa" role="alert">
                      {erroMesa}
                    </span>
                  )}
                </label>
              </section>
            )}

            <section className="editar__grupo">
              <EditorDeItens
                itens={form.itens}
                produtos={produtos}
                aoMudarQuantidade={mudarQuantidade}
                aoRemover={removerItem}
                aoAdicionar={adicionarItem}
                minimo={0}
                erro={erroItens}
                aoTocar={() => marcarTocado('itens')}
              />
            </section>

            <section className="editar__grupo">
              <h3 className="editar__legenda">Observação</h3>

              <label className="painel-campo">
                <span className="painel-campo__rotulo">Recado do pedido</span>
                <textarea
                  rows={2}
                  value={form.observacao}
                  onChange={(evento) => alterar('observacao', evento.target.value)}
                />
              </label>
            </section>
          </div>

          <aside className="painel-modal__lateral">
            <div className="editar__bloco">
              <h3 className="editar__legenda">Pagamento</h3>

              <div className="editar__tipos editar__tipos--pagamento" role="radiogroup" aria-label="Forma de pagamento">
                {[
                  { valor: 'dinheiro', rotulo: 'Dinheiro' },
                  { valor: 'pix', rotulo: 'Pix' },
                  { valor: 'cartao', rotulo: 'Cartão' },
                ].map((opcao) => (
                  <button
                    key={opcao.valor}
                    className={`editar__tipo ${
                      form.pagamento === opcao.valor ? 'editar__tipo--ativo' : ''
                    }`}
                    type="button"
                    role="radio"
                    aria-checked={form.pagamento === opcao.valor}
                    onClick={() => alterar('pagamento', opcao.valor)}
                  >
                    {opcao.rotulo}
                  </button>
                ))}
              </div>

              {form.pagamento === 'dinheiro' && (
                <label className={`painel-campo ${erroTroco ? 'painel-campo--erro' : ''}`}>
                  <span className="painel-campo__rotulo">Troco para (opcional)</span>
                  <input
                    id="novo-troco"
                    type="text"
                    inputMode="decimal"
                    placeholder="Ex.: 50,00"
                    value={form.troco}
                    onChange={(evento) => alterar('troco', evento.target.value)}
                    onBlur={() => marcarTocado('troco')}
                    aria-invalid={erroTroco ? 'true' : undefined}
                    aria-describedby={erroTroco ? 'erro-troco' : undefined}
                  />
                  {erroTroco && (
                    <span className="painel-campo__erro" id="erro-troco" role="alert">
                      {erroTroco}
                    </span>
                  )}
                </label>
              )}
            </div>

            <div className="editar__resumo">
              <h3 className="editar__legenda">Resumo</h3>

              <p>
                <span>Subtotal</span>
                <strong>{formatarDinheiro(subtotal)}</strong>
              </p>

              {form.tipo === 'delivery' && (
                <p>
                  <span>Taxa de entrega</span>
                  <strong>{formatarDinheiro(taxa)}</strong>
                </p>
              )}

              <p className="editar__total">
                <span>Total</span>
                <strong>{formatarDinheiro(total)}</strong>
              </p>
            </div>

            <p className="editar__fixo">
              O pedido entra na fila como <strong>Novo</strong>. A taxa é calculada pelo bairro.
            </p>
          </aside>
        </div>

        <footer className="painel-modal__rodape">
          {mensagem ? (
            <span className="editar__erro">{mensagem}</span>
          ) : (
            <span className="editar__dica">{dica}</span>
          )}

          <div className="painel-modal__acoes">
            <button className="painel-botao painel-botao--claro" type="button" onClick={onFechar}>
              Cancelar
            </button>
            <button className="painel-botao" type="submit" disabled={salvando || !formValido}>
              {salvando ? 'Lançando…' : 'Lançar pedido'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}

export default function Pedidos() {
  // A tela cheia e o link do cardápio moram na casca — aqui só pedimos.
  const { telaCheia, alterarTelaCheia, linkLoja, linkCopiado, copiarLinkDaLoja } =
    useOutletContext() || {}
  const navegar = useNavigate()

  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aoVivo, setAoVivo] = useState(false)

  // Dados da loja para os controles do cabeçalho (aberta, aceite automático).
  const [loja, setLoja] = useState(null)
  const [salvandoLoja, setSalvandoLoja] = useState('')

  /*
   * Duas visões: o quadro (fila viva) e o histórico (tudo o que a loja já
   * recebeu). Quem manda é a URL — /admin/pedidos/gerenciar e
   * /admin/pedidos/todos —, porque o subitem da lateral precisa acender sozinho
   * e o link tem que poder ser compartilhado.
   *
   * Não existe mais "arquivados": pedido entregue não sai da tela, ele só
   * encolhe na coluna e o dia seguinte o leva para o histórico.
   */
  const localizacao = useLocation()
  const { pathname } = localizacao
  const historicoAtivo = pathname.startsWith('/admin/pedidos/todos')

  // O botão central da barra mobile navega para cá com state.novoPedido:
  // abre o modal assim que a tela monta e limpa o state para não reabrir no F5.
  const novoPedidoTratado = useRef(null)
  useEffect(() => {
    if (!localizacao.state?.novoPedido || novoPedidoTratado.current === localizacao.key) return

    novoPedidoTratado.current = localizacao.key
    navegar(`${localizacao.pathname}${localizacao.search}`, { replace: true, state: null })
    abrirCriacao()
  }, [localizacao.key])

  // No celular não cabe submenu na barra de baixo: a troca de visão fica aqui.
  function trocarVisao(nova) {
    navegar(nova === 'historico' ? '/admin/pedidos/todos' : '/admin/pedidos')
  }

  const [ocupado, setOcupado] = useState(null)
  const [confirmar, setConfirmar] = useState(null)

  // Quais etapas esta loja mostra. Até a resposta chegar, o fluxo completo
  // vale, senão o quadro abriria vazio.
  const [fluxo, setFluxo] = useState(FLUXO_PADRAO)

  // Ficha sendo arrastada e coluna sob o ponteiro.
  const [arrastandoId, setArrastandoId] = useState(null)
  const [colunaAlvo, setColunaAlvo] = useState(null)

  // Aba só existe no celular. null = segue a fila.
  const [abaEscolhida, setAbaEscolhida] = useState(null)

  // Busca e filtro do quadro. Não vão para a API: a fila já vem inteira na
  // memória, então filtrar aqui é instantâneo e não perde o tempo real.
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('todos')
  // Em andamento / Concluídos / Cancelados: substitui a antiga coluna Entregue
  // e o bloco de cancelados no fim do quadro.
  const [situacao, setSituacao] = useState('andamento')

  // Histórico. `termoAplicado` é o texto depois da espera dos 300ms: sem isso
  // cada letra digitada viraria uma requisição ao servidor.
  const [buscaHistorico, setBuscaHistorico] = useState('')
  const [termoAplicado, setTermoAplicado] = useState('')
  const [periodoHistorico, setPeriodoHistorico] = useState('tudo')
  const [situacaoHistorico, setSituacaoHistorico] = useState('')
  const [historico, setHistorico] = useState([])
  const [totalHistorico, setTotalHistorico] = useState(0)
  const [paginaHistorico, setPaginaHistorico] = useState(1)
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)
  const [carregandoMais, setCarregandoMais] = useState(false)
  const [detalheAberto, setDetalheAberto] = useState(null)

  // Edição de pedido. A lista de produtos só é buscada na primeira vez que o
  // lojista abre o modal — o quadro não precisa dela para abrir.
  const [editando, setEditando] = useState(null)
  const [produtos, setProdutos] = useState(null)
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [erroEdicao, setErroEdicao] = useState('')

  // Novo pedido lançado no painel.
  const [criando, setCriando] = useState(false)
  const [bairros, setBairros] = useState([])
  const [salvandoCriacao, setSalvandoCriacao] = useState(false)
  const [erroCriacao, setErroCriacao] = useState('')

  // Quadro: a fila de hoje mais o que ficou em andamento de dias anteriores.
  const carregarQuadro = useCallback(async () => {
    try {
      const lista = await servicoPedidos.listar({ hoje: 1 })

      setPedidos(lista.pedidos || [])
      setErro('')
    } catch (e) {
      setErro(e.message)
    } finally {
      setCarregando(false)
    }
  }, [])

  /*
   * Histórico: tudo o que a loja já recebeu, do mais recente para o mais
   * antigo. Quem pagina é a API — "carregar mais" pede a página seguinte e
   * gruda no fim da lista.
   */
  const carregarHistorico = useCallback(
    async ({ pagina = 1, acumular = false } = {}) => {
      if (acumular) setCarregandoMais(true)
      else setCarregandoHistorico(true)

      try {
        const lista = await servicoPedidos.listar({
          tudo: 1,
          busca: termoAplicado,
          periodo: periodoHistorico,
          status: situacaoHistorico,
          pagina,
          limite: LIMITE_HISTORICO,
        })

        setHistorico((atual) =>
          acumular ? [...atual, ...(lista.pedidos || [])] : lista.pedidos || [],
        )
        setTotalHistorico(lista.total || 0)
        setPaginaHistorico(pagina)
        setErro('')
      } catch (e) {
        setErro(e.message)
      } finally {
        setCarregandoHistorico(false)
        setCarregandoMais(false)
      }
    },
    [termoAplicado, periodoHistorico, situacaoHistorico],
  )

  /*
   * O canal precisa sempre da versão nova de quem carrega. No histórico a
   * atualização ao vivo é ignorada de propósito: ali é consulta, e pedido novo
   * entra pelo quadro.
   */
  const carregarAtual = useRef(null)

  useEffect(() => {
    carregarAtual.current = () => {
      if (historicoAtivo) return

      carregarQuadro()
    }
  })

  useEffect(() => {
    setCarregando(true)
    carregarQuadro()
  }, [carregarQuadro])

  // Voltando do histórico o quadro se atualiza: parado nele enquanto a tela
  // estava fora, ele perdeu os eventos ao vivo.
  const primeiraVisao = useRef(true)

  useEffect(() => {
    if (primeiraVisao.current) {
      primeiraVisao.current = false
      return
    }

    if (!historicoAtivo) carregarQuadro()
  }, [historicoAtivo, carregarQuadro])

  // Busca do histórico com espera: quem digita "maria" dispara uma requisição.
  useEffect(() => {
    const espera = setTimeout(() => setTermoAplicado(buscaHistorico.trim()), 300)

    return () => clearTimeout(espera)
  }, [buscaHistorico])

  // Filtro mudou: volta para a primeira página.
  useEffect(() => {
    if (!historicoAtivo) return

    carregarHistorico()
  }, [historicoAtivo, carregarHistorico])

  useEffect(() => {
    let ativo = true

    servicoLojas
      .minha()
      .then(({ loja: dadosLoja }) => {
        if (!ativo) return

        setLoja(dadosLoja)

        const etapas = dadosLoja.fluxoPedidos?.etapas

        setFluxo({
          etapas: Array.isArray(etapas) && etapas.length ? etapas : FLUXO_PADRAO.etapas,
          autoAceite: dadosLoja.fluxoPedidos?.autoAceite === true,
        })
      })
      .catch(() => {
        // Sem os dados da loja o fluxo padrão continua valendo.
      })

    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    const token = lerToken()

    if (!token) return undefined

    const canal = abrirCanalDaLoja()
    const atualizar = () => carregarAtual.current()

    canal.on('connect', () => setAoVivo(true))
    canal.on('disconnect', () => setAoVivo(false))
    canal.on('pedido:atualizado', atualizar)

    return () => canal.disconnect()
  }, [])

  const cancelados = pedidos.filter((pedido) => pedido.status === 'cancelado')
  const concluidos = pedidos.filter((pedido) => pedido.status === 'entregue')

  // O quadro só trabalha com pedido em andamento: entregue e cancelado viram
  // filtros de situação, não colunas.
  const noQuadro = pedidos.filter(
    (pedido) => pedido.status !== 'cancelado' && pedido.status !== 'entregue',
  )

  const colunas = useMemo(() => colunasDa(fluxo.etapas), [fluxo.etapas])
  const colunasAtivas = colunas.filter((coluna) => coluna.status !== 'entregue')

  // Filtro é de tela: o quadro mostra o que o lojista procura, sem esconder
  // pedido nenhum do banco.
  const filtrando = busca.trim() !== '' || tipo !== 'todos'

  const combinaTipoEBusca = (pedido) =>
    (tipo === 'todos' || pedido.tipo === tipo) && combinaBusca(pedido, busca)

  const visiveis = noQuadro.filter(combinaTipoEBusca)
  const visiveisConcluidos = concluidos.filter(combinaTipoEBusca)
  const visiveisCancelados = cancelados.filter(combinaTipoEBusca)

  function totalDa(status) {
    return visiveis.filter((pedido) => colunaDoPedido(pedido, colunas).status === status).length
  }

  // No celular abre na primeira etapa que tem pedido esperando.
  const statusDaVez =
    colunasAtivas.find((coluna) => totalDa(coluna.status) > 0)?.status ||
    colunasAtivas[0].status

  const abaAtiva = abaEscolhida ?? statusDaVez
  const colunaAtiva = colunasAtivas.find((coluna) => coluna.status === abaAtiva) || colunasAtivas[0]

  const abertasAgora = loja?.aberta !== false
  const aceiteAutomatico = fluxo.autoAceite === true
  const nomeDaLoja = loja?.nome || 'Sua loja'

  async function alternarAberta() {
    if (!loja || salvandoLoja) return

    setSalvandoLoja('aberta')

    try {
      const resposta = await servicoLojas.atualizarMinha({ aberta: !abertasAgora })
      setLoja(resposta.loja)
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvandoLoja('')
    }
  }

  async function alternarAceiteAutomatico() {
    if (!loja || salvandoLoja) return

    setSalvandoLoja('aceite')

    try {
      const resposta = await servicoLojas.atualizarMinha({
        fluxoPedidos: { autoAceite: !aceiteAutomatico },
      })

      setLoja(resposta.loja)
      setFluxo((atual) => ({ ...atual, autoAceite: !aceiteAutomatico }))
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvandoLoja('')
    }
  }

  /*
   * Link vindo do painel: /admin/pedidos/gerenciar?pedido=42 abre o quadro já
   * apontando para aquele pedido. No celular troca também a coluna ativa —
   * senão o pedido estaria na tela ao lado, escondido.
   */
  const [parametros] = useSearchParams()
  const numeroAlvo = Number(parametros.get('pedido')) || null
  const alvoJaTratado = useRef(null)

  useEffect(() => {
    if (!numeroAlvo || alvoJaTratado.current === numeroAlvo) return

    const alvo = pedidos.find((pedido) => pedido.numero === numeroAlvo)
    if (!alvo) return

    setAbaEscolhida(colunaDoPedido(alvo, colunas).status)

    // A coluna pode levar um render para montar o card: tenta de novo antes de desistir.
    // O ref só é marcado quando o destaque acontece de fato — no StrictMode o
    // efeito roda duas vezes, e marcar antes mataria a segunda tentativa.
    let tentativas = 0
    let timer = null

    function destacar() {
      const elemento = document.getElementById(`pedido-${numeroAlvo}`)

      if (!elemento) {
        if (tentativas < 8) {
          tentativas += 1
          timer = setTimeout(destacar, 120)
        }
        return
      }

      alvoJaTratado.current = numeroAlvo
      elemento.scrollIntoView({ block: 'center', behavior: 'smooth' })
      elemento.classList.add('ficha--destaque')
      setTimeout(() => elemento.classList.remove('ficha--destaque'), 2400)
    }

    timer = setTimeout(destacar, 140)

    return () => clearTimeout(timer)
  }, [numeroAlvo, pedidos, colunas])

  async function executar(id, acao) {
    setOcupado(id)
    setErro('')

    try {
      await acao()
      await carregarQuadro()
    } catch (e) {
      setErro(e.message)
    } finally {
      setOcupado(null)
      setConfirmar(null)
    }
  }

  function avancar(pedido, coluna) {
    // Pedido numa etapa escondida: primeiro ele alcança a coluna onde está.
    const alvo =
      ORDEM.indexOf(pedido.status) < ORDEM.indexOf(coluna.status) ? coluna.status : coluna.alvo

    if (!alvo) return

    executar(pedido._id, () => servicoPedidos.mudarStatus(pedido._id, alvo))
  }

  /* Arrastar e soltar: leva o pedido para a etapa onde a ficha caiu. Só vale
     para frente — voltar etapa é pelo botão, com confirmação. */
  function soltarNaColuna(evento, status) {
    evento.preventDefault()

    const id = evento.dataTransfer.getData('text/plain')
    const pedido = pedidos.find((item) => item._id === id)

    setColunaAlvo(null)
    setArrastandoId(null)

    if (!pedido || !podeAvancarPara(pedido, status)) return

    executar(pedido._id, () => servicoPedidos.mudarStatus(pedido._id, status))
  }

  function confirmarAcao(pedido) {
    const acao = confirmar?.acao

    if (acao === 'cancelar') {
      executar(pedido._id, () => servicoPedidos.mudarStatus(pedido._id, 'cancelado'))
      return
    }

    if (acao === 'voltar') {
      const anterior = anteriorDe(colunaDoPedido(pedido, colunas))

      // A lista mudou entre o clique e a confirmação? Melhor não mexer.
      if (!anterior || !podeVoltarPara(pedido, anterior.status)) return

      executar(pedido._id, () => servicoPedidos.mudarStatus(pedido._id, anterior.status))
    }
  }

  // Coluna imediatamente à esquerda: é até onde o pedido pode voltar.
  function anteriorDe(coluna) {
    const indice = colunas.indexOf(coluna)

    return indice > 0 ? colunas[indice - 1] : null
  }

  async function abrirEdicao(pedido) {
    setErroEdicao('')

    const faltamProdutos = produtos === null
    const faltamBairros = pedido.tipo === 'delivery' && bairros.length === 0

    if (!faltamProdutos && !faltamBairros) {
      setEditando(pedido)
      return
    }

    try {
      const [listaProdutos, listaBairros] = await Promise.all([
        faltamProdutos ? servicoCardapio.listarProdutos() : Promise.resolve(null),
        faltamBairros ? servicoBairros.listar() : Promise.resolve(null),
      ])

      if (listaProdutos) setProdutos(listaProdutos.produtos || [])
      if (listaBairros) setBairros(listaBairros.bairros || [])

      setEditando(pedido)
    } catch (e) {
      // Sem uma das listas ainda dá para corrigir o que não depende dela:
      // o bairro salvo no pedido vira opção própria no seletor.
      if (faltamProdutos) setProdutos([])
      setEditando(pedido)
      setErroEdicao(e.message)
    }
  }

  async function salvarEdicao(corpo) {
    if (!editando) return

    setSalvandoEdicao(true)
    setErroEdicao('')

    try {
      await servicoPedidos.editar(editando._id, corpo)
      setEditando(null)
      await carregarQuadro()
    } catch (e) {
      setErroEdicao(e.message)
    } finally {
      setSalvandoEdicao(false)
    }
  }

  /*
   * Abrir o "Novo pedido" precisa do cardápio e dos bairros. As duas listas
   * ficam em cache na tela: o segundo pedido do dia não espera requisição.
   */
  async function abrirCriacao() {
    setCriando(true)
    setErroCriacao('')

    try {
      const [listaProdutos, listaBairros] = await Promise.all([
        produtos !== null ? Promise.resolve({ produtos }) : servicoCardapio.listarProdutos(),
        servicoBairros.listar(),
      ])

      if (produtos === null) setProdutos(listaProdutos.produtos || [])

      setBairros(listaBairros.bairros || [])
    } catch (e) {
      setErroCriacao(e.message)
    }
  }

  async function salvarCriacao(corpo) {
    setSalvandoCriacao(true)
    setErroCriacao('')

    try {
      const resposta = await servicoPedidos.criar(corpo)

      // O sino é para pedido que chega de fora. Este o lojista acabou de lançar.
      marcarPedidoLocal(resposta?.pedido?._id)

      setCriando(false)
      await carregarQuadro()
    } catch (e) {
      setErroCriacao(e.message)
    } finally {
      setSalvandoCriacao(false)
    }
  }

  /*
   * Card do quadro. Todo pedido aparece sempre aberto: não existe mais o
   * recolher/expandir o cartão inteiro. O que abre e fecha é só o bloco de
   * detalhes (endereço, pagamento, voltar etapa e cancelar).
   */
  function ficha(pedido, coluna) {
    return (
      <Ficha
        key={pedido._id}
        pedido={pedido}
        acao={coluna?.acao || null}
        anterior={anteriorDe(coluna)}
        ocupado={ocupado === pedido._id}
        confirmando={confirmar?.id === pedido._id ? confirmar.acao : null}
        arrastando={arrastandoId === pedido._id}
        onAvancar={() => coluna && avancar(pedido, coluna)}
        onEditar={() => abrirEdicao(pedido)}
        onPedirConfirmacao={(novaAcao) => setConfirmar({ id: pedido._id, acao: novaAcao })}
        onDesistir={() => setConfirmar(null)}
        onConfirmar={() => confirmarAcao(pedido)}
        onComecarArrasto={setArrastandoId}
        onTerminarArrasto={() => {
          setArrastandoId(null)
          setColunaAlvo(null)
        }}
      />
    )
  }

  // O botão de copiar o link é o mesmo no desktop e no celular/tablet; só
  // muda o lugar (cabeçalho no desktop, cartão de ajustes da loja no resto).
  function botaoCopiar(extra = '') {
    return (
      <button
        className={`painel-botao painel-botao--claro tabuleiro__copiar ${extra}`.trim()}
        type="button"
        onClick={copiarLinkDaLoja}
        disabled={!linkLoja}
        title="Copiar o link do cardápio"
      >
        <svg
          className="painel-botao__icone"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M10.5 13.5a3.6 3.6 0 0 0 5.1 0l2.4-2.4a3.6 3.6 0 0 0-5.1-5.1l-1.3 1.3" />
          <path d="M13.5 10.5a3.6 3.6 0 0 0-5.1 0L6 12.9a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3" />
        </svg>
        <span className="tabuleiro__copiar-rotulo">
          {linkCopiado ? (
            'Copiado!'
          ) : (
            <>
              Copiar<span className="tabuleiro__copiar-link"> link</span>
            </>
          )}
        </span>
      </button>
    )
  }

  return (
    <div className={`tabuleiro ${historicoAtivo ? 'tabuleiro--historico' : ''}`}>
      <header className="tabuleiro__topo">
        <div className="tabuleiro__titulo-bloco">
          <div className="tabuleiro__titulo-linha">
            <h1 className="tabuleiro__titulo">
              {historicoAtivo ? 'Histórico de pedidos' : 'Pedidos'}
            </h1>

            <span
              className={`tabuleiro__sinal ${aoVivo ? 'tabuleiro__sinal--ligado' : ''}`}
              title={aoVivo ? 'Atualizando em tempo real' : 'Reconectando ao servidor'}
            >
              <span className="tabuleiro__sinal-ponto" aria-hidden="true" />
              {aoVivo ? 'ao vivo' : 'reconectando'}
            </span>
          </div>

          <p className="tabuleiro__subtitulo">
            {historicoAtivo
              ? 'Tudo o que a loja já recebeu — nada é apagado. Busque por nome, telefone ou número.'
              : 'Quatro etapas: aceite, prepare, marque pronto. Depois é só entregar.'}
          </p>
        </div>

        <div className="tabuleiro__controles">
          {!historicoAtivo && (
            <button
              className="tabuleiro__recebendo"
              type="button"
              onClick={alternarAberta}
              aria-pressed={abertasAgora}
              disabled={!loja || salvandoLoja === 'aberta'}
              title={abertasAgora ? 'Parar de receber pedidos' : 'Voltar a receber pedidos'}
            >
              <span className="tabuleiro__recebendo-texto">
                <strong>Recebendo pedidos</strong>
                <span>{abertasAgora ? 'Aberto agora' : 'Fechado'}</span>
              </span>
              <span className="painel-interruptor__trilho" aria-hidden="true" />
            </button>
          )}

          {!historicoAtivo && botaoCopiar()}

          {!historicoAtivo && (
            <button
              className="painel-botao tabuleiro__adicionar"
              type="button"
              onClick={abrirCriacao}
            >
              <svg
                className="painel-botao__icone"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              Adicionar pedido
            </button>
          )}

          {historicoAtivo && (
            <button
              className="painel-botao painel-botao--claro"
              type="button"
              onClick={() => trocarVisao('quadro')}
            >
              Voltar ao quadro
            </button>
          )}

          {!historicoAtivo && (
            <button
              className={`painel-icone-botao tabuleiro__cheia ${
                telaCheia ? 'tabuleiro__cheia--ativa' : ''
              }`}
              type="button"
              onClick={() => alterarTelaCheia?.()}
              aria-pressed={Boolean(telaCheia)}
              title={
                telaCheia
                  ? 'Sair da tela cheia (Esc)'
                  : 'Fechar a barra lateral e usar a tela toda'
              }
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                {telaCheia ? (
                  <path
                    d="M9 4H4v5M15 20h5v-5M20 9V4h-5M4 15v5h5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </button>
          )}
        </div>
      </header>

      {!historicoAtivo && (
        <section className="tabuleiro__loja" aria-label="Ajustes da loja">
          <div className="tabuleiro__loja-linha">
            <span className="tabuleiro__loja-texto">
              <strong>
                <span className="tabuleiro__loja-longo">Recebendo pedidos</span>
                <span className="tabuleiro__loja-curto">Receber</span>
              </strong>
            </span>

            <button
              className="painel-interruptor"
              type="button"
              aria-pressed={abertasAgora}
              onClick={alternarAberta}
              disabled={!loja || salvandoLoja === 'aberta'}
              aria-label="Recebendo pedidos"
            >
              <span className="painel-interruptor__trilho" aria-hidden="true" />
            </button>
          </div>

          <div className="tabuleiro__loja-linha">
            <span className="tabuleiro__loja-texto">
              <strong>
                <span className="tabuleiro__loja-longo">Aceite automático</span>
                <span className="tabuleiro__loja-curto">Aceite auto</span>
              </strong>
            </span>

            <button
              className="painel-interruptor"
              type="button"
              aria-pressed={aceiteAutomatico}
              onClick={alternarAceiteAutomatico}
              disabled={!loja || salvandoLoja === 'aceite'}
              aria-label="Aceite automático"
            >
              <span className="painel-interruptor__trilho" aria-hidden="true" />
            </button>
          </div>

          {botaoCopiar('tabuleiro__copiar--loja')}
        </section>
      )}

      {erro && <p className="tabuleiro__erro">{erro}</p>}

      {!historicoAtivo && (
        <section className="tabuleiro__filtros" aria-label="Buscar e filtrar pedidos">
          <div className="tabuleiro__busca">
            <svg
              className="tabuleiro__busca-lupa"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.6-3.6" strokeLinecap="round" />
            </svg>

            <input
              type="search"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar"
              aria-label="Buscar pedido por nome, número ou telefone"
            />

            {busca && (
              <button
                className="tabuleiro__busca-limpar"
                type="button"
                onClick={() => setBusca('')}
                aria-label="Limpar busca"
              >
                ✕
              </button>
            )}

            <span className="tabuleiro__busca-divisor" aria-hidden="true" />

            <button
              className="tabuleiro__avancada"
              type="button"
              disabled
              title="Pesquisa avançada chega em breve"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M3 5h18l-7 8v5l-4 2v-7z" strokeLinejoin="round" />
              </svg>
              <span>Pesquisa avançada</span>
              <span className="painel-selo painel-selo--breve">em breve</span>
            </button>
          </div>

          {/* No celular os dois segmentados viram selects nativos: busca, tipo
              e situação cabem numa linha só, sem empilhar filtros. */}
          <div
            className={`tabuleiro__select tabuleiro__select--tipo ${
              tipo !== 'todos' ? 'tabuleiro__select--ativo' : ''
            }`}
          >
            <select
              value={tipo}
              onChange={(evento) => setTipo(evento.target.value)}
              aria-label="Tipo de pedido"
            >
              {FILTROS_TIPO.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.rotulo}
                </option>
              ))}
            </select>

            <svg
              className="tabuleiro__select-seta"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div
            className={`tabuleiro__select tabuleiro__select--situacao ${
              situacao !== 'andamento' ? 'tabuleiro__select--ativo' : ''
            }`}
          >
            <select
              value={situacao}
              onChange={(evento) => setSituacao(evento.target.value)}
              aria-label="Situação dos pedidos"
            >
              {SITUACOES.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.curto || opcao.rotulo}
                </option>
              ))}
            </select>

            <svg
              className="tabuleiro__select-seta"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="painel-seg tabuleiro__tipos" role="group" aria-label="Tipo de pedido">
            {FILTROS_TIPO.map((opcao) => (
              <button
                key={opcao.valor}
                type="button"
                className={`painel-seg__botao ${
                  tipo === opcao.valor ? 'painel-seg__botao--ativo' : ''
                }`}
                onClick={() => setTipo(opcao.valor)}
              >
                {opcao.rotulo}
              </button>
            ))}
          </div>

          <div
            className="painel-seg tabuleiro__situacoes"
            role="group"
            aria-label="Situação dos pedidos"
          >
            {SITUACOES.map((opcao) => {
              const total =
                opcao.valor === 'andamento'
                  ? visiveis.length
                  : opcao.valor === 'concluidos'
                    ? visiveisConcluidos.length
                    : visiveisCancelados.length

              return (
                <button
                  key={opcao.valor}
                  type="button"
                  className={`painel-seg__botao ${
                    situacao === opcao.valor ? 'painel-seg__botao--ativo' : ''
                  }`}
                  onClick={() => setSituacao(opcao.valor)}
                >
                  {opcao.valor === 'andamento' && (
                    <span className="tabuleiro__ponto-situacao" aria-hidden="true" />
                  )}
                  {opcao.rotulo}
                  <span className="painel-seg__contagem">{total}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {filtrando && !historicoAtivo && (
        <p className="tabuleiro__resumo-busca">
          <span>
            {situacao === 'andamento'
              ? visiveis.length
              : situacao === 'concluidos'
                ? visiveisConcluidos.length
                : visiveisCancelados.length}{' '}
            {situacao === 'andamento'
              ? 'em andamento'
              : situacao === 'concluidos'
                ? 'concluídos'
                : 'cancelados'}
          </span>

          <button
            type="button"
            onClick={() => {
              setBusca('')
              setTipo('todos')
            }}
          >
            limpar filtro
          </button>
        </p>
      )}

      {carregando && <p className="tabuleiro__subtitulo">Carregando pedidos…</p>}

      {historicoAtivo && (
        <section className="historico" aria-label="Todos os pedidos">
          <div className="historico__filtros">
            <label className="historico__campo">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.6-3.6" strokeLinecap="round" />
              </svg>

              <input
                type="search"
                value={buscaHistorico}
                onChange={(evento) => setBuscaHistorico(evento.target.value)}
                placeholder="Buscar por nome, telefone ou número"
                aria-label="Buscar no histórico por nome, telefone ou número"
              />

              {buscaHistorico && (
                <button
                  className="historico__limpar"
                  type="button"
                  onClick={() => setBuscaHistorico('')}
                  aria-label="Limpar busca"
                >
                  ✕
                </button>
              )}
            </label>

            <div className="segmento" role="group" aria-label="Período">
              {PERIODOS_HISTORICO.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  className={`segmento__botao ${
                    periodoHistorico === opcao.valor ? 'segmento__botao--ativo' : ''
                  }`}
                  onClick={() => setPeriodoHistorico(opcao.valor)}
                >
                  {opcao.rotulo}
                </button>
              ))}
            </div>

            <div className="segmento" role="group" aria-label="Situação do pedido">
              {SITUACOES_HISTORICO.map((opcao) => (
                <button
                  key={opcao.valor || 'tudo'}
                  type="button"
                  className={`segmento__botao ${
                    situacaoHistorico === opcao.valor ? 'segmento__botao--ativo' : ''
                  }`}
                  onClick={() => setSituacaoHistorico(opcao.valor)}
                >
                  {opcao.rotulo}
                </button>
              ))}
            </div>
          </div>

          <p className="historico__contagem" aria-live="polite">
            {carregandoHistorico
              ? 'Buscando pedidos…'
              : `${totalHistorico} ${totalHistorico === 1 ? 'pedido' : 'pedidos'}`}
          </p>

          {!carregandoHistorico && historico.length === 0 && (
            <p className="historico__vazio">
              Nenhum pedido encontrado. Tente outro nome, outro período ou limpe os filtros.
            </p>
          )}

          {historico.length > 0 && (
            <div className="historico__lista">
              {historico.map((pedido) => {
                const aberto = detalheAberto === pedido._id

                return (
                  <article
                    className={`historico__linha ${aberto ? 'historico__linha--aberta' : ''}`}
                    key={pedido._id}
                  >
                    <button
                      className="historico__resumo"
                      type="button"
                      onClick={() => setDetalheAberto(aberto ? null : pedido._id)}
                      aria-expanded={aberto}
                    >
                      <span className="historico__numero">#{pedido.numero}</span>
                      <span className="historico__cliente">{pedido.cliente.nome}</span>
                      <span className="historico__data">{dataDoPedido(pedido.criadoEm)}</span>
                      <span className="historico__tipo">
                        {NOME_DO_TIPO[pedido.tipo] || pedido.tipo}
                      </span>
                      <span className={`historico__situacao historico__situacao--${pedido.status}`}>
                        {ROTULO_STATUS[pedido.status] || pedido.status}
                      </span>
                      <strong className="historico__total">{formatarDinheiro(pedido.total)}</strong>

                      <svg
                        className="historico__seta"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>

                    {aberto && (
                      <div className="historico__detalhe">
                        <ul className="historico__itens">
                          {pedido.itens.map((item, indice) => (
                            <li key={`${item.nome}-${indice}`}>
                              <span className="historico__item-qtd">{item.quantidade}×</span>
                              <span>
                                {item.nome}
                                {item.observacao && (
                                  <span className="historico__item-obs"> “{item.observacao}”</span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <p className="historico__info">
                          {pedido.cliente.telefone && <span>{pedido.cliente.telefone}</span>}

                          {pedido.tipo === 'delivery' && pedido.endereco?.rua && (
                            <span>
                              {pedido.endereco.rua}, {pedido.endereco.numero}
                              {pedido.bairroNome ? ` · ${pedido.bairroNome}` : ''}
                            </span>
                          )}

                          {pedido.tipo === 'mesa' && pedido.mesa ? (
                            <span>Mesa {pedido.mesa}</span>
                          ) : null}

                          <span>{PAGAMENTO[pedido.pagamento] || pedido.pagamento}</span>
                        </p>

                        {pedido.observacao && (
                          <p className="historico__info historico__info--obs">
                            Observação do cliente: {pedido.observacao}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          {historico.length < totalHistorico && (
            <button
              className="historico__mais"
              type="button"
              disabled={carregandoMais}
              onClick={() =>
                carregarHistorico({ pagina: paginaHistorico + 1, acumular: true })
              }
            >
              {carregandoMais ? 'Carregando…' : 'Carregar mais'}
            </button>
          )}
        </section>
      )}

      {!carregando && !historicoAtivo && situacao === 'andamento' && (
        <>
          {/* Desktop: uma prateleira por etapa do fluxo, com arrastar e soltar.
              A grade usa a quantidade real de etapas: loja com 4 etapas não
              deixa um quinto vão vazio à direita. */}
          <div
            className="tabuleiro__quadro"
            style={{ gridTemplateColumns: `repeat(${colunasAtivas.length}, minmax(0, 1fr))` }}
          >
            {colunasAtivas.map((coluna) => {
              const cartoes = visiveis.filter(
                (pedido) => colunaDoPedido(pedido, colunas).status === coluna.status,
              )
              const arrastado = pedidos.find((pedido) => pedido._id === arrastandoId)
              const aceita = arrastado ? podeAvancarPara(arrastado, coluna.status) : false

              const classeAlvo =
                colunaAlvo === coluna.status
                  ? aceita
                    ? 'prateleira--alvo'
                    : 'prateleira--bloqueada'
                  : ''

              return (
                <section
                  className={`prateleira prateleira--${coluna.status} ${classeAlvo}`}
                  key={coluna.status}
                  data-status={coluna.status}
                  style={{ '--cor-coluna': coluna.cor }}
                  onDragOver={(e) => {
                    if (!arrastandoId) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = aceita ? 'move' : 'none'
                    setColunaAlvo(coluna.status)
                  }}
                  onDragLeave={(e) => {
                    // Só limpa quando o ponteiro sai da coluna de verdade.
                    if (e.currentTarget.contains(e.relatedTarget)) return
                    setColunaAlvo(null)
                  }}
                  onDrop={(e) => soltarNaColuna(e, coluna.status)}
                >
                  <header className="prateleira__topo">
                    <span className="prateleira__ponto" aria-hidden="true" />
                    <h2 className="prateleira__nome">{coluna.titulo}</h2>
                    <span className="prateleira__contagem">{cartoes.length}</span>
                  </header>

                  <div className="prateleira__corpo">
                    {cartoes.length === 0 && !erro && (
                      <p className="prateleira__vazio">
                        {filtrando ? 'Nenhum pedido com esse filtro' : 'Nenhum pedido'}
                      </p>
                    )}

                    {cartoes.map((pedido) => ficha(pedido, coluna))}
                  </div>
                </section>
              )
            })}
          </div>

          {/* Celular: uma etapa por vez, escolhida nas abas. Sem nenhum
              pedido no quadro a classe --vazio esconde as abas e a coluna
              vazia para o cartão de aviso ser o único estado vazio. */}
          <div
            className={`tabuleiro__movel ${
              noQuadro.length === 0 ? 'tabuleiro__movel--vazio' : ''
            }`}
          >
            <div className="tabuleiro__abas" role="tablist" aria-label="Etapas do pedido">
              {colunasAtivas.map((coluna) => {
                const total = totalDa(coluna.status)

                return (
                  <button
                    key={coluna.status}
                    type="button"
                    role="tab"
                    aria-selected={abaAtiva === coluna.status}
                    className={`tabuleiro__aba ${
                      abaAtiva === coluna.status ? 'tabuleiro__aba--ativa' : ''
                    }`}
                    style={{ '--cor-coluna': coluna.cor }}
                    onClick={() => setAbaEscolhida(coluna.status)}
                  >
                    {coluna.curto}
                    <span className="tabuleiro__aba-contagem">{total}</span>
                  </button>
                )
              })}
            </div>

            <section
              className={`prateleira prateleira--${colunaAtiva.status}`}
              style={{ '--cor-coluna': colunaAtiva.cor }}
            >
              <header className="prateleira__topo">
                <span className="prateleira__ponto" aria-hidden="true" />
                <h2 className="prateleira__nome">{colunaAtiva.titulo}</h2>
                <span className="prateleira__contagem">{totalDa(colunaAtiva.status)}</span>
              </header>

              <div className="prateleira__corpo">
                {totalDa(colunaAtiva.status) === 0 && !erro && (
                  <p className="prateleira__vazio">
                    {filtrando
                      ? 'Nenhum pedido com esse filtro'
                      : `Nenhum pedido em “${colunaAtiva.titulo.toLowerCase()}”`}
                  </p>
                )}

                {visiveis
                  .filter((pedido) => colunaDoPedido(pedido, colunas).status === colunaAtiva.status)
                  .map((pedido) => ficha(pedido, colunaAtiva))}
              </div>
            </section>
          </div>

          {!erro && noQuadro.length === 0 && (
            <section className="tabuleiro__aviso">
              <p className="tabuleiro__aviso-titulo">Nenhum pedido em andamento</p>
              <p className="tabuleiro__aviso-texto">
                Quando um cliente fechar um pedido, ele aparece aqui na hora. Pedido de outro dia
                fica em “Ver histórico completo”.
              </p>
            </section>
          )}
        </>
      )}

      {!carregando && !historicoAtivo && situacao !== 'andamento' && (
        <section className="tabuleiro__resultado" aria-label="Pedidos por situação">
          <header className="tabuleiro__resultado-topo">
            <h2 className="tabuleiro__resultado-titulo">
              {situacao === 'concluidos' ? 'Concluídos hoje' : 'Cancelados hoje'}
            </h2>

            <span className="tabuleiro__resultado-contagem">
              {situacao === 'concluidos' ? visiveisConcluidos.length : visiveisCancelados.length}
            </span>

            <Link className="tabuleiro__historico-link" to="/admin/pedidos/todos">
              Ver histórico completo
            </Link>
          </header>

          {(situacao === 'concluidos' ? visiveisConcluidos : visiveisCancelados).length === 0 ? (
            <p className="painel-vazio">
              {situacao === 'concluidos'
                ? 'Nenhum pedido concluído com esse filtro.'
                : 'Nenhum pedido cancelado com esse filtro.'}
            </p>
          ) : (
            <div className="tabuleiro__grade">
              {(situacao === 'concluidos' ? visiveisConcluidos : visiveisCancelados).map((pedido) =>
                ficha(pedido, null),
              )}
            </div>
          )}
        </section>
      )}

      {editando && (
        <EditarPedido
          pedido={editando}
          produtos={produtos || []}
          bairros={bairros}
          salvando={salvandoEdicao}
          erro={erroEdicao}
          onFechar={() => {
            if (salvandoEdicao) return

            setEditando(null)
            setErroEdicao('')
          }}
          onSalvar={salvarEdicao}
        />
      )}

      {criando && (
        <CriarPedido
          produtos={produtos || []}
          bairros={bairros}
          salvando={salvandoCriacao}
          erro={erroCriacao}
          onFechar={() => {
            if (salvandoCriacao) return

            setCriando(false)
            setErroCriacao('')
          }}
          onSalvar={salvarCriacao}
        />
      )}
    </div>
  )
}
