import { useEffect, useRef, useState } from 'react'
import { enviarImagem } from '../../../servicos/uploads.js'
import Interruptor from './Interruptor.jsx'
import { IconeFechar, IconeMais } from './icones.jsx'

/*
 * Modal de categoria (nova / editar) — design v2 do Figma.
 *
 * Uma coluna só: nome, descrição, capa (112×112), o interruptor "Visível no
 * cardápio" e a nota de que as alterações valem na hora. No celular vira
 * folha que sobe do rodapé, como o modal de produto.
 */

const LIMITE_NOME = 80
const LIMITE_DESCRICAO = 160
// A capa é um selo pequeno (32px no cardápio): 2 MB já é folgado.
const LIMITE_CAPA_MB = 2
const FORMATOS_CAPA = 'image/jpeg,image/png,image/webp'

export default function ModalCategoria({ categoria, quantidadeItens = 0, aoFechar, aoSalvar }) {
  const editando = Boolean(categoria)
  const caixa = useRef(null)
  const campoNome = useRef(null)
  const arquivoCapa = useRef(null)

  const [nome, setNome] = useState(categoria?.nome || '')
  const [descricao, setDescricao] = useState(categoria?.descricao || '')
  const [capa, setCapa] = useState(categoria?.capa || '')
  const [ativa, setAtiva] = useState(categoria ? categoria.ativa !== false : true)

  const [erros, setErros] = useState({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [enviandoCapa, setEnviandoCapa] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [erroCapa, setErroCapa] = useState('')

  const subtitulo = editando
    ? `${categoria.nome} · ${quantidadeItens} ${quantidadeItens === 1 ? 'item' : 'itens'}`
    : 'Crie um grupo para organizar os itens do cardápio.'

  useEffect(() => {
    const elemento = caixa.current
    if (!elemento || elemento.open) return

    elemento.showModal()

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

  async function escolherCapa(evento) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''

    if (!arquivo || enviandoCapa) return

    setErroCapa('')
    setEnviandoCapa(true)
    setProgresso(0)

    try {
      const { url } = await enviarImagem(arquivo, {
        tipo: 'categoria',
        aoProgredir: setProgresso,
        limiteMb: LIMITE_CAPA_MB,
      })
      setCapa(url)
    } catch (erro) {
      setErroCapa(erro.message || 'Não foi possível enviar a imagem.')
    } finally {
      setEnviandoCapa(false)
      setProgresso(0)
    }
  }

  async function enviar(evento) {
    evento.preventDefault()

    if (salvando || enviandoCapa) return

    const nomeLimpo = nome.trim()
    const novosErros = {}

    if (!nomeLimpo) novosErros.nome = 'Informe o nome da categoria.'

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
        capa,
        ativa,
      })
    } catch (erro) {
      setErroGeral(erro.message || 'Não foi possível salvar a categoria. Tente de novo.')
      setSalvando(false)
    }
  }

  return (
    <dialog
      className="cardapio-modal cardapio-modal--categoria painel-modal"
      ref={caixa}
      aria-labelledby="cardapio-modal-categoria-titulo"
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
            <h2 className="painel-modal__titulo" id="cardapio-modal-categoria-titulo">
              {editando ? 'Editar categoria' : 'Nova categoria'}
            </h2>
            <p className="painel-modal__subtitulo">
              <span className="cardapio-so-escritorio">{subtitulo}</span>
              <span className="cardapio-so-movel">
                {editando ? subtitulo : 'Organize os itens em grupos.'}
              </span>
            </p>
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

        <div className="cardapio-modal__corpo cardapio-modal__corpo--categoria">
          <label
            className={`cardapio-campo ${erros.nome ? 'cardapio-campo--erro' : ''}`.trim()}
            htmlFor="mc-nome"
          >
            <span className="cardapio-rotulo">NOME</span>
            <input
              id="mc-nome"
              ref={campoNome}
              className="cardapio-entrada"
              value={nome}
              onChange={(evento) => {
                setNome(evento.target.value)
                limparErro('nome')
              }}
              placeholder="Ex.: Sobremesas"
              maxLength={LIMITE_NOME}
              autoComplete="off"
              aria-required="true"
              aria-invalid={erros.nome ? 'true' : undefined}
              aria-describedby={erros.nome ? 'mc-nome-erro' : undefined}
            />
            {erros.nome && (
              <span className="cardapio-campo__erro" id="mc-nome-erro">
                {erros.nome}
              </span>
            )}
          </label>

          <label className="cardapio-campo" htmlFor="mc-descricao">
            <span className="cardapio-rotulo">DESCRIÇÃO</span>
            <textarea
              id="mc-descricao"
              className="cardapio-entrada cardapio-entrada--area"
              value={descricao}
              onChange={(evento) => setDescricao(evento.target.value)}
              placeholder="Ex.: Bolos, tortas e doces feitos na hora."
              maxLength={LIMITE_DESCRICAO}
              rows={2}
            />
          </label>

          <div className="cardapio-campo">
            <span className="cardapio-rotulo">CAPA</span>

            <div className="cardapio-capa">
              <input
                ref={arquivoCapa}
                className="cardapio-arquivo"
                type="file"
                accept={FORMATOS_CAPA}
                onChange={escolherCapa}
                disabled={enviandoCapa || salvando}
                tabIndex={-1}
                aria-hidden="true"
              />

              <button
                className={`cardapio-capa__quadro ${
                  capa ? 'cardapio-capa__quadro--cheia' : ''
                }`}
                type="button"
                onClick={() => arquivoCapa.current?.click()}
                disabled={enviandoCapa || salvando}
                aria-label={capa ? 'Alterar capa da categoria' : 'Enviar imagem de capa'}
              >
                {capa ? <img src={capa} alt="" /> : <IconeMais tamanho={22} />}

                {enviandoCapa && (
                  <span className="cardapio-capa__envio" role="status" aria-label={`Enviando… ${progresso}%`}>
                    <span style={{ width: `${progresso}%` }} />
                  </span>
                )}
              </button>

              <div className="cardapio-capa__acoes">
                {capa && <span className="cardapio-capa__dica">JPG, PNG ou WebP até 2 MB.</span>}

                <div className="cardapio-capa__botoes">
                  <button
                    className="cardapio-botao-leve cardapio-capa__escolher"
                    type="button"
                    onClick={() => arquivoCapa.current?.click()}
                    disabled={enviandoCapa || salvando}
                  >
                    {enviandoCapa
                      ? `Enviando… ${progresso}%`
                      : capa
                        ? 'Alterar capa'
                        : 'Enviar imagem'}
                  </button>

                  {capa && (
                    <button
                      className="cardapio-foto__remover"
                      type="button"
                      onClick={() => {
                        setCapa('')
                        setErroCapa('')
                      }}
                      disabled={enviandoCapa || salvando}
                    >
                      Remover
                    </button>
                  )}
                </div>

                {!capa && <span className="cardapio-capa__dica">JPG, PNG ou WebP até 2 MB.</span>}

                {erroCapa && (
                  <p className="cardapio-campo__erro" role="alert">
                    {erroCapa}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="cardapio-ajuste">
            <div className="cardapio-ajuste__texto">
              <span className="cardapio-ajuste__rotulo">Visível no cardápio</span>
              <span className="cardapio-ajuste__ajuda">
                Exibe a categoria no cardápio público.
              </span>
            </div>
            <Interruptor
              ligado={ativa}
              onAlternar={() => setAtiva((valor) => !valor)}
              rotulo="Visível no cardápio"
              desabilitado={salvando}
            />
          </div>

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
              disabled={salvando || enviandoCapa}
            >
              {salvando ? 'Salvando…' : 'Salvar categoria'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
