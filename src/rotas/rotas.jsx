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
 *          /admin/configuracoes (abas atendimento, horarios, delivery e loja)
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
         * Cardápio: a página atual mostra itens e categorias juntos. Os dois
         * subitens caem nela; Adicionais e Destaques ainda não existem e
         * mostram a tela "em breve" em vez de um link morto.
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

        <Route
          path="cardapio/categorias"
          element={
            <RotaDaLoja>
              <Cardapio />
            </RotaDaLoja>
          }
        />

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
              <EmBreve
                titulo="Destaques"
                descricao="Os itens que aparecem em primeiro lugar no cardápio público, com curadoria da loja."
              />
            </RotaDaLoja>
          }
        />

        {/* Delivery agora é aba de Configurações; o endereço antigo redireciona. */}
        <Route
          path="delivery"
          element={<Navigate to="/admin/configuracoes/delivery" replace />}
        />

        {/*
         * Configurações: uma rota por seção, com atalho na lateral. Não existe
         * tela própria de Configurações — o endereço cai na primeira.
         */}
        <Route
          path="configuracoes"
          element={<Navigate to="/admin/configuracoes/atendimento" replace />}
        />

        <Route
          path="configuracoes/atendimento"
          element={
            <RotaDaLoja>
              <Configuracoes />
            </RotaDaLoja>
          }
        />

        <Route
          path="configuracoes/horarios"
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

        <Route
          path="configuracoes/delivery"
          element={
            <RotaDaLoja>
              <Configuracoes />
            </RotaDaLoja>
          }
        />

        {/* Endereço antigo de Horários: continua valendo e cai na aba. */}
        <Route
          path="horarios"
          element={<Navigate to="/admin/configuracoes/horarios" replace />}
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
