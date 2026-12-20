import { Link } from 'react-router-dom'
import './Landing.css'

/*
 * Landing do iCardápio.
 *
 * Uma seção só, fundo branco: manchete, uma linha de explicação, o cadastro e
 * o login do lojista. Sem imagem por enquanto — quando a arte do projeto
 * existir, ela entra como fundo aqui e o texto ganha contraste.
 *
 * Tipografia do público: Poppins na manchete e no resto — a mesma família do painel.
 */

const NOTAS = [
  'Sem comissão por pedido',
  'Funciona no navegador do celular',
  'Cadastro revisado antes de publicar',
]

export default function Landing() {
  return (
    <main className="lp">
      <header className="lp-topo">
        <Link className="lp-marca" to="/">
          iCardápio
        </Link>
      </header>

      <section className="lp-hero">
        <p className="lp-kicker">Cardápio digital, delivery e retirada</p>

        <h1 className="lp-titulo">Seu cardápio no link. Seu pedido na tela.</h1>

        <p className="lp-linha">
          O cliente escolhe pelo navegador, sem instalar aplicativo. O pedido cai
          no painel da loja e você acompanha cada etapa até a entrega.
        </p>

        <div className="lp-acoes">
          <Link className="lp-cta lp-cta--forte" to="/cadastro">
            Criar meu cardápio
            <span aria-hidden="true">→</span>
          </Link>
          <Link className="lp-cta lp-cta--vazio" to="/admin/login">
            Entrar no painel
          </Link>
        </div>

        <ul className="lp-nota">
          {NOTAS.map((nota) => (
            <li key={nota}>{nota}</li>
          ))}
        </ul>
      </section>
    </main>
  )
}
