/*
 * Ícones da tela de Cardápio (traço fino, 24px de grade).
 * Ficam juntos porque só existem para esta tela e seus modais; herdam a cor
 * do texto por `currentColor`.
 */

function Base({ children, tamanho = 16, viewBox = '0 0 24 24', ...resto }) {
  return (
    <svg
      viewBox={viewBox}
      width={tamanho}
      height={tamanho}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      {children}
    </svg>
  )
}

export function IconeBusca(props) {
  return (
    <Base {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </Base>
  )
}

export function IconeMais(props) {
  return (
    <Base strokeWidth="1.8" {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  )
}

export function IconeExterno(props) {
  return (
    <Base {...props}>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </Base>
  )
}

export function IconeLapis(props) {
  return (
    <Base strokeWidth="1.5" {...props}>
      <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="m14 8 3 3" />
    </Base>
  )
}

export function IconeMaisAcoes(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={props.tamanho || 18}
      height={props.tamanho || 18}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="5" cy="12" r="1.9" />
      <circle cx="12" cy="12" r="1.9" />
      <circle cx="19" cy="12" r="1.9" />
    </svg>
  )
}

export function IconeAlca({ tamanho = 13, ...resto }) {
  return (
    <svg
      viewBox="0 0 10 14"
      width={tamanho * (10 / 14)}
      height={tamanho}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      <circle cx="2.5" cy="2.5" r="1.35" />
      <circle cx="7.5" cy="2.5" r="1.35" />
      <circle cx="2.5" cy="7" r="1.35" />
      <circle cx="7.5" cy="7" r="1.35" />
      <circle cx="2.5" cy="11.5" r="1.35" />
      <circle cx="7.5" cy="11.5" r="1.35" />
    </svg>
  )
}

export function IconeEstrela({ tamanho = 12, ...resto }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={tamanho}
      height={tamanho}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...resto}
    >
      <path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z" />
    </svg>
  )
}

export function IconeFechar(props) {
  return (
    <Base strokeWidth="1.8" {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  )
}

export function IconeSeta(props) {
  return (
    <Base strokeWidth="1.8" {...props}>
      <path d="m6 9 6 6 6-6" />
    </Base>
  )
}

export function IconeSetaCima(props) {
  return (
    <Base {...props}>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </Base>
  )
}

export function IconeSetaBaixo(props) {
  return (
    <Base {...props}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </Base>
  )
}

export function IconePausa(props) {
  return (
    <Base {...props}>
      <path d="M9 5v14M15 5v14" />
    </Base>
  )
}

export function IconeCheck(props) {
  return (
    <Base {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Base>
  )
}

export function IconeLixeira(props) {
  return (
    <Base {...props}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7 7.5 19a2 2 0 0 0 2 1.8h5a2 2 0 0 0 2-1.8L17.5 7" />
      <path d="M10 11v5.5M14 11v5.5" />
    </Base>
  )
}

export function IconeFoto(props) {
  return (
    <Base {...props}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 18 5-4.5 4 3.5 3-2.5 4 3.5" />
    </Base>
  )
}

export function IconeCardapio(props) {
  return (
    <Base {...props}>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" />
      <path d="M5 17a3 3 0 0 1 3-3h11" />
      <path d="M9 8h6M9 11h4" />
    </Base>
  )
}
