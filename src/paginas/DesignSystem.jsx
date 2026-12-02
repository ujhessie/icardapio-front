import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './DesignSystem.css'

/*
 * Design System do iCardápio.
 *
 * Documento vivo: os exemplos abaixo usam as classes reais do projeto
 * (.botao, .campo, .etiqueta, .interruptor, .aviso, .config__aba...). Se um
 * componente mudar no CSS, ele muda aqui também — é de propósito.
 *
 * Regra da casa: antes de criar tela ou componente, procurar nesta página.
 * Se o padrão não existir, criar em tela real e registrar aqui na mesma tarefa.
 */

const SECOES = [
  { id: 'principios', numero: '01', titulo: 'Princípios' },
  { id: 'cor', numero: '02', titulo: 'Cor' },
  { id: 'tipografia', numero: '03', titulo: 'Tipografia' },
  { id: 'espaco', numero: '04', titulo: 'Espaço e forma' },
  { id: 'componentes', numero: '05', titulo: 'Componentes' },
  { id: 'padroes', numero: '06', titulo: 'Padrões de tela' },
  { id: 'acessibilidade', numero: '07', titulo: 'Acessibilidade' },
  { id: 'checklist', numero: '08', titulo: 'Antes de criar' },
]

const CORES_BASE = [
  { nome: 'Fundo', token: '--cor-fundo', valor: '#f6f5f3', uso: 'Fundo de tela' },
  { nome: 'Superfície', token: '--cor-superficie', valor: '#ffffff', uso: 'Cartão, campo, modal' },
  { nome: 'Borda', token: '--cor-borda', valor: '#e2ded7', uso: 'Contorno e divisória' },
  { nome: 'Texto', token: '--cor-texto', valor: '#1c1a18', uso: 'Texto principal' },
  { nome: 'Texto fraco', token: '--cor-texto-fraco', valor: '#6b6560', uso: 'Apoio e rótulo' },
  { nome: 'Destaque', token: '--cor-destaque', valor: '#e85d04', uso: 'Ação primária e marca' },
  { nome: 'Sucesso', token: '--cor-ok', valor: '#2f7d4f', uso: 'Ligado, concluído' },
  { nome: 'Alerta', token: '--cor-alerta', valor: '#8a6100', uso: 'Atenção, pendência' },
  { nome: 'Erro', token: '--cor-erro', valor: '#b4372c', uso: 'Falha e exclusão' },
  { nome: 'Neutro', token: '--cor-neutro', valor: '#a19a92', uso: 'Desligado, pausado' },
]

const CORES_PAINEL = [
  { nome: 'Fundo', token: '--painel-fundo', valor: '#f4f5f9', uso: 'Tela do painel' },
  { nome: 'Superfície', token: '--painel-superficie', valor: '#ffffff', uso: 'Cartão do painel' },
  { nome: 'Borda', token: '--painel-borda', valor: '#e5e7f0', uso: 'Divisória do painel' },
  { nome: 'Texto', token: '--painel-texto', valor: '#14161f', uso: 'Texto do painel' },
  { nome: 'Texto fraco', token: '--painel-fraco', valor: '#6f7484', uso: 'Apoio do painel' },
  { nome: 'Lateral', token: '--painel-lateral', valor: '#131320', uso: 'Barra lateral' },
  { nome: 'Lateral texto', token: '--painel-lateral-texto', valor: '#a9abbd', uso: 'Item da lateral' },
  { nome: 'Roxo', token: '--painel-roxo', valor: '#6c4cf1', uso: 'Acento do painel' },
]

const CORES_PUBLICO = [
  { nome: 'Fundo', token: '--loja-fundo', valor: '#faf7f2', uso: 'Papel do cardápio' },
  { nome: 'Superfície', token: '--loja-superficie', valor: '#ffffff', uso: 'Item e gaveta' },
  { nome: 'Borda', token: '--loja-borda', valor: '#e8e1d7', uso: 'Divisória do cardápio' },
  { nome: 'Texto', token: '--loja-texto', valor: '#241f1a', uso: 'Texto do cardápio' },
  { nome: 'Texto fraco', token: '--loja-fraco', valor: '#776e63', uso: 'Apoio do cardápio' },
  { nome: 'Cor da loja', token: '--loja-cor', valor: '#e85d04', uso: 'Destaque por loja (padrão)' },
]

const STATUS = [
  { nome: 'Novo', fundo: '#fff0e6', texto: '#a8410a' },
  { nome: 'Em andamento', fundo: '#eef2ff', texto: '#3b4ea8' },
  { nome: 'Pronto', fundo: '#eaf7ef', texto: '#1f6b3f' },
]

const FAMILIAS = [
  {
    nome: 'Inter',
    papel: 'Interface',
    token: '--fonte',
    amostra: 'Pedido #42 saiu para entrega',
    detalhe: 'Corpo, botão, campo, tabela e rótulo. Peso 400 a 700.',
    estilo: { fontFamily: 'var(--fonte)' },
  },
  {
    nome: 'Fraunces',
    papel: 'Título de página',
    token: '--fonte-titulo',
    amostra: 'Pedidos de hoje',
    detalhe: 'Só o h1. É a serifada da casa; não desce para título de cartão.',
    estilo: { fontFamily: 'var(--fonte-titulo)', fontSize: '30px', fontWeight: 600 },
  },
  {
    nome: 'JetBrains Mono',
    papel: 'Número e código',
    token: '--fonte-mono',
    amostra: 'R$ 45,90 · 12 min · #A7K2',
    detalhe: 'Preço, tempo, contagem, código de pedido. Coluna alinhada.',
    estilo: { fontFamily: 'var(--fonte-mono)' },
  },
  {
    nome: 'Anton',
    papel: 'Display do público',
    token: '--loja-display',
    amostra: 'Pizza Calabresa',
    detalhe: 'Landing e cardápio público. Nome da loja, seção e número do pedido.',
    estilo: { fontFamily: "'Anton', 'Arial Narrow', Impact, sans-serif", fontSize: '32px' },
  },
  {
    nome: 'Roboto Condensed',
    papel: 'Corpo do público',
    token: '--loja-condensada',
    amostra: 'Entrega em até 40 minutos',
    detalhe: 'Cardápio e landing: corpo, preço, botão e campo.',
    estilo: { fontFamily: "'Roboto Condensed', 'Arial Narrow', system-ui, sans-serif", fontSize: '22px' },
  },
]

const ESCALA = [
  { papel: 'Título de página', valor: '26px / 600', fonte: 'Fraunces' },
  { papel: 'Título de seção', valor: '16px / 600', fonte: 'Inter' },
  { papel: 'Corpo', valor: '14–16px / 400', fonte: 'Inter' },
  { papel: 'Apoio e ajuda', valor: '13px / 400', fonte: 'Inter' },
  { papel: 'Micro e etiqueta', valor: '11–12px / 500', fonte: 'JetBrains Mono' },
]

const ESPACOS = [4, 8, 12, 16, 24, 32, 48]

const COMPONENTES = [
  'Botão',
  'Campo',
  'Etiqueta',
  'Interruptor',
  'Abas',
  'Cartão',
  'Aviso',
  'Estado vazio',
]

function Secao({ id, numero, titulo, descricao, children }) {
  return (
    <section className="ds-secao" id={id}>
      <header className="ds-secao__cabeca">
        <span className="ds-secao__numero">{numero}</span>
        <h2 className="ds-secao__titulo">{titulo}</h2>
        {descricao && <p className="ds-secao__descricao">{descricao}</p>}
      </header>
      {children}
    </section>
  )
}

function Demo({ nome, classe, children, largo = false }) {
  return (
    <div className="ds-demo">
      <div className="ds-demo__topo">
        <span className="ds-demo__nome">{nome}</span>
        {classe && <code className="ds-demo__classe">{classe}</code>}
      </div>
      <div className={`ds-demo__palco ${largo ? 'ds-demo__palco--largo' : ''}`}>{children}</div>
    </div>
  )
}

function Amostra({ cor }) {
  return (
    <li className="ds-cor">
      <span className="ds-cor__amostra" style={{ background: cor.valor }} />
      <span className="ds-cor__info">
        <span className="ds-cor__nome">{cor.nome}</span>
        <code className="ds-cor__valor">{cor.valor}</code>
        <span className="ds-cor__uso">{cor.uso}</span>
      </span>
    </li>
  )
}

export default function DesignSystem() {
  const [ativo, setAtivo] = useState(SECOES[0].id)
  const [aba, setAba] = useState('atendimento')
  const [ligado, setLigado] = useState(true)

  useEffect(() => {
    const anterior = document.title
    document.title = 'Design System · iCardápio'
    return () => {
      document.title = anterior
    }
  }, [])

  // Marca na lateral a seção que está na frente da tela.
  useEffect(() => {
    const alvos = SECOES.map((secao) => document.getElementById(secao.id)).filter(Boolean)
    if (!alvos.length || !('IntersectionObserver' in window)) return undefined

    const olho = new IntersectionObserver(
      (entradas) => {
        const visivel = entradas
          .filter((entrada) => entrada.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]

        if (visivel) setAtivo(visivel.target.id)
      },
      { rootMargin: '-15% 0px -70% 0px', threshold: 0 },
    )

    alvos.forEach((alvo) => olho.observe(alvo))
    return () => olho.disconnect()
  }, [])

  return (
    <div className="ds">
      <aside className="ds-lateral">
        <div className="ds-lateral__topo">
          <Link className="ds-marca" to="/">
            <span className="ds-marca__ponto" aria-hidden="true" />
            iCardápio
          </Link>
          <p className="ds-lateral__nome">Design System</p>
          <p className="ds-lateral__versao">v1.0 · 02/12/2026</p>
        </div>

        <nav className="ds-nav" aria-label="Seções do design system">
          {SECOES.map((secao) => (
            <a key={secao.id} href={`#${secao.id}`} aria-current={ativo === secao.id ? 'true' : undefined}>
              <span className="ds-nav__numero">{secao.numero}</span>
              {secao.titulo}
            </a>
          ))}
        </nav>

        <div className="ds-lateral__pe">
          <p>Consulte antes de criar. Se o padrão não existir, crie em tela real e registre aqui.</p>
          <Link to="/admin">Voltar ao painel</Link>
        </div>
      </aside>

      <main className="ds-conteudo">
        <div className="ds-faixa">
          <header className="ds-capa">
            <p className="ds-capa__selo">Documento vivo · atualizado em 02/12/2026</p>
            <h1 className="ds-capa__titulo">Design System</h1>
            <p className="ds-capa__texto">
              Uma fonte só para cor, tipo, espaço e componentes do iCardápio. Tudo aqui saiu de
              tela real — não é maquete. Antes de desenhar algo novo, procure nesta página; se já
              existir, use. Se não existir, crie e registre.
            </p>
            <dl className="ds-capa__numeros">
              <div>
                <dt>Paletas</dt>
                <dd>3</dd>
              </div>
              <div>
                <dt>Famílias</dt>
                <dd>5</dd>
              </div>
              <div>
                <dt>Componentes</dt>
                <dd>8</dd>
              </div>
              <div>
                <dt>Coluna pública</dt>
                <dd>1080px</dd>
              </div>
            </dl>
          </header>

          <Secao
            id="principios"
            numero="01"
            titulo="Princípios"
            descricao="Quatro regras resolvem a maior parte das decisões. Se uma tela precisa quebrar uma delas, a decisão vem antes do código."
          >
            <ol className="ds-principios">
              <li>
                <strong>Reusar antes de criar.</strong>
                <span>
                  Botão, campo, etiqueta e aviso já existem. Componente novo só quando o padrão
                  atual não resolve — e aí ele nasce em tela real, não em exemplo solto.
                </span>
              </li>
              <li>
                <strong>Uma paleta por contexto.</strong>
                <span>
                  Base para o institucional, painel para o lojista, papel e cor da loja para o
                  público. Não misture tokens de uma paleta na tela de outra.
                </span>
              </li>
              <li>
                <strong>Hierarquia por tamanho, não por cor.</strong>
                <span>
                  Um número grande, um título médio, o resto discreto. Cor é para ação e estado,
                  não para decorar seção.
                </span>
              </li>
              <li>
                <strong>O celular é o primeiro desenho.</strong>
                <span>
                  Toda tela nasce no toque: alvo de 44px, uma coluna, nada que dependa de hover
                  para funcionar.
                </span>
              </li>
            </ol>

            <div className="ds-regras">
              <div className="ds-regra">
                <h3>Faça</h3>
                <ul>
                  <li>Use token de cor; hex solto só em dado de marca.</li>
                  <li>Um destaque por ação: laranja no que avança.</li>
                  <li>Estado vazio com saída, não só com aviso.</li>
                  <li>Texto em português direto, sem hype.</li>
                </ul>
              </div>
              <div className="ds-regra ds-regra--evite">
                <h3>Evite</h3>
                <ul>
                  <li>Gradiente, glow e vidro fosco como identidade.</li>
                  <li>Terça cor de destaque na mesma tela.</li>
                  <li>Ícone sem rótulo em ação destrutiva.</li>
                  <li>Fonte nova sem papel definido.</li>
                </ul>
              </div>
            </div>
          </Secao>

          <Secao
            id="cor"
            numero="02"
            titulo="Cor"
            descricao="Três paletas com papéis separados. O mesmo componente pode aparecer em contextos diferentes, mas sempre com os tokens do contexto."
          >
            <h3 className="ds-subtitulo">Base — institucional e público claro</h3>
            <ul className="ds-cores">
              {CORES_BASE.map((cor) => (
                <Amostra key={cor.token} cor={cor} />
              ))}
            </ul>

            <h3 className="ds-subtitulo">Painel — área do lojista</h3>
            <ul className="ds-cores">
              {CORES_PAINEL.map((cor) => (
                <Amostra key={cor.token} cor={cor} />
              ))}
            </ul>

            <h3 className="ds-subtitulo">Cardápio público — papel e cor da loja</h3>
            <ul className="ds-cores">
              {CORES_PUBLICO.map((cor) => (
                <Amostra key={cor.token} cor={cor} />
              ))}
            </ul>

            <div className="ds-nota">
              <strong>Cor da loja.</strong> O público não usa o laranja fixo: usa{' '}
              <code>--loja-cor</code>, definida no cadastro. Para texto sobre papel, o tom é
              escurecido em <code>--loja-cor-texto</code> — o laranja puro não passa contraste em
              13px.
            </div>

            <h3 className="ds-subtitulo">Status do pedido</h3>
            <p className="ds-apoio">
              O status nunca aparece só por cor: sempre com o nome escrito. As três famílias
              abaixo cobrem novo, em andamento e pronto.
            </p>
            <div className="ds-status">
              {STATUS.map((status) => (
                <span
                  key={status.nome}
                  className="ds-status__selo"
                  style={{ background: status.fundo, color: status.texto }}
                >
                  {status.nome}
                </span>
              ))}
            </div>
          </Secao>

          <Secao
            id="tipografia"
            numero="03"
            titulo="Tipografia"
            descricao="Cinco famílias, cada uma com um papel. Nenhuma entra por gosto: todas já estão em uso no sistema."
          >
            <ul className="ds-tipos">
              {FAMILIAS.map((familia) => (
                <li key={familia.nome} className="ds-tipo">
                  <div className="ds-tipo__meta">
                    <strong>{familia.nome}</strong>
                    <span>{familia.papel}</span>
                    <code>{familia.token}</code>
                  </div>
                  <div className="ds-tipo__corpo">
                    <p className="ds-tipo__amostra" style={familia.estilo}>
                      {familia.amostra}
                    </p>
                    <p className="ds-tipo__detalhe">{familia.detalhe}</p>
                  </div>
                </li>
              ))}
            </ul>

            <h3 className="ds-subtitulo">Escala</h3>
            <ul className="ds-escala">
              {ESCALA.map((linha) => (
                <li key={linha.papel}>
                  <span>{linha.papel}</span>
                  <code>{linha.valor}</code>
                  <span className="ds-escala__fonte">{linha.fonte}</span>
                </li>
              ))}
            </ul>
          </Secao>

          <Secao
            id="espaco"
            numero="04"
            titulo="Espaço e forma"
            descricao="A escala é múltipla de 4. Raio e sombra mudam por contexto: público é reto e plano, painel é macio e elevado."
          >
            <h3 className="ds-subtitulo">Escala de espaço</h3>
            <ul className="ds-espacos">
              {ESPACOS.map((espaco, indice) => (
                <li key={espaco}>
                  <span className="ds-espacos__barra" style={{ width: espaco * 4 }} />
                  <code>--esp-{indice + 1}</code>
                  <span className="ds-espacos__valor">{espaco}px</span>
                </li>
              ))}
            </ul>

            <div className="ds-duplas">
              <div className="ds-dupla">
                <span className="ds-dupla__amostra ds-dupla__amostra--8" />
                <strong>8px</strong>
                <span>Campo, botão e aviso</span>
              </div>
              <div className="ds-dupla">
                <span className="ds-dupla__amostra ds-dupla__amostra--10" />
                <strong>10px</strong>
                <span>Cartão da base</span>
              </div>
              <div className="ds-dupla">
                <span className="ds-dupla__amostra ds-dupla__amostra--16" />
                <strong>16px</strong>
                <span>Cartão do painel</span>
              </div>
              <div className="ds-dupla">
                <span className="ds-dupla__amostra ds-dupla__amostra--pilula" />
                <strong>999px</strong>
                <span>Etiqueta e interruptor</span>
              </div>
            </div>

            <div className="ds-nota">
              <strong>Profundidade.</strong> O público não usa sombra: separa por borda e papel. O
              painel usa <code>--sombra-card</code>, uma sombra curta e baixa. Nunca sombra
              colorida.
            </div>
          </Secao>

          <Secao
            id="componentes"
            numero="05"
            titulo="Componentes"
            descricao="Exemplos vivos, com as classes reais. Se o CSS mudar, esta página muda junto — é o teste de que o documento não mente."
          >
            <div className="ds-demos">
              <Demo nome="Botão" classe=".botao">
                <button className="botao" type="button">
                  Salvar alterações
                </button>
                <button className="botao botao--secundario" type="button">
                  Cancelar
                </button>
                <button className="botao botao--perigo" type="button">
                  Apagar pedido
                </button>
                <button className="botao" type="button" disabled>
                  Salvando…
                </button>
              </Demo>

              <Demo nome="Campo" classe=".campo" largo>
                <div className="ds-campos">
                  <label className="campo">
                    <span>Nome da loja</span>
                    <input defaultValue="Pizzaria do Zé" />
                  </label>
                  <label className="campo">
                    <span>Taxa de entrega</span>
                    <input defaultValue="5,00" inputMode="decimal" />
                    <small className="campo__dica">Em reais. O banco guarda em centavos.</small>
                  </label>
                  <label className="campo">
                    <span>Bairro</span>
                    <select defaultValue="centro">
                      <option value="centro">Centro</option>
                      <option value="jardim">Jardim das Flores</option>
                    </select>
                  </label>
                  <label className="campo">
                    <span>Observação</span>
                    <textarea rows={2} defaultValue="Sem cebola, por favor." />
                  </label>
                </div>
              </Demo>

              <Demo nome="Etiqueta" classe=".etiqueta">
                <span className="etiqueta etiqueta--ok">Ativo</span>
                <span className="etiqueta etiqueta--alerta">Pendente</span>
                <span className="etiqueta etiqueta--erro">Suspenso</span>
                <span className="etiqueta etiqueta--neutro">Pausado</span>
              </Demo>

              <Demo nome="Interruptor" classe=".interruptor">
                <button
                  type="button"
                  role="switch"
                  aria-checked={ligado}
                  aria-label="Loja aberta"
                  className={`interruptor ${ligado ? 'interruptor--ligado' : ''}`}
                  onClick={() => setLigado((valor) => !valor)}
                >
                  <span className="interruptor__bolinha" />
                </button>
                <span className="ds-demo__rotulo">{ligado ? 'Loja aberta' : 'Loja fechada'}</span>
              </Demo>

              <Demo nome="Abas" classe=".config__aba" largo>
                <div className="config__abas ds-abas" role="tablist" aria-label="Seções de exemplo">
                  {[
                    { chave: 'atendimento', rotulo: 'Atendimento' },
                    { chave: 'horarios', rotulo: 'Horários' },
                    { chave: 'loja', rotulo: 'Loja' },
                  ].map((item) => (
                    <button
                      key={item.chave}
                      type="button"
                      role="tab"
                      aria-selected={aba === item.chave}
                      className={`config__aba ${aba === item.chave ? 'config__aba--ativa' : ''}`}
                      onClick={() => setAba(item.chave)}
                    >
                      {item.rotulo}
                    </button>
                  ))}
                </div>
              </Demo>

              <Demo nome="Cartão" classe=".painel__secao" largo>
                <div className="painel__secao ds-cartao">
                  <h3 className="painel__subtitulo">Formas de pagamento</h3>
                  <p className="painel__ajuda">
                    O que o cliente vê no checkout. Dinheiro, Pix e cartão na entrega.
                  </p>
                  <ul className="painel__lista">
                    <li className="painel__item">
                      <strong>Pix</strong>
                      <span className="etiqueta etiqueta--ok">Ativo</span>
                    </li>
                    <li className="painel__item">
                      <strong>Cartão na entrega</strong>
                      <span className="etiqueta etiqueta--ok">Ativo</span>
                    </li>
                  </ul>
                </div>
              </Demo>

              <Demo nome="Aviso" classe=".aviso" largo>
                <div className="ds-avisos">
                  <div className="aviso aviso--alerta">
                    Loja fechada agora. Os pedidos voltam às 18h.
                  </div>
                  <div className="aviso aviso--erro">
                    Não foi possível salvar. Confira a conexão e tente de novo.
                  </div>
                </div>
              </Demo>

              <Demo nome="Estado vazio" classe=".dash__vazio" largo>
                <div className="dash__vazio">
                  <div className="dash__vazio-card">
                    <span className="dash__vazio-icone" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <path d="M6 3h12v18H6z" />
                        <path d="M9 8h6M9 12h6M9 16h4" />
                      </svg>
                    </span>
                    <strong>Nenhum pedido hoje</strong>
                    <span>Quando o primeiro pedido chegar, ele aparece aqui com o status.</span>
                  </div>
                </div>
              </Demo>
            </div>
          </Secao>

          <Secao
            id="padroes"
            numero="06"
            titulo="Padrões de tela"
            descricao="Combinações que já se repetem no sistema. Copie a estrutura antes de inventar outra."
          >
            <div className="ds-demos">
              <Demo nome="Cabeçalho de página" classe=".painel__titulo" largo>
                <div className="ds-cabecalho">
                  <div>
                    <h3 className="painel__titulo">Cardápio</h3>
                    <p className="painel__ajuda">Categorias e produtos que o cliente vê no link.</p>
                  </div>
                  <button className="botao" type="button">
                    Novo produto
                  </button>
                </div>
              </Demo>

              <Demo nome="Formulário em duas colunas" classe=".painel__formulario" largo>
                <div className="painel__formulario ds-formulario">
                  <label className="campo">
                    <span>Nome</span>
                    <input defaultValue="Pizza Calabresa" />
                  </label>
                  <label className="campo">
                    <span>Preço</span>
                    <input defaultValue="45,90" inputMode="decimal" />
                  </label>
                  <label className="campo campo--largo">
                    <span>Descrição</span>
                    <textarea rows={2} defaultValue="Molho, mussarela e calabresa." />
                  </label>
                  <div className="painel__acoes">
                    <button className="botao" type="button">
                      Salvar
                    </button>
                  </div>
                </div>
              </Demo>

              <Demo nome="Confirmação embutida" classe=".ficha__confirmar" largo>
                <div className="ds-estreito">
                  <div className="ficha__confirmar">
                    <p className="ficha__confirmar-texto">Apagar o pedido #42? Essa ação não volta.</p>
                    <div className="ficha__confirmar-botoes">
                      <button className="ficha__confirmar-nao" type="button">
                        Manter
                      </button>
                      <button className="ficha__confirmar-sim" type="button">
                        Apagar
                      </button>
                    </div>
                  </div>
                </div>
              </Demo>

              <Demo nome="Feedback na tela" classe=".painel__erro / .painel__sucesso" largo>
                <p className="painel__erro">Informe o nome do cliente.</p>
                <p className="painel__sucesso">Alterações salvas.</p>
              </Demo>
            </div>

            <div className="ds-nota">
              <strong>Confirmação destrutiva.</strong> A pergunta aparece no lugar do botão, com a
              ação perigosa à direita. Nunca use <code>window.confirm</code> nem <code>alert</code>.
            </div>
          </Secao>

          <Secao
            id="acessibilidade"
            numero="07"
            titulo="Acessibilidade"
            descricao="Não é etapa final. Estas regras valem para cada tela nova, do primeiro rascunho."
          >
            <ul className="ds-lista">
              <li>
                <strong>Contraste.</strong> Texto normal a partir de 4,5:1. Texto fraco só sobre
                superfície clara, nunca sobre a lateral escura.
              </li>
              <li>
                <strong>Foco visível.</strong> Todo elemento clicável tem anel de foco de 2px com
                afastamento — o padrão já vem do CSS global.
              </li>
              <li>
                <strong>Alvo de toque.</strong> Mínimo de 44px de altura no celular. Botão pequeno
                demais é bug, não estilo.
              </li>
              <li>
                <strong>Nada só por cor.</strong> Status, erro e item ligado sempre têm texto ou
                ícone junto.
              </li>
              <li>
                <strong>Rótulo de verdade.</strong> Campo usa <code>label</code>; ícone sozinho
                leva <code>aria-label</code>.
              </li>
              <li>
                <strong>Movimento com respeito.</strong> Animações ficam atrás de{' '}
                <code>prefers-reduced-motion</code>.
              </li>
            </ul>
          </Secao>

          <Secao
            id="checklist"
            numero="08"
            titulo="Antes de criar"
            descricao="A ordem vale para tela, componente, cor ou texto novo."
          >
            <ol className="ds-checklist">
              <li>Já existe algo parecido nesta página? Se sim, use.</li>
              <li>Existe na tela real? Se não, crie com as classes e tokens daqui.</li>
              <li>Escolheu a paleta certa para o contexto (base, painel ou público)?</li>
              <li>Usou token em vez de hex, fonte e espaço soltos?</li>
              <li>Tem hover, foco, desabilitado e estado vazio?</li>
              <li>Funciona em 320px, no toque, sem hover?</li>
              <li>Registrou o padrão novo nesta página na mesma tarefa?</li>
            </ol>

            <div className="ds-nota ds-nota--forte">
              <strong>Governança.</strong> Este documento não é vitrine: é a fonte de consulta.
              Componente novo só entra depois de existir em tela real. Se a página e o código
              divergirem, o código está certo — e a página é atualizada na hora.
            </div>
          </Secao>

          <footer className="ds-rodape">
            <span>iCardápio · Design System v1.0</span>
            <span>Atualizado em 02/12/2026</span>
          </footer>
        </div>
      </main>
    </div>
  )
}
