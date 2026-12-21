import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Interruptor from '../componentes/admin/cardapio/Interruptor.jsx'
import MenuAcoes from '../componentes/admin/cardapio/MenuAcoes.jsx'
import {
  IconeAlca,
  IconeBusca,
  IconeCardapio,
  IconeEstrela,
  IconeExterno,
  IconeFoto,
  IconeLapis,
  IconeLixeira,
  IconeMais,
  IconePausa,
  IconeSetaBaixo,
  IconeSetaCima,
} from '../componentes/admin/cardapio/icones.jsx'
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
  { id: 'cardapio', numero: '07', titulo: 'Cardápio v2' },
  { id: 'acessibilidade', numero: '08', titulo: 'Acessibilidade' },
  { id: 'checklist', numero: '09', titulo: 'Antes de criar' },
]

const CORES_BASE = [
  { nome: 'Fundo', token: '--cor-fundo', valor: '#f6f3ec', uso: 'Fundo de tela' },
  { nome: 'Superfície', token: '--cor-superficie', valor: '#ffffff', uso: 'Cartão, campo, modal' },
  { nome: 'Borda', token: '--cor-borda', valor: '#e3e3df', uso: 'Contorno e divisória' },
  { nome: 'Texto', token: '--cor-texto', valor: '#0b0b0b', uso: 'Texto principal' },
  { nome: 'Texto fraco', token: '--cor-texto-fraco', valor: '#6e6e69', uso: 'Apoio e rótulo' },
  { nome: 'Destaque', token: '--cor-destaque', valor: '#f4500a', uso: 'Ação primária e marca' },
  { nome: 'Sucesso', token: '--cor-ok', valor: '#16a34a', uso: 'Ligado, concluído' },
  { nome: 'Alerta', token: '--cor-alerta', valor: '#8a6100', uso: 'Atenção, pendência' },
  { nome: 'Erro', token: '--cor-erro', valor: '#b4372c', uso: 'Falha e exclusão' },
  { nome: 'Neutro', token: '--cor-neutro', valor: '#b4b4ae', uso: 'Desligado, pausado' },
]

const CORES_PAINEL = [
  { nome: 'Fundo', token: '--painel-fundo', valor: '#f6f3ec', uso: 'Tela do painel' },
  { nome: 'Superfície', token: '--painel-superficie', valor: '#ffffff', uso: 'Cartão do painel' },
  { nome: 'Borda', token: '--painel-borda', valor: '#e3e3df', uso: 'Divisória do painel' },
  { nome: 'Texto', token: '--painel-texto', valor: '#0b0b0b', uso: 'Texto do painel' },
  { nome: 'Texto fraco', token: '--painel-fraco', valor: '#6e6e69', uso: 'Apoio do painel' },
  { nome: 'Lateral', token: '--painel-lateral', valor: '#0b0b0b', uso: 'Barra lateral' },
  { nome: 'Lateral texto', token: '--painel-lateral-texto', valor: '#b4b4ae', uso: 'Item da lateral' },
  { nome: 'Laranja', token: '--painel-laranja', valor: '#f4500a', uso: 'Acento do painel' },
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
  { nome: 'Novo', fundo: 'rgba(37, 99, 235, 0.1)', texto: '#1d4ed8' },
  { nome: 'Aceito', fundo: 'rgba(124, 58, 237, 0.1)', texto: '#6d28d9' },
  { nome: 'Preparando', fundo: 'rgba(244, 80, 10, 0.1)', texto: '#c63e05' },
  { nome: 'Pronto', fundo: 'rgba(22, 163, 74, 0.1)', texto: '#15803d' },
  { nome: 'Saiu para entrega', fundo: 'rgba(13, 148, 136, 0.1)', texto: '#0f766e' },
  { nome: 'Entregue', fundo: '#f3f3f1', texto: '#6e6e69' },
  { nome: 'Cancelado', fundo: 'rgba(180, 55, 44, 0.1)', texto: '#b4372c' },
]

const FAMILIAS = [
  {
    nome: 'Poppins',
    papel: 'Tudo: interface, título, número e público',
    token: '--fonte',
    amostra: 'Pedido #42 saiu para entrega',
    detalhe:
      'Uma família só no sistema inteiro. Os pesos são 400, 500, 600 e 700; número, preço e contagem usam tabular-nums para alinhar em coluna.',
    estilo: { fontFamily: 'var(--fonte)' },
  },
]

const ESCALA = [
  { papel: 'Título de página', valor: '26px / 600', fonte: 'Poppins' },
  { papel: 'Título de seção', valor: '16px / 600', fonte: 'Poppins' },
  { papel: 'Corpo', valor: '13–16px / 400', fonte: 'Poppins' },
  { papel: 'Apoio e ajuda', valor: '11–12px / 400', fonte: 'Poppins' },
  { papel: 'Micro e etiqueta', valor: '9–10px / 500', fonte: 'Poppins' },
]

const ESPACOS = [4, 8, 12, 16, 24, 32, 48]

const COMPONENTES = [
  'Botão',
  'Campo',
  'Etiqueta',
  'Selo',
  'Chip',
  'Interruptor',
  'Abas',
  'Cartão',
  'Aviso',
  'Menu de ações',
  'Estado vazio',
]

const ACOES_MENU_DEMO = [
  { rotulo: 'Editar', icone: <IconeLapis tamanho={15} />, aoClicar: () => {} },
  { rotulo: 'Pausar', icone: <IconePausa tamanho={15} />, aoClicar: () => {} },
  { rotulo: 'Mover para cima', icone: <IconeSetaCima tamanho={15} />, aoClicar: () => {}, desabilitado: true },
  { rotulo: 'Mover para baixo', icone: <IconeSetaBaixo tamanho={15} />, aoClicar: () => {} },
  { divisor: true },
  { rotulo: 'Excluir', icone: <IconeLixeira tamanho={15} />, aoClicar: () => {}, perigo: true },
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

function Demo({ nome, classe, children, largo = false, transborda = false, palcoClasse = '' }) {
  return (
    <div className={`ds-demo ${transborda ? 'ds-demo--transborda' : ''}`.trim()}>
      <div className="ds-demo__topo">
        <span className="ds-demo__nome">{nome}</span>
        {classe && <code className="ds-demo__classe">{classe}</code>}
      </div>
      <div
        className={`ds-demo__palco ${largo ? 'ds-demo__palco--largo' : ''} ${palcoClasse}`.trim()}
      >
        {children}
      </div>
    </div>
  )
}

function SelosDemo({ disponivel }) {
  return disponivel ? (
    <span className="cardapio-selo cardapio-selo--destaque">
      <IconeEstrela tamanho={8} />
      Em destaque
    </span>
  ) : (
    <span className="cardapio-selo cardapio-selo--indisponivel">Indisponível</span>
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
  const [statusDemo, setStatusDemo] = useState('todos')
  const [chipDemo, setChipDemo] = useState('todos')
  const [itemDemoLigado, setItemDemoLigado] = useState(true)
  const [categoriaDemoLigada, setCategoriaDemoLigada] = useState(true)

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
          <p className="ds-lateral__versao">v2.0 · 20/12/2026</p>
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
            <p className="ds-capa__selo">Documento vivo · atualizado em 20/12/2026</p>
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
                <dd>1</dd>
              </div>
              <div>
                <dt>Componentes</dt>
                <dd>11</dd>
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
              O status nunca aparece só por cor: sempre com o nome escrito. Cada etapa do quadro
              tem a sua família, do azul do pedido novo ao cinza do entregue.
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
            descricao="Uma família só, do painel ao cardápio público. Nenhuma fonte entra por gosto: os quatro pesos da Poppins cobrem interface, título e número."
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
            id="cardapio"
            numero="07"
            titulo="Cardápio v2"
            descricao="A tela de Cardápio estreou uma linguagem própria para listas de produtos: filtros em pílula, status segmentado, lista agrupada por categoria e menu de ações. As classes vivem em Cardapio.css e servem a qualquer lista administrativa."
          >
            <div className="ds-demos">
              <Demo nome="Cabeçalho de tela" classe=".cardapio__topo" largo>
                <div className="cardapio__topo">
                  <div className="cardapio__titulo-bloco">
                    <h3 className="cardapio__titulo">Cardápio</h3>
                    <p className="cardapio__subtitulo">
                      Ative, destaque e organize os itens e categorias do cardápio público.
                    </p>
                  </div>
                  <div className="cardapio__acoes-topo">
                    <button className="cardapio__botao cardapio__botao--claro" type="button">
                      <IconeExterno tamanho={12} />
                      Ver cardápio público
                    </button>
                    <button className="cardapio__botao cardapio__botao--laranja" type="button">
                      <IconeMais tamanho={11} />
                      Novo produto
                    </button>
                  </div>
                </div>
              </Demo>

              <Demo nome="Busca e status" classe=".cardapio-busca / .cardapio-status" largo>
                <div className="cardapio__filtros ds-cardapio-filtros">
                  <label className="cardapio-busca">
                    <IconeBusca tamanho={14} className="cardapio-busca__icone" />
                    <input
                      type="search"
                      placeholder="Buscar produto no cardápio"
                      aria-label="Buscar produto no cardápio (exemplo)"
                    />
                  </label>
                  <div
                    className="cardapio-status"
                    role="group"
                    aria-label="Filtrar por disponibilidade (exemplo)"
                  >
                    {[
                      { valor: 'todos', rotulo: 'Todos', contagem: 9 },
                      { valor: 'disponiveis', rotulo: 'Disponíveis', contagem: 7 },
                      { valor: 'indisponiveis', rotulo: 'Indisponíveis', contagem: 2 },
                    ].map((opcao) => (
                      <button
                        key={opcao.valor}
                        type="button"
                        className={`cardapio-status__botao ${
                          statusDemo === opcao.valor ? 'cardapio-status__botao--ativo' : ''
                        }`}
                        aria-pressed={statusDemo === opcao.valor}
                        onClick={() => setStatusDemo(opcao.valor)}
                      >
                        {opcao.rotulo}
                        <span className="cardapio-status__contagem">{opcao.contagem}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </Demo>

              <Demo nome="Chips de categoria" classe=".cardapio-chip" largo>
                <div className="cardapio-chips" role="group" aria-label="Filtrar por categoria (exemplo)">
                  <button
                    className={`cardapio-chip cardapio-chip--todos ${
                      chipDemo === 'todos' ? 'cardapio-chip--ativo' : ''
                    }`}
                    type="button"
                    aria-pressed={chipDemo === 'todos'}
                    onClick={() => setChipDemo('todos')}
                  >
                    Todos
                    <span className="cardapio-chip__contagem">9</span>
                  </button>
                  <button
                    className={`cardapio-chip cardapio-chip--categoria ${
                      chipDemo === 'pizzas' ? 'cardapio-chip--ativo' : ''
                    }`}
                    type="button"
                    aria-pressed={chipDemo === 'pizzas'}
                    onClick={() => setChipDemo('pizzas')}
                  >
                    Pizzas
                    <span className="cardapio-chip__contagem">4</span>
                  </button>
                  <button
                    className={`cardapio-chip cardapio-chip--destaques ${
                      chipDemo === 'destaques' ? 'cardapio-chip--ativo' : ''
                    }`}
                    type="button"
                    aria-pressed={chipDemo === 'destaques'}
                    onClick={() => setChipDemo('destaques')}
                  >
                    <IconeEstrela tamanho={12} className="cardapio-chip__estrela" />
                    Destaques
                    <span className="cardapio-chip__contagem">2</span>
                  </button>
                  <button
                    className="cardapio-chip cardapio-chip--nova"
                    type="button"
                    aria-label="Nova categoria"
                    title="Nova categoria"
                  >
                    <IconeMais tamanho={11} />
                    <span className="cardapio-chip__nova-texto">Nova categoria</span>
                  </button>
                </div>
              </Demo>

              <Demo nome="Selos" classe=".cardapio-selo">
                <span className="cardapio-selo cardapio-selo--destaque">
                  <IconeEstrela tamanho={8} />
                  Em destaque
                </span>
                <span className="cardapio-selo cardapio-selo--indisponivel">Indisponível</span>
              </Demo>

              <Demo nome="Interruptor de disponibilidade" classe=".cardapio-toggle">
                <Interruptor
                  ligado={itemDemoLigado}
                  onAlternar={() => setItemDemoLigado((valor) => !valor)}
                  rotulo="Produto disponível no cardápio (exemplo)"
                />
                <span className="ds-demo__rotulo">
                  {itemDemoLigado ? 'Disponível no cardápio' : 'Pausado no cardápio'}
                </span>
              </Demo>

              <Demo
                nome="Menu de ações (“…”)"
                classe=".cardapio-menu"
                palcoClasse="ds-palco-cardapio ds-palco-cardapio--menu"
                transborda
              >
                <MenuAcoes rotulo="Mais ações do produto (exemplo)" itens={ACOES_MENU_DEMO} />
                <span className="ds-demo__rotulo">
                  Abre para cima quando não cabe embaixo; fecha com clique fora, Esc ou ao escolher.
                </span>
              </Demo>

              <Demo
                nome="Lista agrupada (linha no desktop, cartão no tablet e no celular)"
                classe=".cardapio-lista"
                largo
                transborda
                palcoClasse="ds-palco-cardapio"
              >
                <div className="cardapio-lista ds-lista-demo">
                  <section className="cardapio-grupo">
                    <div className="cardapio-cat">
                      <span className="cardapio-cat__alca" aria-hidden="true">
                        <IconeAlca />
                      </span>
                      <span className="cardapio-cat__capa" aria-hidden="true">
                        <IconeCardapio tamanho={16} />
                      </span>
                      <span className="cardapio-cat__texto">
                        <span className="cardapio-cat__nome">Pizzas</span>
                        <span className="cardapio-cat__meta">4 itens · 3 disponíveis</span>
                      </span>
                      <span className="cardapio-cat__visivel">
                        {categoriaDemoLigada ? 'Visível' : 'Oculta'}
                      </span>
                      <Interruptor
                        ligado={categoriaDemoLigada}
                        onAlternar={() => setCategoriaDemoLigada((valor) => !valor)}
                        rotulo="Categoria visível no cardápio (exemplo)"
                      />
                      <div className="cardapio-cat__acoes">
                        <button
                          className="cardapio-icone"
                          type="button"
                          aria-label="Editar categoria Pizzas (exemplo)"
                          title="Editar categoria"
                        >
                          <IconeLapis tamanho={15} />
                        </button>
                        <MenuAcoes
                          rotulo="Mais ações da categoria Pizzas (exemplo)"
                          itens={ACOES_MENU_DEMO}
                        />
                      </div>
                    </div>

                    <ul className="cardapio-itens" aria-label="Itens de Pizzas (exemplo)">
                      <li className="cardapio-item">
                        <span className="cardapio-item__alca" aria-hidden="true">
                          <IconeAlca />
                        </span>
                        <span className="cardapio-item__foto">
                          <IconeFoto tamanho={22} />
                        </span>
                        <div className="cardapio-item__info">
                          <h4 className="cardapio-item__nome">Margherita</h4>
                          <p className="cardapio-item__desc">
                            Molho de tomate, muçarela e manjericão fresco
                          </p>
                          <span className="cardapio-item__selos cardapio-item__selos--desktop">
                            <SelosDemo disponivel={itemDemoLigado} />
                          </span>
                        </div>
                        <div className="cardapio-item__preco">
                          <span className="cardapio-item__preco-atual">R$ 49,90</span>
                          <s className="cardapio-item__preco-antigo">R$ 59,90</s>
                          <span className="cardapio-item__selos cardapio-item__selos--compacto">
                            <SelosDemo disponivel={itemDemoLigado} />
                          </span>
                        </div>
                        <div className="cardapio-item__rodape">
                          <Interruptor
                            ligado={itemDemoLigado}
                            onAlternar={() => setItemDemoLigado((valor) => !valor)}
                            rotulo="Margherita disponível no cardápio (exemplo)"
                          />
                          <span className="cardapio-item__estado">
                            {itemDemoLigado ? 'Disponível' : 'Indisponível'}
                          </span>
                        </div>
                        <div className="cardapio-item__acoes">
                          <button
                            className="cardapio-icone"
                            type="button"
                            aria-label="Editar Margherita (exemplo)"
                            title="Editar"
                          >
                            <IconeLapis tamanho={15} />
                          </button>
                          <MenuAcoes
                            rotulo="Mais ações para Margherita (exemplo)"
                            itens={ACOES_MENU_DEMO}
                          />
                        </div>
                      </li>
                    </ul>
                  </section>
                </div>
              </Demo>
            </div>

            <div className="ds-nota">
              <strong>Responsivo sem markup duplicado.</strong> O mesmo <code>.cardapio-item</code>{' '}
              é linha de 88px no desktop, cartão de duas colunas no tablet e cartão horizontal no
              celular. No celular a foto (88px) fica à esquerda, nome, preço e interruptor
              (com o status) no meio, e editar e “…” numa coluna fixa na lateral direita do
              cartão, centralizada. O arrastar só liga em ponteiro fino; no toque a ordem muda
              pelo menu “Mover para cima/baixo”. No celular, o cabeçalho troca a frase pela
              contagem e o chip “Nova categoria” vira botão redondo com “+”.
            </div>
            <div className="ds-nota">
              <strong>Modais do Cardápio.</strong> Produto e categoria usam{' '}
              <code>&lt;dialog&gt;</code> nativo com <code>.painel-modal</code> +{' '}
              <code>.cardapio-modal--produto</code> / <code>--categoria</code>: janela central no
              desktop e folha que sobe do rodapé no celular (alça, cantos 22px em cima). No
              celular, a foto vem antes dos campos e os ajustes ficam depois. A exclusão usa um
              diálogo próprio (<code>.cardapio-dialogo</code>), nunca <code>window.confirm</code>;
              quando a categoria ainda tem itens, o diálogo só oferece “Entendi”.
            </div>
          </Secao>

          <Secao
            id="acessibilidade"
            numero="08"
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
            numero="09"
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
            <span>iCardápio · Design System v2.0</span>
            <span>Atualizado em 20/12/2026</span>
          </footer>
        </div>
      </main>
    </div>
  )
}
