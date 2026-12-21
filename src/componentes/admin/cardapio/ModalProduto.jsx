import { useEffect, useRef, useState } from 'react'
import { enviarImagem } from '../../../servicos/uploads.js'
import { paraCentavos, paraReais } from '../../../utils/dinheiro.js'
import Interruptor from './Interruptor.jsx'
import { IconeFechar, IconeFoto, IconeSeta } from './icones.jsx'

/*
 * Modal de produto (novo / editar) — design v2 do Figma.
 *
 * Desktop e tablet: duas colunas (formulário à esquerda; foto e ajustes numa
 * faixa creme à direita). Celular: folha que sobe do rodapé, com a foto no
 * topo, depois os campos, os ajustes e a nota.
 *
 * Preço na tela é em reais ("35,00"); a conversão para centavos acontece só
 * na hora de salvar, com `paraCentavos`.
 */

const LIMITE_NOME = 80
const LIMITE_DESCRICAO = 300
const FORMATOS_FOTO = 'image/jpeg,image/png,image/webp,image/avif'

function moedaInicial(centavos) {
  return Number.isInteger(centavos) ? paraReais(centavos) : ''
}

export default function ModalProduto({
  produto,
  categorias,
  categoriaInicialId,
  aoFechar,
  aoSalvar,
}) {
  const editando = Boolean(produto)
  const caixa = useRef(null)
  const campoNome = useRef(null)
  const arquivoFoto = useRef(null)

  const [nome, setNome] = useState(produto?.nome || '')
  const [descricao, setDescricao] = useState(produto?.descricao || '')
  const [categoriaId, setCategoriaId] = useState(
    produto?.categoriaId || categoriaInicialId || categorias[0]?._id || '',
  )
  const [preco, setPreco] = useState(produto ? paraReais(produto.preco) : '')
  const [promocional, setPromocional] = useState(
    produto ? moedaInicial(produto.precoPromocional) : '',
  )
  const [disponivel, setDisponivel] = useState(produto ? produto.disponivel : true)
  const [destaque, setDestaque] = useState(Boolean(produto?.destaque))
  const [imagem, setImagem] = useState(produto?.imagem || '')

  const [erros, setErros] = useState({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [erroFoto, setErroFoto] = useState('')

  const categoriaOriginal = categorias.find((categoria) => categoria._id === produto?.categoriaId)
  const subtitulo = editando
    ? `${produto.nome} · ${categoriaOriginal?.nome || 'Sem categoria'}`
    : 'Preencha os dados do novo item do cardápio.'

  useEffect(() => {
    const elemento = caixa.current
    if (!elemento || elemento.open) return

    elemento.showModal()

    // No desktop o teclado não cobre a tela: o foco já cai no nome. No
    // celular deixar o foco no campo abriria o teclado na hora e esconderia
    // metade da folha.
    if (window.matchMedia('(min-width: 641px)').matches) {
      campoNome.current?.focus()
    }
  }, [])

  function fechar() {
    if (salvando) return
    aoFechar()
  }

  function limparErro(campo) {
    setErroGeral('')
    setErros((atual) => {
      if (!atual[campo]) return atual
      const proximo = { ...atual }
      delete proximo[campo]
      return proximo
    })
  }

  function normalizarMoeda(valor, definir) {
    const centavos = paraCentavos(valor)
    if (Number.isInteger(centavos)) definir(paraReais(centavos))
  }

  async function escolherFoto(evento) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''

    if (!arquivo || enviandoFoto) return

    setErroFoto('')
    setEnviandoFoto(true)
    setProgresso(0)

    try {
      const { url } = await enviarImagem(arquivo, {
        tipo: 'produto',
        aoProgredir: setProgresso,
      })
      setImagem(url)
    } catch (erro) {
      setErroFoto(erro.message || 'Não foi possível enviar a foto.')
    } finally {
      setEnviandoFoto(false)
      setProgresso(0)
    }
  }

  async function enviar(evento) {
    evento.preventDefault()

    if (salvando || enviandoFoto) return

    const novosErros = {}
    const nomeLimpo = nome.trim()
    const precoCentavos = paraCentavos(preco)

    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome do produto.'
    }

    if (!categoriaId) {
      novosErros.categoria = 'Escolha uma categoria.'
    }

    if (!Number.isInteger(precoCentavos)) {
      novosErros.preco = 'Preço inválido. Digite em reais, por exemplo: 35,00.'
    }

    let promocionalCentavos = null

    if (promocional.trim()) {
      promocionalCentavos = paraCentavos(promocional)

      if (!Number.isInteger(promocionalCentavos)) {
        novosErros.promocional = 'Preço inválido. Digite em reais, por exemplo: 29,90.'
      } else if (
        Number.isInteger(precoCentavos) &&
        promocionalCentavos >= precoCentavos
      ) {
        novosErros.promocional = 'O preço promocional precisa ser menor que o preço normal.'
      }
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros)
      setErroGeral('')
      return
    }

    setErros({})
    setErroGeral('')
    setSalvando(true)

    try {
      await aoSalvar({
        nome: nomeLimpo,
        descricao: descricao.trim(),
        categoriaId,
        preco: precoCentavos,
        precoPromocional: promocionalCentavos,
        imagem,
        disponivel,
        destaque,
      })
    } catch (erro) {
      setErroGeral(erro.message || 'Não foi possível salvar o produto. Tente de novo.')
      setSalvando(false)
    }
  }

  return (
    <dialog
      className="cardapio-modal cardapio-modal--produto painel-modal"
      ref={caixa}
      aria-labelledby="cardapio-modal-produto-titulo"
      onClose={aoFechar}
      onCancel={(evento) => {
        if (salvando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) fechar()
      }}
    >
      <form className="cardapio-modal__caixa painel-modal__caixa" onSubmit={enviar} noValidate>
        <div className="cardapio-modal__alca" aria-hidden="true">
          <span />
        </div>

        <header className="painel-modal__topo cardapio-modal__topo">
          <div className="cardapio-modal__titulo-bloco">
            <h2 className="painel-modal__titulo" id="cardapio-modal-produto-titulo">
              {editando ? 'Editar produto' : 'Novo produto'}
            </h2>
            <p className="painel-modal__subtitulo">{subtitulo}</p>
          </div>

          <button
            className="cardapio-modal__fechar"
            type="button"
            onClick={fechar}
            disabled={salvando}
            aria-label="Fechar"
          >
            <IconeFechar tamanho={13} />
          </button>
        </header>

        {erroGeral && (
          <p className="cardapio-modal__erro" role="alert">
            {erroGeral}
          </p>
        )}

        <div className="cardapio-modal__corpo">
          <div className="cardapio-modal__campos">
            <label
              className={`cardapio-campo ${erros.nome ? 'cardapio-campo--erro' : ''}`.trim()}
              htmlFor="mp-nome"
            >
              <span className="cardapio-rotulo">NOME DO PRODUTO</span>
              <input
                id="mp-nome"
                ref={campoNome}
                className="cardapio-entrada"
                value={nome}
                onChange={(evento) => {
                  setNome(evento.target.value)
                  limparErro('nome')
                }}
                placeholder="Ex.: Margherita"
                maxLength={LIMITE_NOME}
                autoComplete="off"
                aria-required="true"
                aria-invalid={erros.nome ? 'true' : undefined}
                aria-describedby={erros.nome ? 'mp-nome-erro' : undefined}
              />
              {erros.nome && (
                <span className="cardapio-campo__erro" id="mp-nome-erro">
                  {erros.nome}
                </span>
              )}
            </label>

            <label
              className={`cardapio-campo ${erros.descricao ? 'cardapio-campo--erro' : ''}`.trim()}
              htmlFor="mp-descricao"
            >
              <span className="cardapio-rotulo">DESCRIÇÃO</span>
              <textarea
                id="mp-descricao"
                className="cardapio-entrada cardapio-entrada--area"
                value={descricao}
                onChange={(evento) => setDescricao(evento.target.value)}
                placeholder="Ex.: Molho de tomate, muçarela e manjericão fresco"
                maxLength={LIMITE_DESCRICAO}
                rows={2}
              />
            </label>

            <div className="cardapio-modal__linha">
              <label
                className={`cardapio-campo ${erros.categoria ? 'cardapio-campo--erro' : ''}`.trim()}
                htmlFor="mp-categoria"
              >
                <span className="cardapio-rotulo">CATEGORIA</span>
                <span className="cardapio-select">
                  <select
                    id="mp-categoria"
                    className="cardapio-entrada"
                    value={categoriaId}
                    onChange={(evento) => {
                      setCategoriaId(evento.target.value)
                      limparErro('categoria')
                    }}
                    aria-required="true"
                    aria-invalid={erros.categoria ? 'true' : undefined}
                  >
                    {categorias.length === 0 && <option value="">Nenhuma categoria</option>}
                    {categorias.map((categoria) => (
                      <option key={categoria._id} value={categoria._id}>
                        {categoria.nome}
                      </option>
                    ))}
                  </select>
                  <IconeSeta tamanho={14} className="cardapio-select__seta" />
                </span>
                {erros.categoria && <span className="cardapio-campo__erro">{erros.categoria}</span>}
              </label>

              <label
                className={`cardapio-campo ${erros.preco ? 'cardapio-campo--erro' : ''}`.trim()}
                htmlFor="mp-preco"
              >
                <span className="cardapio-rotulo">PREÇO</span>
                <span className="cardapio-moeda">
                  <span className="cardapio-moeda__prefixo" aria-hidden="true">
                    R$
                  </span>
                  <input
                    id="mp-preco"
                    className="cardapio-entrada"
                    value={preco}
                    onChange={(evento) => {
                      setPreco(evento.target.value)
                      limparErro('preco')
                      limparErro('promocional')
                    }}
                    onBlur={() => normalizarMoeda(preco, setPreco)}
                    placeholder="0,00"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={erros.preco ? 'true' : undefined}
                    aria-describedby={erros.preco ? 'mp-preco-erro' : undefined}
                  />
                </span>
                {erros.preco && (
                  <span className="cardapio-campo__erro" id="mp-preco-erro">
                    {erros.preco}
                  </span>
                )}
              </label>
            </div>

            <label
              className={`cardapio-campo ${erros.promocional ? 'cardapio-campo--erro' : ''}`.trim()}
              htmlFor="mp-promocional"
            >
              <span className="cardapio-rotulo">PREÇO PROMOCIONAL (OPCIONAL)</span>
              <span className="cardapio-moeda">
                <span className="cardapio-moeda__prefixo" aria-hidden="true">
                  R$
                </span>
                <input
                  id="mp-promocional"
                  className="cardapio-entrada"
                  value={promocional}
                  onChange={(evento) => {
                    setPromocional(evento.target.value)
                    limparErro('promocional')
                  }}
                  onBlur={() => normalizarMoeda(promocional, setPromocional)}
                  placeholder="0,00"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-invalid={erros.promocional ? 'true' : undefined}
                  aria-describedby={erros.promocional ? 'mp-promocional-erro' : undefined}
                />
              </span>
              {erros.promocional && (
                <span className="cardapio-campo__erro" id="mp-promocional-erro">
                  {erros.promocional}
                </span>
              )}
            </label>
          </div>

          <aside className="cardapio-modal__lado">
            <div className="cardapio-foto">
              <span className="cardapio-rotulo" id="mp-foto-rotulo">
                FOTO DO PRODUTO
              </span>

              <div
                className={`cardapio-foto__quadro ${
                  imagem ? 'cardapio-foto__quadro--cheia' : ''
                }`}
              >
                {imagem ? (
                  <img src={imagem} alt="Foto do produto" />
                ) : (
                  <span className="cardapio-foto__vazio">
                    <IconeFoto tamanho={26} />
                    <span>Sem foto por enquanto</span>
                  </span>
                )}

                {enviandoFoto && (
                  <span className="cardapio-foto__envio" role="status">
                    <span className="cardapio-foto__envio-texto">Enviando… {progresso}%</span>
                    <span className="cardapio-foto__trilho">
                      <span className="cardapio-foto__barra" style={{ width: `${progresso}%` }} />
                    </span>
                  </span>
                )}
              </div>

              <div className="cardapio-foto__acoes">
                <input
                  ref={arquivoFoto}
                  className="cardapio-arquivo"
                  type="file"
                  accept={FORMATOS_FOTO}
                  onChange={escolherFoto}
                  disabled={enviandoFoto || salvando}
                  tabIndex={-1}
                  aria-hidden="true"
                />

                <button
                  className="cardapio-botao-leve cardapio-foto__escolher"
                  type="button"
                  onClick={() => arquivoFoto.current?.click()}
                  disabled={enviandoFoto || salvando}
                >
                  {enviandoFoto ? 'Enviando…' : imagem ? 'Alterar foto' : 'Enviar foto'}
                </button>

                {imagem && (
                  <button
                    className="cardapio-foto__remover"
                    type="button"
                    onClick={() => {
                      setImagem('')
                      setErroFoto('')
                    }}
                    disabled={enviandoFoto || salvando}
                  >
                    Remover
                  </button>
                )}
              </div>

              {erroFoto && (
                <p className="cardapio-campo__erro" role="alert">
                  {erroFoto}
                </p>
              )}
            </div>

            <hr className="cardapio-modal__divisor" />

            <div className="cardapio-modal__ajustes">
              <div className="cardapio-ajuste">
                <div className="cardapio-ajuste__texto">
                  <span className="cardapio-ajuste__rotulo" id="mp-disponivel-rotulo">
                    Disponível no cardápio
                  </span>
                  <span className="cardapio-ajuste__ajuda">Aparece para os clientes agora.</span>
                </div>
                <Interruptor
                  ligado={disponivel}
                  onAlternar={() => setDisponivel((valor) => !valor)}
                  rotulo="Disponível no cardápio"
                  desabilitado={salvando}
                />
              </div>

              <div className="cardapio-ajuste">
                <div className="cardapio-ajuste__texto">
                  <span className="cardapio-ajuste__rotulo">Mostrar em destaques</span>
                  <span className="cardapio-ajuste__ajuda">Sai no topo do cardápio.</span>
                </div>
                <Interruptor
                  ligado={destaque}
                  onAlternar={() => setDestaque((valor) => !valor)}
                  rotulo="Mostrar em destaques"
                  desabilitado={salvando}
                />
              </div>
            </div>
          </aside>

          <p className="cardapio-nota">As alterações aparecem no cardápio na hora.</p>
        </div>

        <footer className="painel-modal__rodape cardapio-modal__rodape">
          <div className="painel-modal__acoes cardapio-modal__acoes">
            <button
              className="painel-botao painel-botao--claro cardapio-modal__cancelar"
              type="button"
              onClick={fechar}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              className="painel-botao cardapio-modal__salvar"
              type="submit"
              disabled={salvando || enviandoFoto}
            >
              {salvando
                ? 'Salvando…'
                : enviandoFoto
                  ? 'Enviando a foto…'
                  : editando
                    ? 'Salvar alterações'
                    : 'Salvar produto'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
