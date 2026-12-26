/*
 * Máscara de telefone brasileiro: (DD) XXXX-XXXX (fixo) ou (DD) XXXXX-XXXX
 * (celular). O campo mostra formatado; quem valida e guarda os dígitos é a API.
 */
const MAXIMO_DIGITOS = 11

export function formatarTelefone(valor) {
  let digitos = String(valor ?? '').replace(/\D/g, '')

  // Número colado com DDI (+55) ou zero de discagem: descarta o prefixo.
  if (digitos.length > MAXIMO_DIGITOS && digitos.startsWith('55')) {
    digitos = digitos.slice(2)
  } else if (digitos.length > MAXIMO_DIGITOS && digitos.startsWith('0')) {
    digitos = digitos.slice(1)
  }

  digitos = digitos.slice(0, MAXIMO_DIGITOS)

  if (!digitos) return ''
  if (digitos.length <= 2) return `(${digitos}`

  const ddd = digitos.slice(0, 2)
  const numero = digitos.slice(2)

  if (numero.length <= 4) return `(${ddd}) ${numero}`

  // Com 11 dígitos é celular (5 antes do hífen); com 10, fixo (4).
  const corte = digitos.length === MAXIMO_DIGITOS ? 5 : 4

  return `(${ddd}) ${numero.slice(0, corte)}-${numero.slice(corte)}`
}

function posicaoDepoisDeDigitos(formatado, quantidade) {
  if (quantidade <= 0) return 0

  let vistos = 0

  for (let i = 0; i < formatado.length; i += 1) {
    if (formatado[i] >= '0' && formatado[i] <= '9') {
      vistos += 1
      if (vistos === quantidade) return i + 1
    }
  }

  return formatado.length
}

/*
 * Aplica a máscara preservando o cursor. `anterior` é o valor já formatado,
 * `bruto` é o que o input tem depois da tecla e `cursor` é a posição nesse
 * bruto. Backspace/Delete em cima de parêntese, espaço ou hífen também apaga
 * o dígito vizinho — senão a máscara recoloca o separador e a tecla "trava".
 */
export function editarTelefone(anterior, bruto, cursor, tipoEntrada = '') {
  const textoAnterior = String(anterior || '')
  const textoBruto = String(bruto || '')
  const posicao = Math.max(0, Math.min(cursor ?? textoBruto.length, textoBruto.length))

  let digitos = textoBruto.replace(/\D/g, '')
  let digitosAntes = textoBruto.slice(0, posicao).replace(/\D/g, '').length

  const removido = textoAnterior.charAt(posicao)
  const separadorRemovido = removido !== '' && !/\d/.test(removido)

  if (separadorRemovido && tipoEntrada === 'deleteContentBackward' && digitosAntes > 0) {
    digitos = digitos.slice(0, digitosAntes - 1) + digitos.slice(digitosAntes)
    digitosAntes -= 1
  } else if (
    separadorRemovido &&
    tipoEntrada === 'deleteContentForward' &&
    digitosAntes < digitos.length
  ) {
    digitos = digitos.slice(0, digitosAntes) + digitos.slice(digitosAntes + 1)
  }

  if (digitos.length > MAXIMO_DIGITOS && digitos.startsWith('55')) {
    digitos = digitos.slice(2)
    digitosAntes = Math.max(0, digitosAntes - 2)
  } else if (digitos.length > MAXIMO_DIGITOS && digitos.startsWith('0')) {
    digitos = digitos.slice(1)
    digitosAntes = Math.max(0, digitosAntes - 1)
  }

  digitos = digitos.slice(0, MAXIMO_DIGITOS)
  digitosAntes = Math.min(digitosAntes, digitos.length)

  const valor = formatarTelefone(digitos)

  return { valor, cursor: posicaoDepoisDeDigitos(valor, digitosAntes) }
}
