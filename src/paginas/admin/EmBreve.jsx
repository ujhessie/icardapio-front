import { Link } from 'react-router-dom'
import './EmBreve.css'

/*
 * Tela de recurso ainda não implementado.
 *
 * O design novo prevê seções que o sistema ainda não tem (Adicionais,
 * Destaques...). Em vez de fingir que existem, a navegação leva para cá e diz
 * com todas as letras o que falta. Nada de botão morto disfarçado de pronto.
 */
export default function EmBreve({ titulo, descricao }) {
  return (
    <div className="embreve">
      <header className="embreve__topo">
        <span className="painel-selo painel-selo--laranja">em breve</span>
        <h1 className="embreve__titulo">{titulo}</h1>
        <p className="embreve__texto">{descricao}</p>
      </header>

      <div className="embreve__caixa">
        <p className="embreve__caixa-titulo">Esta área ainda está sendo construída</p>
        <p className="embreve__caixa-texto">
          O desenho já existe no novo design, mas a funcionalidade depende de mudanças na API.
          Enquanto isso, continue usando as áreas que já estão no ar.
        </p>

        <div className="embreve__acoes">
          <Link className="painel-botao" to="/admin/pedidos">
            Ir para pedidos
          </Link>
          <Link className="painel-botao painel-botao--claro" to="/admin/cardapio/itens">
            Ver itens do cardápio
          </Link>
        </div>
      </div>
    </div>
  )
}
