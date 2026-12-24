import { useCallback, useEffect, useRef, useState } from 'react'
import { IconeLixeira } from '../../componentes/admin/cardapio/icones.jsx'
import { bairros as servicoBairros } from '../../servicos/bairros.js'
import { formatarDinheiro, paraCentavos, paraReais } from '../../utils/dinheiro.js'
import './Delivery.css'

/*
 * Entrega — aba de Configurações.
 *
 * Bairros atendidos, taxa e tempo estimado. Diferente de Funcionamento e Loja,
 * aqui não há rascunho: cada bairro é gravado na hora (adicionar, editar,
 * ativar/desativar e apagar), e a lista é sempre o que está valendo no checkout.
 *
 * O Figma não desenha a confirmação de exclusão; ela usa as primitivas do
 * painel (cartão branco, raio 22, título 20/27, confirmar vermelho), no mesmo
 * padrão do diálogo do cardápio.
 */

const BAIRRO_VAZIO = {
  nome: '',
  taxa: '',
  tempo: '',
  ativo: true,
}

function DialogoApagarBairro({ bairro, aoFechar, aoConfirmar }) {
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
      setErro(falha.message || 'Não foi possível apagar o bairro. Tente de novo.')
      setProcessando(false)
    }
  }

  return (
    <dialog
      className="entrega-dialogo painel-modal"
      ref={caixa}
      aria-labelledby="entrega-dialogo-titulo"
      aria-describedby="entrega-dialogo-texto"
      onClose={aoFechar}
      onCancel={(evento) => {
        if (processando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) fechar()
      }}
    >
      <div className="entrega-dialogo__caixa">
        <span className="entrega-dialogo__icone" aria-hidden="true">
          <IconeLixeira tamanho={20} />
        </span>

        <h2 className="entrega-dialogo__titulo" id="entrega-dialogo-titulo">
          Apagar bairro?
        </h2>

        <p className="entrega-dialogo__texto" id="entrega-dialogo-texto">
          O bairro <strong>“{bairro.nome}”</strong> será removido dos bairros atendidos e deixa de
          aparecer no checkout. Essa ação não pode ser desfeita.
        </p>

        {erro && (
          <p className="entrega-dialogo__erro" role="alert">
            {erro}
          </p>
        )}

        <div className="entrega-dialogo__acoes">
          <button
            className="painel-botao painel-botao--claro"
            type="button"
            onClick={fechar}
            disabled={processando}
          >
            Cancelar
          </button>
          <button
            className="painel-botao entrega-dialogo__confirmar"
            type="button"
            onClick={confirmar}
            disabled={processando}
          >
            {processando ? 'Apagando…' : 'Apagar bairro'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default function Delivery() {
  const [bairros, setBairros] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [processando, setProcessando] = useState('')

  const [formulario, setFormulario] = useState(BAIRRO_VAZIO)
  const [editandoId, setEditandoId] = useState('')
  const [apagando, setApagando] = useState(null)

  const carregar = useCallback(async () => {
    setCarregando(true)

    try {
      const dados = await servicoBairros.listar()
      setBairros(dados.bairros)
      setErro('')
    } catch (e) {
      setErro(e.message)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  function limparMensagens() {
    setErro('')
    setAviso('')
  }

  function alterar(campo) {
    return (evento) => setFormulario({ ...formulario, [campo]: evento.target.value })
  }

  function editar(bairro) {
    limparMensagens()
    setEditandoId(bairro._id)
    setFormulario({
      nome: bairro.nome,
      taxa: bairro.taxaEntrega ? paraReais(bairro.taxaEntrega) : '',
      tempo: bairro.tempoEstimado ? String(bairro.tempoEstimado) : '',
      ativo: bairro.ativo,
    })
  }

  function cancelarEdicao() {
    setEditandoId('')
    setFormulario(BAIRRO_VAZIO)
  }

  async function salvar(evento) {
    evento.preventDefault()
    limparMensagens()

    const nome = formulario.nome.trim()

    if (!nome) {
      setErro('Informe o nome do bairro.')
      return
    }

    const taxa = formulario.taxa.trim() ? paraCentavos(formulario.taxa) : 0

    if (!Number.isInteger(taxa) || taxa < 0) {
      setErro('Taxa inválida. Digite em reais, por exemplo: 5,00')
      return
    }

    const tempo = formulario.tempo.trim() ? Number(formulario.tempo) : 0

    if (!Number.isInteger(tempo) || tempo < 0) {
      setErro('Tempo estimado inválido. Use minutos, por exemplo: 30')
      return
    }

    const corpo = {
      nome,
      taxaEntrega: taxa,
      tempoEstimado: tempo,
      ativo: formulario.ativo,
    }

    setProcessando('bairro')

    try {
      if (editandoId) {
        await servicoBairros.atualizar(editandoId, corpo)
        setAviso('Bairro atualizado.')
      } else {
        await servicoBairros.criar(corpo)
        setAviso('Bairro adicionado.')
      }

      cancelarEdicao()
      await carregar()
    } catch (e) {
      setErro(e.message)
    } finally {
      setProcessando('')
    }
  }

  async function alternarAtivo(bairro) {
    limparMensagens()
    setProcessando(bairro._id)

    try {
      await servicoBairros.atualizar(bairro._id, { ativo: !bairro.ativo })
      await carregar()
    } catch (e) {
      setErro(e.message)
    } finally {
      setProcessando('')
    }
  }

  async function confirmarApagar() {
    const bairro = apagando

    if (!bairro) return

    await servicoBairros.remover(bairro._id)

    if (editandoId === bairro._id) {
      setEditandoId('')
      setFormulario(BAIRRO_VAZIO)
    }

    setApagando(null)
    setAviso('Bairro removido.')
    await carregar()
  }

  return (
    <div className="entrega">
      {erro && (
        <p className="entrega__aviso entrega__aviso--erro" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="entrega__aviso entrega__aviso--ok" role="status">
          {aviso}
        </p>
      )}

      <form className="config-secao entrega-form" onSubmit={salvar} noValidate>
        <h2 className="config-secao__titulo">{editandoId ? 'Editar bairro' : 'Novo bairro'}</h2>
        <p className="config-secao__ajuda">
          A taxa é calculada a partir do bairro escolhido. Taxa zero significa entrega grátis.
          Bairro desativado some do checkout.
        </p>

        <div className="entrega-form__campos">
          <label className="config-campo">
            <span className="config-campo__rotulo">Bairro</span>
            <input
              className="config-campo__entrada"
              value={formulario.nome}
              onChange={alterar('nome')}
              placeholder="Ex: Centro"
              maxLength={80}
            />
          </label>

          <label className="config-campo">
            <span className="config-campo__rotulo">Taxa de entrega (R$)</span>
            <input
              className="config-campo__entrada"
              value={formulario.taxa}
              onChange={alterar('taxa')}
              placeholder="5,00 — vazio = grátis"
              inputMode="decimal"
            />
          </label>

          <label className="config-campo">
            <span className="config-campo__rotulo">Tempo estimado (min)</span>
            <span className="entrega-form__caixa">
              <input
                className="config-campo__entrada entrega-form__entrada--sufixo"
                type="number"
                min="0"
                step="5"
                value={formulario.tempo}
                onChange={alterar('tempo')}
                placeholder="30"
                inputMode="numeric"
              />
              <span className="entrega-form__sufixo" aria-hidden="true">
                min
              </span>
            </span>
          </label>
        </div>

        <div className="entrega-form__rodape">
          <label className="entrega-form__atendido">
            <input
              type="checkbox"
              className="config-check config-check--medio"
              checked={formulario.ativo}
              onChange={(evento) =>
                setFormulario({ ...formulario, ativo: evento.target.checked })
              }
            />
            <span>Atendido</span>
          </label>

          <div className="entrega-form__acoes">
            {editandoId && (
              <button
                className="entrega-botao entrega-botao--claro"
                type="button"
                onClick={cancelarEdicao}
                disabled={processando === 'bairro'}
              >
                Cancelar
              </button>
            )}

            <button
              className="entrega-botao entrega-botao--laranja"
              type="submit"
              disabled={processando === 'bairro'}
            >
              {processando === 'bairro'
                ? 'Salvando…'
                : editandoId
                  ? 'Salvar alterações'
                  : 'Adicionar bairro'}
            </button>
          </div>
        </div>
      </form>

      <section className="config-secao entrega-lista" aria-labelledby="entrega-lista-titulo">
        <div className="entrega-lista__cabeca">
          <h2 className="config-secao__titulo" id="entrega-lista-titulo">
            Bairros atendidos
          </h2>

          <button
            className="entrega-botao entrega-botao--atualizar"
            type="button"
            onClick={carregar}
            disabled={carregando}
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 11a8 8 0 0 0-14.6-3.6L4 9" />
              <path d="M4 4v5h5" />
              <path d="M4 13a8 8 0 0 0 14.6 3.6L20 15" />
              <path d="M20 20v-5h-5" />
            </svg>
            {carregando ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>

        {carregando && bairros.length === 0 && (
          <p className="entrega-vazio">Carregando bairros…</p>
        )}

        {!carregando && bairros.length === 0 && (
          <p className="entrega-vazio">
            Nenhum bairro cadastrado. Sem bairro, o cliente não consegue fechar pedido de delivery.
          </p>
        )}

        {bairros.length > 0 && (
          <ul className="entrega-lista__itens">
            {bairros.map((bairro) => (
              <li
                key={bairro._id}
                className={`entrega-bairro ${bairro.ativo ? '' : 'entrega-bairro--inativo'}`}
              >
                <div className="entrega-bairro__texto">
                  <strong className="entrega-bairro__nome">{bairro.nome}</strong>
                  <span className="entrega-bairro__tempo">
                    {bairro.tempoEstimado
                      ? `${bairro.tempoEstimado} min`
                      : 'tempo não informado'}
                  </span>
                </div>

                <span className="entrega-bairro__preco">
                  {bairro.taxaEntrega === 0 ? 'Grátis' : formatarDinheiro(bairro.taxaEntrega)}
                </span>

                <span
                  className={`entrega-bairro__selo ${
                    bairro.ativo ? 'entrega-bairro__selo--ativo' : 'entrega-bairro__selo--inativo'
                  }`}
                >
                  {bairro.ativo ? 'Ativo' : 'Inativo'}
                </span>

                <div className="entrega-bairro__acoes">
                  <button
                    className="entrega-botao"
                    type="button"
                    onClick={() => editar(bairro)}
                    disabled={processando === bairro._id}
                  >
                    Editar
                  </button>

                  <button
                    className="entrega-botao"
                    type="button"
                    onClick={() => alternarAtivo(bairro)}
                    disabled={processando === bairro._id}
                  >
                    {bairro.ativo ? 'Desativar' : 'Ativar'}
                  </button>

                  <button
                    className="entrega-botao"
                    type="button"
                    onClick={() => {
                      limparMensagens()
                      setApagando(bairro)
                    }}
                    disabled={processando === bairro._id}
                  >
                    Apagar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {apagando && (
        <DialogoApagarBairro
          key={apagando._id}
          bairro={apagando}
          aoFechar={() => setApagando(null)}
          aoConfirmar={confirmarApagar}
        />
      )}
    </div>
  )
}
