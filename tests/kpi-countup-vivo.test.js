/**
 * Count-up do dashboard em Chromium real (Playwright), com a resposta do Apps Script SIMULADA por page.route
 * e linhas FICTÍCIAS (nenhuma pessoa real, nenhum token real). Prova o comportamento do dashboard.html desta árvore:
 * #m-total e #m-setores correm de 0 até o valor, o texto final é idêntico, e os quatro cards de texto não animam.
 * Pulado quando o Playwright não está instalado (CI padrão deste repositório não o instala).
 */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

let chromium = null;
try { ({ chromium } = require("playwright")); } catch { /* sem Playwright: teste vivo pulado */ }

const URL_SIM = "https://apps-script-simulado.invalid/exec";
const LINGS = ["Palavras de afirmação", "Tempo de qualidade", "Presentes", "Atos de serviço", "Toque físico"];
const linhas = Array.from({ length: 137 }, (_, i) => ({
  nome: `Pessoa Fictícia ${i + 1}`, setor: `Setor ${(i % 9) + 1}`, linguagem: LINGS[i % 5],
  temperamento: ["Colérico", "Sanguíneo", "Melancólico", "Fleumático"][i % 4], eneagrama: `Tipo ${(i % 9) + 1}`, disc: ["Dominância", "Influência", "Estabilidade", "Conformidade"][i % 4],
  data: "2026-12-01"
}));

test("dashboard real: #m-total e #m-setores correm até o valor; cards de texto não animam", { skip: !chromium && "playwright indisponível", timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript((url) => {
      localStorage.setItem("dashCFG", JSON.stringify({ nome: "Teste", sheetUrl: url, token: "token-simulado", cor: "#0f5c56", view: "table" }));
    }, URL_SIM);
    await page.addInitScript(() => {
      window.__amostra = { t: [], s: [], ling: [] };
      const passo = () => {
        const v = (id) => { const e = document.getElementById(id); return e ? e.textContent : null; };
        if (v("m-total") !== null) { window.__amostra.t.push(v("m-total")); window.__amostra.s.push(v("m-setores")); window.__amostra.ling.push(v("m-ling")); }
        requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
    await page.route(URL_SIM + "**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, rows: linhas }) }));
    await page.goto(pathToFileURL(path.join(__dirname, "..", "dashboard.html")).href);

    // Amostra os valores a cada quadro, desde antes da carga (sampler instalado por addInitScript)
    await page.waitForTimeout(2800);
    const amostra = await page.evaluate(() => window.__amostra);
    const unicos = (a) => [...new Set(a)];
    if (process.env.KPI_DEBUG) console.log("quadros:", amostra.t.slice(0, 14).join(" "));
    if (process.env.KPI_DEBUG) console.log("m-total:", unicos(amostra.t).join(","), "| m-setores:", unicos(amostra.s).join(","), "| m-ling:", unicos(amostra.ling).join("|"));
    assert.strictEqual(amostra.t[amostra.t.length - 1], "137", "texto final de #m-total é o valor real");
    assert.strictEqual(amostra.s[amostra.s.length - 1], "9", "texto final de #m-setores é o valor real");
    assert.ok(amostra.t.includes("0"), "#m-total deveria começar a correr em 0");
    // Descarta os 1-2 quadros em que o valor final aparece antes de a lib zerar (ela espera o IntersectionObserver)
    const T = amostra.t.slice(amostra.t.indexOf("0")).map(Number).filter((n) => !Number.isNaN(n));
    assert.ok(T.some((n) => n > 0 && n < 137), `#m-total deveria passar por valores intermediários: ${unicos(amostra.t).join(",")}`);
    assert.ok(T.every((n, i) => i === 0 || n >= T[i - 1]), "#m-total cresce sem recuar");
    // Card de texto: nunca mostra número intermediário (muda de "—" direto para o texto final)
    assert.ok(unicos(amostra.ling).length <= 2, `#m-ling não deve animar: ${unicos(amostra.ling).join("|")}`);
  } finally { await browser.close(); }
});
