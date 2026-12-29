import { requisitar } from './api.js'

export const superPainel = {
  resumo: () => requisitar('/super/resumo'),
  usuarios: {
    listar: () => requisitar('/super/usuarios'),
    atualizar: (id, dados) =>
      requisitar(`/super/usuarios/${id}`, { method: 'PATCH', corpo: dados }),
    deslogar: (id) =>
      requisitar(`/super/usuarios/${id}/deslogar`, { method: 'POST' }),
    deslogarTodos: () =>
      requisitar('/super/usuarios/deslogar-todos', { method: 'POST' }),
  },
}
