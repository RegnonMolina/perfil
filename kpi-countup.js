/**
 * KPI count-up padrão do ecossistema (2026-12-02, pedido do Regnon: "count-up padrão para todos os KPIs").
 * v2 (2026-12-02): anima NÓ DE TEXTO por nó de texto (nunca troca o nó, só o nodeValue), aceita frações
 * "197/693 · 28%" e decimal com ponto ("59.5%").
 *
 * FONTE ÚNICA. Editar só aqui e rodar `_COMUM_WEBAPPS/sincronizar.ps1` (copia para os web apps do Apps Script
 * como `KpiCountUp.html` e para os projetos Next.js como `public/kpi-countup.js`).
 *
 * Como funciona (sem mexer na função que desenha cada KPI):
 *   KpiCountUp.auto('.metric-value, .kpi-valor');
 * Um MutationObserver vigia os elementos que casam com o seletor. Quando o texto de um deles muda para algo com
 * número, cada número "corre" de 0 (primeira vez, ao entrar na tela) ou do valor anterior (atualização) até o
 * valor final, mantendo prefixo, sufixo, casas decimais e separadores ("R$ 1.234,56", "12,5%", "59.5%", "3 | 2").
 * O texto final é SEMPRE o texto original, byte a byte.
 *
 * Regras de segurança:
 *  - respeita prefers-reduced-motion (valor direto);
 *  - anima os nós de texto que são FILHOS DIRETOS do elemento; elementos filhos (spinner, <small>, ícones) ficam
 *    intactos, e como o nó de texto é o mesmo, o React/outro framework continua dono dele;
 *  - ignora hora ("10:30"), data completa ("12/05/2026") e telefone/código com hífen ("99123-4567");
 *  - `data-countup="off"` no elemento desliga; `data-countup="on"` força mesmo fora do seletor;
 *  - nunca lança erro para a tela: qualquer falha deixa o texto original.
 *
 * Contrato para quem escreve o JSX/HTML do KPI: o número e seu texto vizinho devem ficar num ÚNICO nó de
 * texto (template string: {`${a} de ${b}`}); texto montado em vários nós ({a} de {b}) também anima, cada número
 * no seu nó, e o React segue funcionando porque o nó nunca é trocado.
 */
(function (global) {
  'use strict';

  var DURACAO_ENTRADA = 900;   // ms, primeira exibição
  var DURACAO_ATUALIZA = 600;  // ms, valor mudou depois de já exibido
  // Milhar com ponto ("1.234.567[,89]"), decimal com ponto de 1-2 casas ("59.5", "12.50"), ou inteiro/decimal com vírgula.
  var NUM = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+\.\d{1,2}(?![\d.]\d)|\d+(?:,\d+)?/g;
  // Hora (10:30), data completa (12/05/2026, 12/05/26) e telefone/código com hífen (99123-4567): não animar.
  var PROIBIDO = /\d:\d\d|\d{1,2}\/\d{1,2}\/\d{2,4}|\d-\d/;

  /** "1.234,56" -> 1234.56 ; "59.5" -> 59.5 */
  function lerNumero(tok) {
    if (tok.indexOf(',') < 0 && /^\d+\.\d{1,2}$/.test(tok)) return parseFloat(tok);
    return parseFloat(tok.replace(/\./g, '').replace(',', '.'));
  }

  /** Forma do token: separador decimal ('.' ou ',' ou ''), casas e se tem milhar. */
  function formaDe(tok) {
    if (tok.indexOf(',') >= 0) return { dec: ',', casas: tok.length - tok.indexOf(',') - 1, milhar: tok.indexOf('.') >= 0 };
    if (/^\d+\.\d{1,2}$/.test(tok)) return { dec: '.', casas: tok.length - tok.indexOf('.') - 1, milhar: false };
    return { dec: '', casas: 0, milhar: tok.indexOf('.') >= 0 };
  }

  /** Formata mantendo a forma do token original. Sem Intl (o ICU do servidor e o do navegador divergem). */
  function formatar(n, forma) {
    var v = Math.abs(n).toFixed(forma.casas);
    var p = v.split('.');
    var inteiro = forma.milhar ? p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') : p[0];
    return forma.casas > 0 ? inteiro + (forma.dec || ',') + p[1] : inteiro;
  }

  /**
   * Quebra o texto em pedaços: { t: 'txt', v } e { t: 'num', v, forma, tok }.
   * Devolve null quando o texto não deve animar.
   */
  function quebrar(texto) {
    if (!texto || PROIBIDO.test(texto)) return null;
    var partes = [], ultimo = 0, achou = false, m;
    NUM.lastIndex = 0;
    while ((m = NUM.exec(texto))) {
      if (m.index > ultimo) partes.push({ t: 'txt', v: texto.slice(ultimo, m.index) });
      var v = lerNumero(m[0]);
      if (!isFinite(v)) return null;
      // Zeros à esquerda ("007") ou número gigante (ids, CPF/CNPJ) não são KPI: não animar.
      if (/^0\d/.test(m[0]) || m[0].replace(/\D/g, '').length > 12) return null;
      partes.push({ t: 'num', v: v, forma: formaDe(m[0]), tok: m[0] });
      ultimo = m.index + m[0].length;
      achou = true;
    }
    if (!achou) return null;
    if (ultimo < texto.length) partes.push({ t: 'txt', v: texto.slice(ultimo) });
    return partes;
  }

  /** Texto no instante p (0..1) indo de `de` (array de números ou null = zeros) até o valor final. */
  function montar(partes, de, p) {
    var i = 0, s = '';
    for (var k = 0; k < partes.length; k++) {
      var x = partes[k];
      if (x.t === 'txt') { s += x.v; continue; }
      var ini = de && de[i] != null ? de[i] : 0;
      i++;
      s += formatar(ini + (x.v - ini) * p, x.forma);
    }
    return s;
  }

  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }

  function reduzMovimento() {
    try { return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  var temDom = typeof global.document !== 'undefined' && typeof global.MutationObserver !== 'undefined';

  // ---------------- DOM ----------------
  var estado = typeof WeakMap !== 'undefined' ? new WeakMap() : null; // nó de texto -> estado
  var estadoEl = typeof WeakMap !== 'undefined' ? new WeakMap() : null; // elemento -> { pendentes }
  var observadorMut = null;
  var observadorVis = null;
  var seletores = [];

  function casa(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getAttribute('data-countup') === 'off') return false;
    if (el.getAttribute('data-countup') === 'on') return true;
    for (var i = 0; i < seletores.length; i++) {
      try { if (el.matches(seletores[i])) return true; } catch (e) { /* seletor inválido */ }
    }
    return false;
  }

  function dadosDe(no) {
    var d = estado.get(no);
    if (!d) { d = { final: null, valores: null, raf: 0 }; estado.set(no, d); }
    return d;
  }

  function parar(d) {
    if (d.raf) { global.cancelAnimationFrame(d.raf); d.raf = 0; }
  }

  function escrever(no, texto) {
    if (no.nodeValue !== texto) no.nodeValue = texto;
  }

  function descartarEco() { if (observadorMut) observadorMut.takeRecords(); }

  /** Anima um nó de texto até o texto atual dele. */
  function animarNo(no, el) {
    var d = dadosDe(no);
    var texto = no.nodeValue;
    if (texto === d.final) return;                            // mudança causada por nós mesmos
    var partes = quebrar(texto);
    if (!partes) { parar(d); d.final = texto; d.valores = null; return; }

    var primeira = d.valores == null;
    d.final = texto;
    parar(d);

    var alvo = partes.filter(function (x) { return x.t === 'num'; }).map(function (x) { return x.v; });
    var de = primeira ? null : d.valores;
    d.valores = alvo;

    if (reduzMovimento() || typeof global.requestAnimationFrame !== 'function') return; // texto já está final

    var correr = function () {
      var dur = primeira ? DURACAO_ENTRADA : DURACAO_ATUALIZA;
      var ini = null;
      var passo = function (t) {
        if (ini == null) ini = t;
        var p = Math.min(1, (t - ini) / dur);
        if (p >= 1) { escrever(no, texto); d.raf = 0; descartarEco(); return; }
        escrever(no, montar(partes, de, easeOut(p)));
        descartarEco();                                      // descarta o eco das nossas próprias escritas
        d.raf = global.requestAnimationFrame(passo);
      };
      escrever(no, montar(partes, de, 0));
      descartarEco();
      d.raf = global.requestAnimationFrame(passo);
    };

    // Primeira exibição: espera o KPI aparecer na tela (aba escondida/rolagem) para a contagem ser vista.
    if (primeira && typeof global.IntersectionObserver !== 'undefined') {
      var e = estadoEl.get(el);
      if (!e) { e = { pendentes: [] }; estadoEl.set(el, e); }
      e.pendentes.push(correr);
      if (!observadorVis) {
        observadorVis = new global.IntersectionObserver(function (entradas) {
          entradas.forEach(function (en) {
            if (!en.isIntersecting) return;
            observadorVis.unobserve(en.target);
            var ee = estadoEl.get(en.target);
            if (ee && ee.pendentes.length) {
              var fs = ee.pendentes; ee.pendentes = [];
              fs.forEach(function (f) { try { f(); } catch (x) { /* ignora */ } });
            }
          });
        });
      }
      observadorVis.observe(el);
    } else {
      correr();
    }
  }

  /** Anima os nós de texto filhos diretos do elemento KPI. */
  function atualizar(el) {
    var nos = el.childNodes;
    for (var i = 0; i < nos.length; i++) {
      if (nos[i].nodeType === 3 && nos[i].nodeValue && /\d/.test(nos[i].nodeValue)) animarNo(nos[i], el);
    }
  }

  function varrer(raiz) {
    if (!raiz) return;
    if (raiz.nodeType === 1 && casa(raiz)) atualizar(raiz);
    if (raiz.querySelectorAll) {
      var lista = raiz.querySelectorAll(seletores.concat('[data-countup="on"]').join(','));
      for (var i = 0; i < lista.length; i++) if (casa(lista[i])) atualizar(lista[i]);
    }
  }

  /** Elemento KPI que contém (ou é) este nó, se houver. */
  function kpiDe(no) {
    var el = no && no.nodeType === 3 ? no.parentElement : no;
    while (el && el.nodeType === 1) {
      if (casa(el)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function aoMudar(registros) {
    var vistos = [];
    function marcar(el) { if (el && vistos.indexOf(el) < 0) { vistos.push(el); atualizar(el); } }
    for (var i = 0; i < registros.length; i++) {
      var r = registros[i];
      marcar(kpiDe(r.target));
      if (r.addedNodes) {
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1) varrer(n);
          else if (n.nodeType === 3) marcar(kpiDe(n));
        }
      }
    }
  }

  /**
   * Liga o count-up para os elementos que casam com o seletor (aceita vários: 'a, b').
   * Pode ser chamada mais de uma vez; os seletores se somam.
   */
  function auto(seletor, raiz) {
    if (!temDom || !estado) return;
    try {
      if (seletor) seletores.push(seletor);
      var base = raiz || global.document.body || global.document.documentElement;
      if (!observadorMut) {
        observadorMut = new global.MutationObserver(aoMudar);
        observadorMut.observe(base, { childList: true, subtree: true, characterData: true });
      }
      varrer(base);
    } catch (e) { /* nunca quebrar a tela */ }
  }

  var api = {
    auto: auto,
    versao: 2,
    // Expostos para teste e para quem precisar formatar igual:
    _quebrar: quebrar, _montar: montar, _formatar: formatar, _lerNumero: lerNumero, _formaDe: formaDe,
  };
  global.KpiCountUp = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
