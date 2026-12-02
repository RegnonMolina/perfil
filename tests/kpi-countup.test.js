/**
 * Count-up padrão dos KPIs (2026-12-02, padrão para todo o ecossistema).
 * Garante que o dashboard carrega a biblioteca, registra os seletores dos números-resumo
 * e que esses seletores casam com elementos que existem no HTML.
 * Fonte única da biblioteca: Planilha_Mestra/_COMUM_WEBAPPS/kpi-countup.js (aqui só a cópia).
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(raiz, "dashboard.html"), "utf8");
const lib = require("../kpi-countup.js");

test("dashboard carrega kpi-countup.js antes de registrar os seletores", () => {
  const iLib = html.indexOf('<script src="kpi-countup.js"></script>');
  const iAuto = html.indexOf("KpiCountUp.auto(");
  assert.ok(iLib > 0, "script da biblioteca ausente");
  assert.ok(iAuto > iLib, "KpiCountUp.auto precisa vir depois da biblioteca");
});

test("lista de seletores não é vazia e cada id existe no HTML", () => {
  const m = /KpiCountUp\.auto\('([^']+)'\)/.exec(html);
  assert.ok(m, "chamada KpiCountUp.auto('...') não encontrada");
  const ids = m[1].split(",").map((s) => s.trim());
  assert.ok(ids.length > 0);
  for (const sel of ids) {
    assert.match(sel, /^#[\w-]+$/);
    assert.ok(html.includes(`id="${sel.slice(1)}"`), `elemento ${sel} não existe no dashboard`);
  }
});

test("números-resumo do dashboard são animáveis e o traço de vazio não é", () => {
  assert.ok(lib._quebrar("42"));
  assert.ok(lib._quebrar("1.234"));
  assert.strictEqual(lib._quebrar("—"), null);
});
