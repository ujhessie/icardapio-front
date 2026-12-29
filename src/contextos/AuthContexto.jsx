import { createContext, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  definirExpirarSessao,
  lerToken,
  removerToken,
  salvarToken,
} from '../servicos/api.js'
import { auth } from '../servicos/auth.js'
import { cadastro as servicoCadastro } from '../servicos/cadastro.js'

const Contexto = createContext(null)

export function AuthProvider({ children }) {
  const navegar = useNavigate()
  const [usuario, setUsuario] = useState(null)
  const [carregando, setCarregando] = useState(true)
  // Mensagem que aparece no login quando a sessão foi encerrada por fora
  // (superadmin deslogou, token expirou...). Sem isso o usuário só cairia
  // na tela de login sem entender por quê.
  const [avisoSessao, setAvisoSessao] = useState('')

  /*
   * Chamada autenticada que leva 401 encerra a sessão aqui: some o usuário,
   * o token já foi apagado em `requisitar` e a rota protegida manda para o
   * login. O registro vem antes do efeito que consulta /auth/eu para pegar
   * também o token inválido guardado de uma visita anterior.
   */
  useEffect(() => {
    return definirExpirarSessao((mensagem) => {
      setUsuario(null)
      setAvisoSessao(mensagem || 'Sessão encerrada. Entre de novo.')
      navegar('/admin/login', { replace: true })
    })
  }, [navegar])

  useEffect(() => {
    let ativo = true

    if (!lerToken()) {
      setCarregando(false)
      return undefined
    }

    auth
      .eu()
      .then((dados) => {
        if (ativo) setUsuario(dados.usuario)
      })
      .catch(() => removerToken())
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
    }
  }, [])

  async function entrar(email, senha) {
    const dados = await auth.login(email, senha)
    salvarToken(dados.token)
    setAvisoSessao('')
    setUsuario(dados.usuario)
    return dados.usuario
  }

  // Cadastro público: cria a loja pendente e já deixa o dono logado.
  async function registrar(dados) {
    const resposta = await servicoCadastro.criar(dados)
    salvarToken(resposta.token)
    setAvisoSessao('')
    setUsuario(resposta.usuario)
    return resposta
  }

  function sair() {
    removerToken()
    setAvisoSessao('')
    setUsuario(null)
  }

  return (
    <Contexto.Provider
      value={{ usuario, carregando, avisoSessao, entrar, registrar, sair }}
    >
      {children}
    </Contexto.Provider>
  )
}

export function useAuth() {
  const contexto = useContext(Contexto)

  if (!contexto) {
    throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  }

  return contexto
}
