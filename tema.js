/**
 * ============================================================
 *  TEMA E MARCA  (padrão visual v2 do CMS/BNI)
 * ============================================================
 *
 * Aplica em <html>, antes da primeira pintura (sem lampejo):
 *   - data-tema  = "auto" | "claro" | "escuro"  (chave única "cms-tema" no
 *                  localStorage; padrão "auto", que segue o sistema operacional);
 *   - data-marca = "bni" quando o config.js pede a marca BNI. Marca CMS é o
 *                  padrão dos tokens e não precisa de atributo.
 *
 * Os valores de cor vêm de tokens-v2.css (cópia do gerado em
 * Planilha_Mestra/_PADRAO_V2). Este arquivo não tem nenhuma cor própria.
 *
 * Configuração em config.js (uma linha por organização):
 *   marca: "cms"            // "cms" (verde-petróleo), "bni" (vermelho) ou
 *                           // "personalizada" (usa corSecundaria como acento)
 *
 * Carregar logo depois do config.js e antes do CSS da página:
 *   <script src="config.js"></script>
 *   <script src="tema.js"></script>
 */
(function () {
  "use strict";

  var CHAVE = "cms-tema";
  var VALORES = ["auto", "claro", "escuro"];
  var ROTULO = { auto: "Tema: automático", claro: "Tema: claro", escuro: "Tema: escuro" };
  var raiz = document.documentElement;
  var cfg = window.CONFIG_ESCOLA || {};

  function lerTema() {
    var v = "auto";
    try { v = localStorage.getItem(CHAVE) || "auto"; } catch (e) { /* navegação privada: segue o padrão */ }
    return VALORES.indexOf(v) === -1 ? "auto" : v;
  }

  function aplicarTema(v) {
    raiz.setAttribute("data-tema", v);
    var botoes = document.querySelectorAll("[data-tema-botao]");
    for (var i = 0; i < botoes.length; i++) atualizarBotao(botoes[i], v);
  }

  function definirTema(v) {
    if (VALORES.indexOf(v) === -1) v = "auto";
    try { localStorage.setItem(CHAVE, v); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
    aplicarTema(v);
  }

  /**
   * Marca efetiva de uma configuração. Um config.js antigo (clonado antes do
   * campo "marca") com cor secundária própria continua "personalizada", para a
   * atualização não trocar a identidade da organização sem aviso.
   * @param {object} c - CONFIG_ESCOLA.
   * @return {string} "cms", "bni" ou "personalizada".
   */
  function marcaEfetiva(c) {
    c = c || {};
    if (c.marca) return c.marca;
    // Cores secundárias que já foram padrão do CMS e do BNI (só comparação).
    var sec = String(c.corSecundaria || "").toLowerCase();
    // Padrões do BNI (antigo e v2): clone BNI sem o campo "marca" continua BNI.
    if (sec === "#e04b60" || sec === "#8e1a1a") return "bni"; // hex-ok: valores do BNI só para comparar
    var cms = ["#0b4741", "#0a4642", "#0b7a4b"]; // hex-ok: valores antigos do CMS só para comparar
    return sec && cms.indexOf(sec) === -1 ? "personalizada" : "cms";
  }

  // Marca: "bni" liga o acento vermelho; "cms" e "personalizada" ficam no padrão.
  if (marcaEfetiva(cfg) === "bni") raiz.setAttribute("data-marca", "bni");
  aplicarTema(lerTema());

  /**
   * Acento próprio para uma organização que não é CMS nem BNI. Só o acento
   * muda (estrutura, estados e contraste do restante seguem os tokens).
   * Cabe a quem escolhe a cor garantir 4,5:1 contra o fundo nos dois temas.
   * @param {string} cor - "#RRGGBB"; vazio remove a personalização.
   */
  function corPersonalizada(cor) {
    var s = raiz.style;
    var nomes = ["--accent", "--accent-strong", "--accent-soft", "--accent-hover", "--on-accent"];
    if (!/^#[0-9a-fA-F]{6}$/.test(cor || "")) {
      nomes.forEach(function (n) { s.removeProperty(n); });
      return;
    }
    var r = parseInt(cor.slice(1, 3), 16), g = parseInt(cor.slice(3, 5), 16), b = parseInt(cor.slice(5, 7), 16);
    // Luminância relativa (WCAG) para escolher o texto legível sobre o acento.
    function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    var lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    s.setProperty("--accent", cor);
    s.setProperty("--accent-strong", "color-mix(in srgb, var(--accent) 70%, var(--ink))");
    s.setProperty("--accent-soft", "color-mix(in srgb, var(--accent) 14%, var(--surface))");
    // Hover acompanha o texto: texto branco escurece o fundo; texto escuro clareia.
    s.setProperty("--accent-hover", lum > 0.18
      ? "color-mix(in srgb, var(--accent) 80%, #fff)" // hex-ok: mistura fixa para clarear
      : "color-mix(in srgb, var(--accent) 80%, #000)"); // hex-ok: mistura fixa para escurecer
    // Texto sobre o acento: valores FIXOS (nao seguem o tema), senao o escuro inverte e perde contraste.
    // Limiar 0.18 e o ponto em que escuro e branco dao o mesmo contraste.
    s.setProperty("--on-accent", lum > 0.18 ? "#16211f" : "#ffffff"); // hex-ok: texto fixo sobre acento personalizado
  }

  function atualizarBotao(btn, v) {
    btn.setAttribute("aria-label", ROTULO[v] + " (clique para alternar)");
    btn.setAttribute("title", ROTULO[v]);
    var uso = btn.querySelector("use");
    if (uso) uso.setAttribute("href", v === "escuro" ? "#i-lua" : v === "claro" ? "#i-sol" : "#i-painel");
  }

  /**
   * Botão que alterna auto, claro e escuro. Usa o ícone do sprite da própria
   * página (i-sol, i-lua e i-painel para o automático).
   * @param {string} classe - Classe CSS do botão (cada tela estiliza o seu).
   * @return {HTMLButtonElement}
   */
  function criarBotao(classe) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = classe || "";
    btn.setAttribute("data-tema-botao", "");
    btn.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-painel"/></svg>';
    atualizarBotao(btn, lerTema());
    btn.addEventListener("click", function () {
      // Lê o tema aplicado no <html>: sem localStorage, lerTema() sempre devolveria "auto".
      var atual = raiz.getAttribute("data-tema") || lerTema();
      definirTema(VALORES[(VALORES.indexOf(atual) + 1) % VALORES.length]);
    });
    return btn;
  }

  /**
   * Páginas sem a barra superior (organização que desligou o menubar) ainda
   * precisam do alternador: coloca um botão em "host" depois do carregamento,
   * se a barra não tiver trazido o dela.
   * @param {string} seletor - Onde colocar o botão.
   * @param {string} classe - Classe CSS do botão.
   */
  function garantirBotao(seletor, classe) {
    window.addEventListener("load", function () {
      if (document.querySelector("[data-tema-botao]")) return;
      var host = document.querySelector(seletor);
      if (host) host.appendChild(criarBotao(classe));
    });
  }

  window.CmsTema = {
    obter: lerTema,
    definir: definirTema,
    criarBotao: criarBotao,
    garantirBotao: garantirBotao,
    corPersonalizada: corPersonalizada,
    marcaEfetiva: marcaEfetiva
  };
})();
