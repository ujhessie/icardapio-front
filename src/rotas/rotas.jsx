import { Navigate, Route, Routes } from 'react-router-dom'
import CascaPainel from '../componentes/admin/CascaPainel.jsx'
import Login from '../paginas/admin/Login.jsx'
import Painel from '../paginas/admin/Painel.jsx'
import Pedidos from '../paginas/admin/Pedidos.jsx'
import Cardapio from '../paginas/admin/Cardapio.jsx'
import Configuracoes from '../paginas/admin/Configuracoes.jsx'
import EmBreve from '../paginas/admin/EmBreve.jsx'
import LayoutLoja from '../componentes/publico/LayoutLoja.jsx'
import Cadastro from '../paginas/publico/Cadastro.jsx'
import Landing from '../paginas/publico/Landing.jsx'
import DesignSystem from '../paginas/DesignSystem.jsx'
import CardapioLoja from '../paginas/publico/CardapioLoja.jsx'
import Checkout from '../paginas/publico/Checkout.jsx'
import AcompanharPedido from '../paginas/publico/AcompanharPedido.jsx'
import MeusPedidos from '../paginas/publico/MeusPedidos.jsx'
import StatusSistema from '../paginas/StatusSistema.jsx'
import RotaDaLoja from './RotaDaLoja.jsx'
import RotaProtegida from './RotaProtegida.jsx'

/**
 * Tabela de rotas do front.
 * Público: /, /cadastro, /admin/login e /:slug (cardápio da loja)
 * Painel:  /admin, /admin/pedidos (gerenciar e todos), /admin/cardapio,
 *          /admin/configuracoes (funcionamento, entrega e loja)
 *
 * O painel é uma rota-mãe com a casca (barra lateral / barra inferior) e as
 * páginas entram no Outlet dela — assim a moldura é uma só.
 */
export default function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/status" element={<StatusSistema />} />
      <Route path="/design-system" element={<DesignSystem />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route path="/admin/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <RotaProtegida>
            <CascaPainel />
          </RotaProtegida>
        }
      >
        <Route index element={<Painel />} />

        {/*
         * Pedidos: uma tela só. O quadro e o histórico vivem nela — o filtro
         * de status substitui o antigo submenu da lateral.
         */}
        <Route
          path="pedidos"
          element={
            <RotaDaLoja>
              <Pedidos />
            </RotaDaLoja>
          }
        />

        {/* Endereço antigo do quadro: continua valendo, inclusive com o
            ?pedido= que o painel usa para abrir um pedido específico. */}
        <Route
          path="pedidos/gerenciar"
          element={
            <RotaDaLoja>
              <Pedidos />
            </RotaDaLoja>
          }
        />

        <Route
          path="pedidos/todos"
          element={
            <RotaDaLoja>
              <Pedidos />
            </RotaDaLoja>
          }
        />

        {/*
         * Cardápio: uma tela só para itens e categorias. O chip "Destaques"
         * tem endereço próprio (/admin/cardapio/destaques) para a lateral
         * acompanhar; o endereço antigo de Categorias cai em Produtos. Adicionais
         * ainda não existe e mostra a tela "em breve" em vez de link morto.
         */}
        <Route path="cardapio" element={<Navigate to="/admin/cardapio/itens" replace />} />

        <Route
          path="cardapio/itens"
          element={
            <RotaDaLoja>
              <Cardapio />
            </RotaDaLoja>
          }
        />

        <Route path="cardapio/categorias" element={<Navigate to="/admin/cardapio/itens" replace />} />

        <Route
          path="cardapio/adicionais"
          element={
            <RotaDaLoja>
              <EmBreve
                titulo="Adicionais"
                descricao="Complementos e grupos de opções (borda, tamanho, extras) para os itens do cardápio."
              />
            </RotaDaLoja>
          }
        />

        <Route
          path="cardapio/destaques"
          element={
            <RotaDaLoja>
              <Cardapio />
            </RotaDaLoja>
          }
        />

        {/* Delivery agora é a aba Entrega de Configurações; o endereço antigo redireciona. */}
        <Route
          path="delivery"
          element={<Navigate to="/admin/configuracoes/entrega" replace />}
        />

        {/*
         * Configurações: uma rota por aba (Funcionamento, Entrega e Loja), com
         * atalho na lateral. Não existe tela própria de Configurações — o
         * endereço cai em Funcionamento.
         */}
        <Route
          path="configuracoes"
          element={<Navigate to="/admin/configuracoes/funcionamento" replace />}
        />

        <Route
          path="configuracoes/funcionamento"
          element={
            <RotaDaLoja>
              <Configuracoes />
            </RotaDaLoja>
          }
        />

        <Route
          path="configuracoes/entrega"
          element={
            <RotaDaLoja>
              <Configuracoes />
            </RotaDaLoja>
          }
        />

        <Route
          path="configuracoes/loja"
          element={
            <RotaDaLoja>
              <Configuracoes />
            </RotaDaLoja>
          }
        />

        {/* Endereços antigos: continuam valendo e caem na aba correspondente. */}
        <Route
          path="configuracoes/atendimento"
          element={<Navigate to="/admin/configuracoes/funcionamento" replace />}
        />

        <Route
          path="configuracoes/horarios"
          element={<Navigate to="/admin/configuracoes/funcionamento" replace />}
        />

        <Route
          path="configuracoes/delivery"
          element={<Navigate to="/admin/configuracoes/entrega" replace />}
        />

        <Route
          path="horarios"
          element={<Navigate to="/admin/configuracoes/funcionamento" replace />}
        />
      </Route>

      <Route path="/:slug" element={<LayoutLoja />}>
        <Route index element={<CardapioLoja />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="pedidos" element={<MeusPedidos />} />
        <Route path="pedido/:pedidoId" element={<AcompanharPedido />} />
      </Route>

      <Route path="*" element={<p className="tela-carregando">Página não encontrada.</p>} />
    </Routes>
  )
}
