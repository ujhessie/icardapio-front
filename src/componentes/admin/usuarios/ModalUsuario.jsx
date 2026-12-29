import { useEffect, useRef, useState } from 'react'

/*
 * Edição de usuário pelo superadmin — só e-mail e senha.
 *
 * A senha em branco mantém a atual; preenchida, precisa de 8 caracteres e da
 * confirmação. O botão "Mostrar" revela os dois campos de senha juntos.
 * Trocar e-mail ou senha não derruba a sessão aberta: para isso existe o
 * "Deslogar" na lista.
 */

const SENHA_MIN = 8
const SENHA_MAX = 100
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function ModalUsuario({ usuario, subtitulo = '', aoFechar, aoSalvar }) {
  const caixa = useRef(null)
  const campoEmail = useRef(null)

  const [email, setEmail] = useState(usuario.email || '')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)

  const [erros, setErros] = useState({})
  const [erroGeral, setErroGeral] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const elemento = caixa.current
    if (!elemento || elemento.open) return

    elemento.showModal()

    if (window.matchMedia('(min-width: 641px)').matches) {
      campoEmail.current?.focus()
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

  function alterarSenha(evento) {
    const valor = evento.target.value
    setSenha(valor)

    if (!valor) setConfirmacao('')

    limparErro('senha')
    limparErro('confirmacao')
  }

  async function enviar(evento) {
    evento.preventDefault()

    if (salvando) return

    const emailLimpo = email.trim().toLowerCase()
    const novosErros = {}

    if (!emailLimpo) {
      novosErros.email = 'Informe o e-mail.'
    } else if (emailLimpo.length > 254 || !EMAIL_REGEX.test(emailLimpo)) {
      novosErros.email = 'E-mail inválido.'
    }

    if (senha.length > SENHA_MAX) {
      novosErros.senha = `A senha pode ter até ${SENHA_MAX} caracteres.`
    } else if (senha && senha.length < SENHA_MIN) {
      novosErros.senha = `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`
    }

    if (senha && !confirmacao) {
      novosErros.confirmacao = 'Repita a nova senha.'
    } else if (senha && senha !== confirmacao) {
      novosErros.confirmacao = 'As senhas não são iguais.'
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros)
      setErroGeral('')
      return
    }

    const dados = {}

    if (emailLimpo !== String(usuario.email || '').trim().toLowerCase()) {
      dados.email = emailLimpo
    }

    if (senha) dados.senha = senha

    if (!dados.email && !dados.senha) {
      setErros({})
      setErroGeral('Nada mudou. Altere o e-mail ou informe uma nova senha.')
      return
    }

    setErros({})
    setErroGeral('')
    setSalvando(true)

    try {
      await aoSalvar(dados)
    } catch (erro) {
      setErroGeral(erro.message || 'Não foi possível salvar. Tente de novo.')
      setSalvando(false)
    }
  }

  return (
    <dialog
      className="painel-modal painel-usuario-modal"
      ref={caixa}
      aria-labelledby="painel-usuario-modal-titulo"
      onClose={aoFechar}
      onCancel={(evento) => {
        if (salvando) evento.preventDefault()
      }}
      onClick={(evento) => {
        if (evento.target === caixa.current) fechar()
      }}
    >
      <form className="painel-usuario-modal__caixa" onSubmit={enviar} noValidate>
        <header className="painel-modal__topo">
          <div>
            <h2 className="painel-modal__titulo" id="painel-usuario-modal-titulo">
              Editar usuário
            </h2>
            <p className="painel-modal__subtitulo">
              {usuario.nome}
              {subtitulo ? ` · ${subtitulo}` : ''}
            </p>
          </div>

          <button
            className="painel-icone-botao"
            type="button"
            onClick={fechar}
            disabled={salvando}
            aria-label="Fechar"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        <div className="painel-usuario-modal__corpo">
          {erroGeral && (
            <p className="painel-usuario-modal__erro" role="alert">
              {erroGeral}
            </p>
          )}

          <div
            className={`painel-campo ${erros.email ? 'painel-campo--erro' : ''}`.trim()}
          >
            <label className="painel-campo__rotulo" htmlFor="pu-email">
              E-mail
            </label>
            <input
              id="pu-email"
              ref={campoEmail}
              type="email"
              value={email}
              onChange={(evento) => {
                setEmail(evento.target.value)
                limparErro('email')
              }}
              autoComplete="off"
              maxLength={254}
              placeholder="nome@exemplo.com"
              aria-invalid={erros.email ? 'true' : undefined}
              aria-describedby={erros.email ? 'pu-email-erro' : undefined}
            />
            {erros.email && (
              <span className="painel-campo__erro" id="pu-email-erro">
                {erros.email}
              </span>
            )}
          </div>

          <div
            className={`painel-campo ${erros.senha ? 'painel-campo--erro' : ''}`.trim()}
          >
            <label className="painel-campo__rotulo" htmlFor="pu-senha">
              Nova senha
            </label>
            <div className="painel-usuario-modal__senha">
              <input
                id="pu-senha"
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={alterarSenha}
                autoComplete="new-password"
                maxLength={SENHA_MAX}
                placeholder="Deixe em branco para manter"
                aria-invalid={erros.senha ? 'true' : undefined}
                aria-describedby={erros.senha ? 'pu-senha-erro' : 'pu-senha-ajuda'}
              />
              <button
                className="painel-usuario-modal__olho"
                type="button"
                onClick={() => setMostrarSenha((valor) => !valor)}
                aria-label={mostrarSenha ? 'Ocultar senhas' : 'Mostrar senhas'}
                aria-pressed={mostrarSenha}
              >
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
            {erros.senha ? (
              <span className="painel-campo__erro" id="pu-senha-erro">
                {erros.senha}
              </span>
            ) : (
              <span className="painel-campo__ajuda" id="pu-senha-ajuda">
                Mínimo de {SENHA_MIN} caracteres. Em branco mantém a atual.
              </span>
            )}
          </div>

          <div
            className={`painel-campo ${
              erros.confirmacao ? 'painel-campo--erro' : ''
            }`.trim()}
          >
            <label className="painel-campo__rotulo" htmlFor="pu-confirmacao">
              Confirmar nova senha
            </label>
            <input
              id="pu-confirmacao"
              type={mostrarSenha ? 'text' : 'password'}
              value={confirmacao}
              onChange={(evento) => {
                setConfirmacao(evento.target.value)
                limparErro('confirmacao')
              }}
              autoComplete="new-password"
              maxLength={SENHA_MAX}
              placeholder="Repita a nova senha"
              disabled={!senha}
              aria-invalid={erros.confirmacao ? 'true' : undefined}
              aria-describedby={erros.confirmacao ? 'pu-confirmacao-erro' : undefined}
            />
            {erros.confirmacao && (
              <span className="painel-campo__erro" id="pu-confirmacao-erro">
                {erros.confirmacao}
              </span>
            )}
          </div>

          <p className="painel-usuario-modal__nota">
            Trocar e-mail ou senha não encerra sessões abertas. Para derrubar quem está
            usando, use “Deslogar” na lista.
          </p>
        </div>

        <footer className="painel-modal__rodape painel-usuario-modal__rodape">
          <div className="painel-modal__acoes">
            <button
              className="painel-botao painel-botao--claro painel-usuario-modal__acao"
              type="button"
              onClick={fechar}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              className="painel-botao painel-usuario-modal__acao"
              type="submit"
              disabled={salvando}
            >
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}
