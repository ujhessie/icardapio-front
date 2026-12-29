const BASE = import.meta.env.VITE_URL_API || '/api'
const CHAVE_TOKEN = 'sistema-delivery:token'

// Avisado quando uma chamada autenticada leva 401 (sessão encerrada pelo
// superadmin ou token vencido). O AuthProvider registra o tratador para
// limpar o usuário e mandar para /admin/login com a mensagem.
let aoExpirarSessao = null

export function definirExpirarSessao(tratador) {
  aoExpirarSessao = tratador

  return () => {
    if (aoExpirarSessao === tratador) aoExpirarSessao = null
  }
}

export function salvarToken(token) {
  localStorage.setItem(CHAVE_TOKEN, token)
}

export function lerToken() {
  return localStorage.getItem(CHAVE_TOKEN)
}

export function removerToken() {
  localStorage.removeItem(CHAVE_TOKEN)
}

/**
 * Chamada única para a API.
 * Lança Error com a mensagem que o back devolveu em { erro }.
 */
export async function requisitar(caminho, { corpo, ...opcoes } = {}) {
  const token = lerToken()

  let resposta

  try {
    resposta = await fetch(`${BASE}${caminho}`, {
      ...opcoes,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opcoes.headers || {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    // Falha de rede não tem resposta: o navegador só diz "Failed to fetch".
    throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.')
  }

  const dados = await resposta.json().catch(() => null)

  if (!resposta.ok) {
    const erro = new Error(dados?.erro || 'Não foi possível falar com o servidor')
    // Quem chama pode reagir ao código (404 = pedido removido, por exemplo).
    erro.status = resposta.status

    /*
     * 401 numa chamada que levou token = sessão encerrada (o superadmin
     * deslogou ou o token venceu). O 401 do login é senha errada e fica de
     * fora; o /auth/eu é a checagem inicial, que só limpa o token guardado
     * (sem mandar para o login quem está só olhando o cardápio público).
     * Confere se o token da chamada ainda é o guardado: se o usuário já
     * entrou de novo enquanto a chamada antiga voltava, não derruba a sessão
     * nova.
     */
    if (
      resposta.status === 401 &&
      token &&
      caminho !== '/auth/login' &&
      caminho !== '/auth/eu' &&
      lerToken() === token
    ) {
      removerToken()
      aoExpirarSessao?.(erro.message)
    }

    throw erro
  }

  return dados
}

export const api = {
  saude: () => requisitar('/saude'),
}
