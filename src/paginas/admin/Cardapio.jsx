import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import DialogoExcluir from '../../componentes/admin/cardapio/DialogoExcluir.jsx'
import Interruptor from '../../componentes/admin/cardapio/Interruptor.jsx'
import MenuAcoes from '../../componentes/admin/cardapio/MenuAcoes.jsx'
import ModalCategoria from '../../componentes/admin/cardapio/ModalCategoria.jsx'
import ModalProduto from '../../componentes/admin/cardapio/ModalProduto.jsx'
import {
  IconeAlca,
  IconeBusca,
  IconeCardapio,
  IconeCheck,
  IconeEstrela,
  IconeExterno,
  IconeFechar,
  IconeFoto,
  IconeLapis,
  IconeLixeira,
  IconeMais,
  IconePausa,
  IconeSetaBaixo,
  IconeSetaCima,
} from '../../componentes/admin/cardapio/icones.jsx'
import { cardapio as servicoCardapio } from '../../servicos/cardapio.js'
import { formatarDinheiro, precoEfetivo } from '../../utils/dinheiro.js'
import './Cardapio.css'

/*
 * Cardápio — design v2 do Figma.
 *
 * Uma tela só para itens e categorias:
 * - busca, status (Todos / Disponíveis / Indisponíveis) e chips de categoria
 *   vivem na URL (`?busca=&status=&categoria=`), então o F5 e o botão voltar
 *   mantêm o filtro;
 * - o chip "Destaques" tem endereço próprio (/admin/cardapio/destaques) para
 *   a lateral acompanhar; os outros chips voltam para /admin/cardapio/itens;
 * - no desktop cada categoria é um grupo com cabeçalho e linhas de 88px,
 *   arrastáveis para reordenar. No tablet viram cartões em duas colunas e no
 *   celular cartões horizontais em uma coluna. Em telas sem mouse (ou por
 *   acessibilidade) a ordem muda pelo menu "…" (Mover para cima/baixo);
 * - os interruptores (disponível, destaque, categoria visível) são otimistas:
 *   a tela responde na hora e volta ao estado anterior se a API recusar.
 */

const STATUS = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'disponiveis', rotulo: 'Disponíveis' },
  { valor: 'indisponiveis', rotulo: 'Indisponíveis' },
]

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function plural(quantidade, singular, pluralTexto) {
  return `${quantidade} ${quantidade === 1 ? singular : pluralTexto}`
}

function descreverCategoria(total, disponiveis) {
  return `${plural(total, 'item', 'itens')} · ${plural(disponiveis, 'disponível', 'disponíveis')}`
}

// Tira o item arrastado da lista e o recoloca antes ou depois do alvo.
function moverNaLista(ids, idArrastado, idAlvo, posicao) {
  const semArrastado = ids.filter((id) => id !== idArrastado)

  if (!semArrastado.includes(idAlvo)) return ids

  const indiceAlvo = semArrastado.indexOf(idAlvo)
  const destino = posicao === 'depois' ? indiceAlvo + 1 : indiceAlvo

  return [...semArrastado.slice(0, destino), idArrastado, ...semArrastado.slice(destino)]
}

function descreverQuantidade(produtos, disponiveis) {
  return `${plural(produtos, 'item', 'itens')} · ${plural(disponiveis, 'disponível', 'disponíveis')}`
}

/* ---------- Selos do produto (destaque / indisponível) ---------- */

function Selos({ produto }) {
  if (!produto.destaque && produto.disponivel) return null

  return (
    <>
      {produto.destaque && (
        <span className="cardapio-selo cardapio-selo--destaque">
          <IconeEstrela tamanho={8} />
          Em destaque
        </span>
      )}
      {!produto.disponivel && (
        <span className="cardapio-selo cardapio-selo--indisponivel">Indisponível</span>
      )}
    </>
  )
}

/* ---------- Linha (desktop) / cartão (tablet e celular) do produto ---------- */

function ItemProduto({
  produto,
  podeSubir,
  podeDescer,
  pendente,
  arrastavel,
  arrastando,
  sobre,
  aoEditar,
  aoAlternarDisponivel,
  aoMover,
  aoExcluir,
  aoArrastarInicio,
  aoArrastarFim,
  aoArrastarSobre,
  aoSoltar,
}) {
  const [fotoFalhou, setFotoFalhou] = useState(false)

  const preco = precoEfetivo(produto)
  const temPromocao = preco < produto.preco
  const indisponivel = !produto.disponivel
  const temFoto = Boolean(produto.imagem) && !fotoFalhou

  const arrastandoEste = arrastando?.tipo === 'produto' && arrastando.id === produto._id
  const posicaoSobre =
    sobre?.tipo === 'produto' && sobre.id === produto._id ? sobre.posicao : ''

  const menu = [
    {
      rotulo: 'Editar',
      icone: <IconeLapis tamanho={15} />,
      aoClicar: () => aoEditar(produto),
    },
    {
      rotulo: indisponivel ? 'Disponibilizar' : 'Pausar',
      icone: indisponivel ? <IconeCheck tamanho={15} /> : <IconePausa tamanho={15} />,
      aoClicar: () => aoAlternarDisponivel(produto),
    },
    {
      rotulo: 'Mover para cima',
      icone: <IconeSetaCima tamanho={15} />,
      desabilitado: !podeSubir,
      aoClicar: () => aoMover(produto, -1),
    },
    {
      rotulo: 'Mover para baixo',
      icone: <IconeSetaBaixo tamanho={15} />,
      desabilitado: !podeDescer,
      aoClicar: () => aoMover(produto, 1),
    },
    { divisor: true },
    {
      rotulo: 'Excluir',
      icone: <IconeLixeira tamanho={15} />,
      perigo: true,
      aoClicar: () => aoExcluir(produto),
    },
  ]

  return (
    <li
      className={`cardapio-item ${arrastandoEste ? 'cardapio-item--arrastando' : ''}`.trim()}
      data-sobre={posicaoSobre || undefined}
      draggable={arrastavel}
      onDragStart={(evento) => aoArrastarInicio(evento, produto)}
      onDragEnd={aoArrastarFim}
      onDragOver={(evento) => aoArrastarSobre(evento, produto)}
      onDrop={(evento) => aoSoltar(evento, produto)}
    >
      <span className="cardapio-item__alca" aria-hidden="true" title="Arraste para reordenar">
        <IconeAlca />
      </span>

      <span className="cardapio-item__foto">
        {temFoto ? (
          <img
            src={produto.imagem}
            alt=""
            loading="lazy"
            draggable={false}
            onError={() => setFotoFalhou(true)}
          />
        ) : (
          <IconeFoto tamanho={22} />
        )}
      </span>

      <div className="cardapio-item__info">
        <h4 className="cardapio-item__nome">{produto.nome}</h4>
        {produto.descricao && <p className="cardapio-item__desc">{produto.descricao}</p>}
        <span className="cardapio-item__selos cardapio-item__selos--desktop">
          <Selos produto={produto} />
        </span>
      </div>

      <div className="cardapio-item__preco">
        <span className="cardapio-item__preco-atual">{formatarDinheiro(preco)}</span>
        {temPromocao && (
          <s className="cardapio-item__preco-antigo">{formatarDinheiro(produto.preco)}</s>
        )}
        <span className="cardapio-item__selos cardapio-item__selos--compacto">
          <Selos produto={produto} />
        </span>
      </div>

      <div className="cardapio-item__rodape">
        <Interruptor
          ligado={produto.disponivel}
          onAlternar={() => aoAlternarDisponivel(produto)}
          rotulo={
            indisponivel
              ? `Disponibilizar ${produto.nome} no cardápio`
              : `Pausar ${produto.nome} no cardápio`
          }
          desabilitado={pendente}
        />

        <span className="cardapio-item__estado">{indisponivel ? 'Indisponível' : 'Disponível'}</span>
      </div>

      {/* No celular esta coluna fica na lateral direita do cartão, centralizada. */}
      <div className="cardapio-item__acoes">
        <button
          className="cardapio-icone"
          type="button"
          onClick={() => aoEditar(produto)}
          aria-label={`Editar ${produto.nome}`}
          title="Editar"
        >
          <IconeLapis tamanho={15} />
        </button>

        <MenuAcoes rotulo={`Mais ações para ${produto.nome}`} itens={menu} />
      </div>
    </li>
  )
}

/* ---------- Página ---------- */

export default function Cardapio() {
  const { linkLoja } = useOutletContext() || {}
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [parametros, setParametros] = useSearchParams()

  const [categorias, setCategorias] = useState([])
  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [retorno, setRetorno] = useState(null)
  const [pendentes, setPendentes] = useState({})

  const [modalProduto, setModalProduto] = useState(null)
  const [modalCategoria, setModalCategoria] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  const [arrastavel, setArrastavel] = useState(false)
  const [arrastando, setArrastando] = useState(null)
  const [sobre, setSobre] = useState(null)
  const ordemEmCurso = useRef(false)

  /* ---------- Filtros na URL ---------- */

  const naRotaDestaques = pathname.replace(/\/+$/, '').endsWith('/destaques')
  const busca = parametros.get('busca') || ''
  const statusBruto = parametros.get('status')
  const status = STATUS.some((opcao) => opcao.valor === statusBruto && opcao.valor !== 'todos')
    ? statusBruto
    : 'todos'
  const categoriaParam = parametros.get('categoria')
  const categoriaPedida = categoriaParam || (naRotaDestaques ? 'destaques' : 'todos')
  const filtroCategoria =
    categoriaPedida === 'destaques' ||
    categoriaPedida === 'todos' ||
    categorias.some((categoria) => categoria._id === categoriaPedida)
      ? categoriaPedida
      : 'todos'

  const atualizarParametro = useCallback(
    (chave, valor) => {
      setParametros(
        (atual) => {
          const proximos = new URLSearchParams(atual)
          if (valor === null || valor === undefined || valor === '') proximos.delete(chave)
          else proximos.set(chave, valor)
          return proximos
        },
        { replace: true },
      )
    },
    [setParametros],
  )

  // Chips: Destaques mora em /destaques; os outros filtros em /itens. Busca e
  // status atuais viajam junto para o filtro não se perder na troca de chip.
  function irParaFiltro(valor) {
    const base = valor === 'destaques' ? '/admin/cardapio/destaques' : '/admin/cardapio/itens'
    const proximos = new URLSearchParams(parametros)

    if (valor === 'todos' || valor === 'destaques') proximos.delete('categoria')
    else proximos.set('categoria', valor)

    const consulta = proximos.toString()
    navigate(consulta ? `${base}?${consulta}` : base)
  }

  function limparFiltros() {
    navigate('/admin/cardapio/itens')
  }

  /* ---------- Mensagens ---------- */

  function avisarOk(texto) {
    setRetorno({ tipo: 'ok', texto })
  }

  function avisarErro(texto) {
    setRetorno({ tipo: 'erro', texto: texto || 'Não foi possível concluir a ação.' })
  }

  useEffect(() => {
    if (!retorno) return undefined
    const tempo = setTimeout(() => setRetorno(null), retorno.tipo === 'erro' ? 7000 : 4500)
    return () => clearTimeout(tempo)
  }, [retorno])

  /* ---------- Carga ---------- */

  const carregar = useCallback(async () => {
    setCarregando(true)

    try {
      const [dadosCategorias, dadosProdutos] = await Promise.all([
        servicoCardapio.listarCategorias(),
        servicoCardapio.listarProdutos(),
      ])
      setCategorias(dadosCategorias.categorias)
      setProdutos(dadosProdutos.produtos)
      setErroCarga('')
    } catch (erro) {
      setErroCarga(erro.message || 'Não foi possível carregar o cardápio.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  // Arrastar com o mouse só em aparelhos de ponteiro fino: no toque o gesto
  // vertical é rolagem da página. Lá a ordem muda pelo menu "…".
  useEffect(() => {
    const consulta = window.matchMedia('(hover: hover) and (pointer: fine)')
    const aplicar = () => setArrastavel(consulta.matches)
    aplicar()
    consulta.addEventListener?.('change', aplicar)
    return () => consulta.removeEventListener?.('change', aplicar)
  }, [])

  /* ---------- Dados derivados ---------- */

  const carregandoInicial = carregando && categorias.length === 0 && produtos.length === 0

  const porCategoria = new Map(categorias.map((categoria) => [categoria._id, []]))
  produtos.forEach((produto) => {
    if (porCategoria.has(produto.categoriaId)) porCategoria.get(produto.categoriaId).push(produto)
  })

  const termo = normalizar(busca)
  const correspondeBusca = (produto) =>
    !termo || normalizar(`${produto.nome} ${produto.descricao || ''}`).includes(termo)
  const correspondeStatus = (produto) =>
    status === 'todos' ||
    (status === 'disponiveis' ? produto.disponivel : !produto.disponivel)
  const correspondeCategoria = (produto) =>
    filtroCategoria === 'todos' ||
    (filtroCategoria === 'destaques' ? produto.destaque : produto.categoriaId === filtroCategoria)

  const baseChips = produtos.filter(
    (produto) => correspondeBusca(produto) && correspondeStatus(produto),
  )
  const contagemChips = {
    todos: baseChips.length,
    destaques: baseChips.filter((produto) => produto.destaque).length,
    porCategoria: new Map(
      categorias.map((categoria) => [
        categoria._id,
        baseChips.filter((produto) => produto.categoriaId === categoria._id).length,
      ]),
    ),
  }

  const baseStatus = produtos.filter(
    (produto) => correspondeBusca(produto) && correspondeCategoria(produto),
  )
  const disponiveisStatus = baseStatus.filter((produto) => produto.disponivel).length
  const contagemStatus = {
    todos: baseStatus.length,
    disponiveis: disponiveisStatus,
    indisponiveis: baseStatus.length - disponiveisStatus,
  }

  const temFiltroAtivo = Boolean(termo) || status !== 'todos' || filtroCategoria !== 'todos'
  const existeDestaque = produtos.some((produto) => produto.destaque)

  const grupos = []
  categorias.forEach((categoria) => {
    if (
      filtroCategoria !== 'todos' &&
      filtroCategoria !== 'destaques' &&
      categoria._id !== filtroCategoria
    ) {
      return
    }

    const todos = porCategoria.get(categoria._id) || []
    const itens = todos.filter(
      (produto) =>
        correspondeBusca(produto) && correspondeStatus(produto) && correspondeCategoria(produto),
    )

    if (temFiltroAtivo && itens.length === 0) return

    grupos.push({ categoria, itens, total: todos.length, disponiveis: todos.filter((p) => p.disponivel).length })
  })

  // Limpa o indicador de "arrastando" se a lista mudar por baixo (ex.: filtro).
  useEffect(() => {
    setSobre(null)
  }, [busca, status, filtroCategoria])

  /* ---------- Interruptores otimistas ---------- */

  function marcarPendente(chave, ativo) {
    setPendentes((atual) => {
      const proximo = { ...atual }
      if (ativo) proximo[chave] = true
      else delete proximo[chave]
      return proximo
    })
  }

  async function alternarDisponivel(produto) {
    const chave = `produto:${produto._id}`
    if (pendentes[chave]) return

    const alvo = !produto.disponivel
    setRetorno(null)
    setProdutos((atual) =>
      atual.map((item) => (item._id === produto._id ? { ...item, disponivel: alvo } : item)),
    )
    marcarPendente(chave, true)

    try {
      await servicoCardapio.atualizarProduto(produto._id, { disponivel: alvo })
    } catch (erro) {
      setProdutos((atual) =>
        atual.map((item) =>
          item._id === produto._id ? { ...item, disponivel: produto.disponivel } : item,
        ),
      )
      avisarErro(erro.message)
    } finally {
      marcarPendente(chave, false)
    }
  }

  async function alternarCategoria(categoria) {
    const chave = `categoria:${categoria._id}`
    if (pendentes[chave]) return

    const alvo = categoria.ativa === false
    setRetorno(null)
    setCategorias((atual) =>
      atual.map((item) => (item._id === categoria._id ? { ...item, ativa: alvo } : item)),
    )
    marcarPendente(chave, true)

    try {
      await servicoCardapio.atualizarCategoria(categoria._id, { ativa: alvo })
    } catch (erro) {
      setCategorias((atual) =>
        atual.map((item) =>
          item._id === categoria._id ? { ...item, ativa: categoria.ativa !== false } : item,
        ),
      )
      avisarErro(erro.message)
    } finally {
      marcarPendente(chave, false)
    }
  }

  /* ---------- Reordenar (arrastar e menu Mover para cima/baixo) ---------- */

  function aplicarOrdemCategorias(idsNovos) {
    if (ordemEmCurso.current) return

    const snapshot = categorias
    const porId = new Map(snapshot.map((categoria) => [categoria._id, categoria]))
    if (!idsNovos.every((id) => porId.has(id))) return

    ordemEmCurso.current = true
    setCategorias(idsNovos.map((id) => porId.get(id)))

    servicoCardapio
      .reordenarCategorias(idsNovos)
      .then((resposta) => {
        setCategorias(resposta.categorias)
      })
      .catch((erro) => {
        setCategorias(snapshot)
        avisarErro(erro.message || 'Não foi possível salvar a ordem das categorias.')
      })
      .finally(() => {
        ordemEmCurso.current = false
      })
  }

  function aplicarOrdemProdutos(categoriaId, idsNovos) {
    if (ordemEmCurso.current) return

    const snapshot = produtos
    const porId = new Map(snapshot.map((produto) => [produto._id, produto]))
    if (!idsNovos.every((id) => porId.has(id))) return

    let indice = 0
    const otimista = snapshot.map((produto) =>
      produto.categoriaId === categoriaId ? porId.get(idsNovos[indice++]) : produto,
    )

    ordemEmCurso.current = true
    setProdutos(otimista)

    servicoCardapio
      .reordenarProdutos(categoriaId, idsNovos)
      .then((resposta) => {
        setProdutos((atual) => [
          ...atual.filter((produto) => produto.categoriaId !== categoriaId),
          ...resposta.produtos,
        ])
      })
      .catch((erro) => {
        setProdutos(snapshot)
        avisarErro(erro.message || 'Não foi possível salvar a ordem dos itens.')
      })
      .finally(() => {
        ordemEmCurso.current = false
      })
  }

  function moverCategoria(categoria, direcao) {
    const ids = categorias.map((item) => item._id)
    const indice = ids.indexOf(categoria._id)
    const destino = indice + direcao

    if (indice < 0 || destino < 0 || destino >= ids.length) return

    const novos = [...ids]
    ;[novos[indice], novos[destino]] = [novos[destino], novos[indice]]
    aplicarOrdemCategorias(novos)
  }

  function moverProduto(produto, direcao) {
    const ids = (porCategoria.get(produto.categoriaId) || []).map((item) => item._id)
    const indice = ids.indexOf(produto._id)
    const destino = indice + direcao

    if (indice < 0 || destino < 0 || destino >= ids.length) return

    const novos = [...ids]
    ;[novos[indice], novos[destino]] = [novos[destino], novos[indice]]
    aplicarOrdemProdutos(produto.categoriaId, novos)
  }

  /* ---------- Arrastar e soltar ---------- */

  function iniciarArrastoCategoria(evento, categoria) {
    if (!arrastavel || categorias.length < 2) return

    evento.dataTransfer.effectAllowed = 'move'
    evento.dataTransfer.setData('text/plain', categoria._id)
    setSobre(null)
    setArrastando({ tipo: 'categoria', id: categoria._id })
  }

  function iniciarArrastoProduto(evento, produto) {
    if (!arrastavel) return

    evento.stopPropagation()
    evento.dataTransfer.effectAllowed = 'move'
    evento.dataTransfer.setData('text/plain', produto._id)
    setSobre(null)
    setArrastando({ tipo: 'produto', id: produto._id, categoriaId: produto.categoriaId })
  }

  function terminarArrasto() {
    setArrastando(null)
    setSobre(null)
  }

  function posicaoNoAlvo(evento) {
    const caixa = evento.currentTarget.getBoundingClientRect()
    return evento.clientY < caixa.top + caixa.height / 2 ? 'antes' : 'depois'
  }

  function sobreCategoria(evento, categoria) {
    if (arrastando?.tipo !== 'categoria' || arrastando.id === categoria._id) return

    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'move'

    const posicao = posicaoNoAlvo(evento)
    setSobre((atual) =>
      atual?.tipo === 'categoria' && atual.id === categoria._id && atual.posicao === posicao
        ? atual
        : { tipo: 'categoria', id: categoria._id, posicao },
    )
  }

  function soltarCategoria(evento, categoria) {
    if (arrastando?.tipo !== 'categoria' || arrastando.id === categoria._id) {
      setSobre(null)
      return
    }

    evento.preventDefault()

    const posicao = posicaoNoAlvo(evento)
    const idArrastado = arrastando.id

    terminarArrasto()

    const ids = categorias.map((item) => item._id)
    const novos = moverNaLista(ids, idArrastado, categoria._id, posicao)

    if (novos.join('|') !== ids.join('|')) aplicarOrdemCategorias(novos)
  }

  function sobreProduto(evento, produto) {
    if (
      arrastando?.tipo !== 'produto' ||
      arrastando.categoriaId !== produto.categoriaId ||
      arrastando.id === produto._id
    ) {
      return
    }

    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'move'

    const posicao = posicaoNoAlvo(evento)
    setSobre((atual) =>
      atual?.tipo === 'produto' && atual.id === produto._id && atual.posicao === posicao
        ? atual
        : { tipo: 'produto', id: produto._id, posicao },
    )
  }

  function soltarProduto(evento, produto) {
    if (
      arrastando?.tipo !== 'produto' ||
      arrastando.categoriaId !== produto.categoriaId ||
      arrastando.id === produto._id
    ) {
      setSobre(null)
      return
    }

    evento.preventDefault()

    const posicao = posicaoNoAlvo(evento)
    const { id: idArrastado, categoriaId } = arrastando

    terminarArrasto()

    const ids = (porCategoria.get(categoriaId) || []).map((item) => item._id)
    const novos = moverNaLista(ids, idArrastado, produto._id, posicao)

    if (novos.join('|') !== ids.join('|')) aplicarOrdemProdutos(categoriaId, novos)
  }

  /* ---------- Abrir modais e excluir ---------- */

  function abrirNovoProduto() {
    if (categorias.length === 0) {
      setModalCategoria({ categoria: null })
      avisarOk('Crie uma categoria antes de cadastrar o primeiro produto.')
      return
    }

    const categoriaInicial =
      filtroCategoria !== 'todos' && filtroCategoria !== 'destaques'
        ? filtroCategoria
        : categorias[0]._id

    setModalProduto({ produto: null, categoriaId: categoriaInicial })
  }

  async function salvarProduto(dados, id) {
    if (id) {
      const anterior = produtos.find((produto) => produto._id === id)
      const resposta = await servicoCardapio.atualizarProduto(id, dados)
      const produto = resposta.produto

      // Mudou de categoria: entra no fim da categoria nova (ordem 1..n) para
      // não herdar a posição antiga.
      if (anterior && anterior.categoriaId !== produto.categoriaId) {
        const ids = [
          ...(porCategoria.get(produto.categoriaId) || []).map((item) => item._id),
          produto._id,
        ]

        try {
          const ordem = await servicoCardapio.reordenarProdutos(produto.categoriaId, ids)
          const idsNovos = new Set(ordem.produtos.map((item) => item._id))
          setProdutos((atual) => [
            ...atual.filter((item) => item._id !== id && !idsNovos.has(item._id)),
            ...ordem.produtos,
          ])
        } catch {
          setProdutos((atual) =>
            atual.map((item) => (item._id === id ? produto : item)),
          )
        }
      } else {
        setProdutos((atual) => atual.map((item) => (item._id === id ? produto : item)))
      }

      setModalProduto(null)
      avisarOk('Produto atualizado.')
      return produto
    }

    const resposta = await servicoCardapio.criarProduto(dados)
    setProdutos((atual) => [...atual, resposta.produto])
    setModalProduto(null)
    avisarOk('Produto criado.')
    return resposta.produto
  }

  async function salvarCategoria(dados, id) {
    if (id) {
      const resposta = await servicoCardapio.atualizarCategoria(id, dados)
      setCategorias((atual) =>
        atual.map((categoria) => (categoria._id === id ? resposta.categoria : categoria)),
      )
      setModalCategoria(null)
      avisarOk('Categoria atualizada.')
      return resposta.categoria
    }

    const resposta = await servicoCardapio.criarCategoria(dados)
    setCategorias((atual) => [...atual, resposta.categoria])
    setModalCategoria(null)
    avisarOk('Categoria criada.')
    return resposta.categoria
  }

  async function confirmarExclusao() {
    if (!excluindo) return

    const { tipo, item } = excluindo

    if (tipo === 'produto') {
      await servicoCardapio.removerProduto(item._id)
      setProdutos((atual) => atual.filter((produto) => produto._id !== item._id))
      setExcluindo(null)
      avisarOk(`Produto “${item.nome}” excluído.`)
      return
    }

    await servicoCardapio.removerCategoria(item._id)
    setCategorias((atual) => atual.filter((categoria) => categoria._id !== item._id))
    setExcluindo(null)

    if (filtroCategoria === item._id) {
      const base = naRotaDestaques ? '/admin/cardapio/destaques' : '/admin/cardapio/itens'
      const proximos = new URLSearchParams(parametros)
      proximos.delete('categoria')
      const consulta = proximos.toString()
      navigate(consulta ? `${base}?${consulta}` : base, { replace: true })
    }

    avisarOk(`Categoria “${item.nome}” excluída.`)
  }

  /* ---------- Textos de apoio ---------- */

  const totalDisponiveis = produtos.filter((produto) => produto.disponivel).length
  const resumoGeral = descreverQuantidade(produtos.length, totalDisponiveis)

  const excluindoComBloqueio = (() => {
    if (!excluindo || excluindo.tipo !== 'categoria') return ''

    const quantidade = (porCategoria.get(excluindo.item._id) || []).length
    if (quantidade === 0) return ''

    return `A categoria “${excluindo.item.nome}” tem ${plural(quantidade, 'item', 'itens')}. Mova ou apague os itens antes de excluir a categoria.`
  })()

  function estadoVazio() {
    if (categorias.length === 0) {
      return {
        icone: <IconeCardapio tamanho={22} />,
        titulo: 'Seu cardápio ainda está vazio',
        texto:
          'Comece criando uma categoria (Pizzas, Bebidas, Sobremesas…) e depois adicione os produtos a ela.',
        rotuloAcao: 'Nova categoria',
        acao: () => setModalCategoria({ categoria: null }),
      }
    }

    if (filtroCategoria === 'destaques' && !existeDestaque) {
      return {
        icone: <IconeEstrela tamanho={20} />,
        titulo: 'Nenhum item em destaque ainda',
        texto:
          'Abra um produto e ative “Mostrar em destaques” para ele sair no topo do cardápio público.',
        rotuloAcao: 'Ver todos os itens',
        acao: () => irParaFiltro('todos'),
      }
    }

    return {
      icone: <IconeBusca tamanho={20} />,
      titulo: 'Nenhum produto encontrado',
      texto: termo
        ? `Não achamos nada para “${busca.trim()}”. Tente outro termo ou limpe os filtros.`
        : 'Nenhum produto combina com os filtros escolhidos. Limpe os filtros para ver o cardápio inteiro.',
      rotuloAcao: 'Limpar filtros',
      acao: limparFiltros,
    }
  }

  const vazio = estadoVazio()

  return (
    <div className="cardapio">
      <header className="cardapio__topo">
        <div className="cardapio__titulo-bloco">
          <h1 className="cardapio__titulo">Cardápio</h1>
          <p className="cardapio__subtitulo cardapio__subtitulo--frase">
            Ative, destaque e organize os itens e categorias do cardápio público.
          </p>
          <p className="cardapio__subtitulo cardapio__subtitulo--contagem">{resumoGeral}</p>
        </div>

        <div className="cardapio__acoes-topo">
          {linkLoja && (
            <a
              className="cardapio__botao cardapio__botao--claro cardapio__ver-loja"
              href={linkLoja}
              target="_blank"
              rel="noopener noreferrer"
            >
              <IconeExterno tamanho={13} />
              Ver cardápio público
            </a>
          )}

          <button
            className="cardapio__botao cardapio__botao--laranja"
            type="button"
            onClick={abrirNovoProduto}
          >
            <IconeMais tamanho={12} />
            Novo produto
          </button>
        </div>
      </header>

      <div className="cardapio__filtros">
        <label className="cardapio-busca">
          <IconeBusca tamanho={14} className="cardapio-busca__icone" />
          <input
            type="search"
            value={busca}
            onChange={(evento) => atualizarParametro('busca', evento.target.value)}
            placeholder="Buscar produto no cardápio"
            aria-label="Buscar produto no cardápio"
            autoComplete="off"
          />
        </label>

        <div className="cardapio-status" role="group" aria-label="Filtrar por disponibilidade">
          {STATUS.map((opcao) => {
            const ativa = status === opcao.valor

            return (
              <button
                key={opcao.valor}
                className={`cardapio-status__botao ${
                  ativa ? 'cardapio-status__botao--ativo' : ''
                }`}
                type="button"
                aria-pressed={ativa}
                onClick={() => atualizarParametro('status', opcao.valor === 'todos' ? null : opcao.valor)}
              >
                {opcao.rotulo}
                <span className="cardapio-status__contagem">{contagemStatus[opcao.valor]}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="cardapio-chips" role="group" aria-label="Filtrar por categoria">
        <button
          className={`cardapio-chip cardapio-chip--todos ${
            filtroCategoria === 'todos' ? 'cardapio-chip--ativo' : ''
          }`}
          type="button"
          aria-pressed={filtroCategoria === 'todos'}
          onClick={() => irParaFiltro('todos')}
        >
          Todos
          <span className="cardapio-chip__contagem">{contagemChips.todos}</span>
        </button>

        {categorias.map((categoria) => {
          const ativo = filtroCategoria === categoria._id

          return (
            <button
              key={categoria._id}
              className={`cardapio-chip cardapio-chip--categoria ${
                ativo ? 'cardapio-chip--ativo' : ''
              }`}
              type="button"
              aria-pressed={ativo}
              onClick={() => irParaFiltro(categoria._id)}
            >
              {categoria.nome}
              <span className="cardapio-chip__contagem">
                {contagemChips.porCategoria.get(categoria._id) || 0}
              </span>
            </button>
          )
        })}

        <button
          className={`cardapio-chip cardapio-chip--destaques ${
            filtroCategoria === 'destaques' ? 'cardapio-chip--ativo' : ''
          }`}
          type="button"
          aria-pressed={filtroCategoria === 'destaques'}
          onClick={() => irParaFiltro('destaques')}
        >
          <IconeEstrela tamanho={12} className="cardapio-chip__estrela" />
          Destaques
          <span className="cardapio-chip__contagem">{contagemChips.destaques}</span>
        </button>

        <button
          className="cardapio-chip cardapio-chip--nova"
          type="button"
          onClick={() => setModalCategoria({ categoria: null })}
          aria-label="Nova categoria"
          title="Nova categoria"
        >
          <IconeMais tamanho={11} />
          <span className="cardapio-chip__nova-texto">Nova categoria</span>
        </button>
      </div>

      {erroCarga && (
        <div className="cardapio-retorno cardapio-retorno--erro" role="alert">
          <span>{erroCarga}</span>
          <button className="cardapio-retorno__acao" type="button" onClick={carregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {carregandoInicial && (
        <>
          <div className="cardapio-esqueleto" aria-hidden="true">
            <span className="cardapio-esqueleto__cabecalho" />
            <span />
            <span />
            <span />
            <span />
          </div>
          <p className="cardapio-so-leitor" role="status">
            Carregando cardápio…
          </p>
        </>
      )}

      {!carregandoInicial && !erroCarga && grupos.length > 0 && (
        <div className={`cardapio-lista ${arrastando ? 'cardapio-lista--arrastando' : ''}`.trim()}>
          {grupos.map(({ categoria, itens, total, disponiveis }) => {
            const indiceCategoria = categorias.findIndex((item) => item._id === categoria._id)
            const arrastandoCategoria =
              arrastando?.tipo === 'categoria' && arrastando.id === categoria._id
            const posicaoSobreCategoria =
              sobre?.tipo === 'categoria' && sobre.id === categoria._id ? sobre.posicao : ''
            const visivel = categoria.ativa !== false
            const chavePendente = `categoria:${categoria._id}`

            const menuCategoria = [
              {
                rotulo: 'Editar',
                icone: <IconeLapis tamanho={15} />,
                aoClicar: () => setModalCategoria({ categoria }),
              },
              {
                rotulo: 'Mover para cima',
                icone: <IconeSetaCima tamanho={15} />,
                desabilitado: indiceCategoria <= 0,
                aoClicar: () => moverCategoria(categoria, -1),
              },
              {
                rotulo: 'Mover para baixo',
                icone: <IconeSetaBaixo tamanho={15} />,
                desabilitado: indiceCategoria < 0 || indiceCategoria >= categorias.length - 1,
                aoClicar: () => moverCategoria(categoria, 1),
              },
              { divisor: true },
              {
                rotulo: 'Excluir',
                icone: <IconeLixeira tamanho={15} />,
                perigo: true,
                aoClicar: () => setExcluindo({ tipo: 'categoria', item: categoria }),
              },
            ]

            return (
              <section
                key={categoria._id}
                className={`cardapio-grupo ${visivel ? '' : 'cardapio-grupo--oculta'}`.trim()}
                aria-labelledby={`cardapio-cat-${categoria._id}`}
              >
                <div
                  className={`cardapio-cat ${
                    arrastandoCategoria ? 'cardapio-cat--arrastando' : ''
                  }`.trim()}
                  data-sobre={posicaoSobreCategoria || undefined}
                  draggable={arrastavel && categorias.length > 1}
                  onDragStart={(evento) => iniciarArrastoCategoria(evento, categoria)}
                  onDragEnd={terminarArrasto}
                  onDragOver={(evento) => sobreCategoria(evento, categoria)}
                  onDrop={(evento) => soltarCategoria(evento, categoria)}
                >
                  <span className="cardapio-cat__alca" aria-hidden="true" title="Arraste para reordenar">
                    <IconeAlca />
                  </span>

                  <span className="cardapio-cat__capa">
                    {categoria.capa ? (
                      <img src={categoria.capa} alt="" loading="lazy" draggable={false} />
                    ) : (
                      <IconeCardapio tamanho={16} />
                    )}
                  </span>

                  <span className="cardapio-cat__texto">
                    <span className="cardapio-cat__nome" id={`cardapio-cat-${categoria._id}`}>
                      {categoria.nome}
                    </span>
                    <span className="cardapio-cat__meta">{descreverCategoria(total, disponiveis)}</span>
                  </span>

                  <span className="cardapio-cat__visivel">{visivel ? 'Visível' : 'Oculta'}</span>

                  <Interruptor
                    ligado={visivel}
                    onAlternar={() => alternarCategoria(categoria)}
                    rotulo={
                      visivel
                        ? `Ocultar ${categoria.nome} do cardápio público`
                        : `Exibir ${categoria.nome} no cardápio público`
                    }
                    desabilitado={Boolean(pendentes[chavePendente])}
                  />

                  <div className="cardapio-cat__acoes">
                    <button
                      className="cardapio-icone"
                      type="button"
                      onClick={() => setModalCategoria({ categoria })}
                      aria-label={`Editar categoria ${categoria.nome}`}
                      title="Editar categoria"
                    >
                      <IconeLapis tamanho={15} />
                    </button>

                    <MenuAcoes
                      rotulo={`Mais ações para a categoria ${categoria.nome}`}
                      itens={menuCategoria}
                    />
                  </div>
                </div>

                {itens.length > 0 ? (
                  <ul className="cardapio-itens" aria-label={`Itens de ${categoria.nome}`}>
                    {itens.map((produto) => {
                      const idsDaCategoria = (porCategoria.get(categoria._id) || []).map(
                        (item) => item._id,
                      )
                      const posicao = idsDaCategoria.indexOf(produto._id)

                      return (
                        <ItemProduto
                          key={produto._id}
                          produto={produto}
                          podeSubir={posicao > 0}
                          podeDescer={posicao >= 0 && posicao < idsDaCategoria.length - 1}
                          pendente={Boolean(pendentes[`produto:${produto._id}`])}
                          arrastavel={arrastavel}
                          arrastando={arrastando}
                          sobre={sobre}
                          aoEditar={(item) =>
                            setModalProduto({ produto: item, categoriaId: item.categoriaId })
                          }
                          aoAlternarDisponivel={alternarDisponivel}
                          aoMover={moverProduto}
                          aoExcluir={(item) => setExcluindo({ tipo: 'produto', item })}
                          aoArrastarInicio={iniciarArrastoProduto}
                          aoArrastarFim={terminarArrasto}
                          aoArrastarSobre={sobreProduto}
                          aoSoltar={soltarProduto}
                        />
                      )
                    })}
                  </ul>
                ) : (
                  <p className="cardapio-grupo__vazio">
                    Nenhum item nesta categoria ainda. Use “Novo produto” para adicionar o
                    primeiro.
                  </p>
                )}
              </section>
            )
          })}
        </div>
      )}

      {!carregandoInicial && !erroCarga && grupos.length === 0 && (
        <div className="cardapio-vazio">
          <span className="cardapio-vazio__icone" aria-hidden="true">
            {vazio.icone}
          </span>
          <h2 className="cardapio-vazio__titulo">{vazio.titulo}</h2>
          <p className="cardapio-vazio__texto">{vazio.texto}</p>
          <button className="painel-botao" type="button" onClick={vazio.acao}>
            {vazio.rotuloAcao}
          </button>
        </div>
      )}

      {modalProduto && (
        <ModalProduto
          key={modalProduto.produto?._id || 'novo'}
          produto={modalProduto.produto}
          categorias={categorias}
          categoriaInicialId={modalProduto.categoriaId}
          aoFechar={() => setModalProduto(null)}
          aoSalvar={(dados) => salvarProduto(dados, modalProduto.produto?._id)}
        />
      )}

      {modalCategoria && (
        <ModalCategoria
          key={modalCategoria.categoria?._id || 'nova'}
          categoria={modalCategoria.categoria}
          quantidadeItens={
            modalCategoria.categoria
              ? (porCategoria.get(modalCategoria.categoria._id) || []).length
              : 0
          }
          aoFechar={() => setModalCategoria(null)}
          aoSalvar={(dados) => salvarCategoria(dados, modalCategoria.categoria?._id)}
        />
      )}

      {excluindo && (
        <DialogoExcluir
          key={`${excluindo.tipo}:${excluindo.item._id}`}
          tipo={excluindo.tipo}
          nome={excluindo.item.nome}
          bloqueio={excluindoComBloqueio}
          aoFechar={() => setExcluindo(null)}
          aoConfirmar={confirmarExclusao}
        />
      )}

      {retorno && (
        <div
          className={`cardapio-toast cardapio-toast--${retorno.tipo}`}
          role={retorno.tipo === 'erro' ? 'alert' : 'status'}
          aria-live={retorno.tipo === 'erro' ? 'assertive' : 'polite'}
        >
          <span>{retorno.texto}</span>
          <button
            className="cardapio-toast__fechar"
            type="button"
            onClick={() => setRetorno(null)}
            aria-label="Fechar aviso"
          >
            <IconeFechar tamanho={13} />
          </button>
        </div>
      )}
    </div>
  )
}
