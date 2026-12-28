"use strict";
/* Página de mapeamento. Usa $, $$, fmt e guarda, definidos em site.js. */
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lerSalvo = k => { try { return JSON.parse(guarda.ler(k)); } catch { return null; } };
function baixarArquivo(nome, tipo, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function planilha(nome, linhas) {
  const cel = v => { let s = typeof v === "number" ? String(+v.toFixed(2)).replace(".", ",") : String(v); if (typeof v !== "number" && /^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  baixarArquivo(nome, "text/csv;charset=utf-8", "\ufeff" + linhas.map(l => l.map(cel).join(";")).join("\r\n"));
}

/* ---------- Modelador ---------- */
const DEST = {
  elimina: ["Eliminar", "pes", "Confirmar com o responsável que a etapa não é exigida."],
  pessoa: ["Pessoa", "pes", ""],
  padroniza: ["Pessoa", "pes", "Padronizar o procedimento antes de automatizar."],
  confere: ["Pessoa", "pes", "Definir como o resultado será conferido."],
  dados: ["Pessoa", "pes", "Anonimizar ou tratar os dados antes de usar IA."],
  semganho: ["Pessoa", "pes", "Sem redução de tempo prevista."],
  codigo: ["Código", "cod", "Testar com caso de resultado conhecido."],
  ia: ["IA com validação", "ia", "Validar a minuta contra a fonte."],
};
function destinar(e) {
  if (e.nec === "nao") return "elimina";
  if (e.nat === "julgamento" || e.nat === "verificacao") return "pessoa";
  if (e.pad === "nao") return "padroniza";
  if (e.ver === "nao") return "confere";
  if (e.nat === "texto" && e.dado === "pessoal") return "dados";
  if (e.prev >= e.min) return "semganho";
  return e.nat === "regra" ? "codigo" : "ia";
}
const previsto = e => ({ elimina: 0, pessoa: e.prev, codigo: e.prev, ia: e.prev })[destinar(e)] ?? e.min;
const condicao = e => { const d = destinar(e); return DEST[d][2] + ((d === "ia" || d === "codigo") && e.dado !== "publico" ? " Exige ambiente autorizado para esses dados." : ""); };

const etapa = (id, nome, resp, nat, min, prev, esp = 0, x = {}) => ({ id, nome, resp, nat, min, prev, esp, nec: "sim", pad: "sim", ver: "sim", dado: "publico", ret: 0, ...x });
const EXEMPLO = () => ({ nome: "Elaborar boletim mensal de indicadores", vol: 1, etapas: [
  etapa(1, "Obter a base de dados", "Pesquisador", "regra", 30, 5, 1),
  etapa(2, "Tratar e consolidar os dados", "Pesquisador", "regra", 90, 30),
  etapa(3, "Digitar em planilha paralela", "Pesquisador", "regra", 45, 0, 0, { nec: "nao" }),
  etapa(4, "Calcular os indicadores", "Pesquisador", "regra", 60, 10),
  etapa(5, "Elaborar tabelas e gráficos", "Pesquisador", "regra", 60, 15),
  etapa(6, "Redigir os destaques", "Pesquisador", "texto", 90, 40),
  etapa(7, "Revisar dados e texto", "Revisor técnico", "verificacao", 40, 50, 2, { ret: 6 }),
  etapa(8, "Aprovar a publicação", "Coordenação", "julgamento", 20, 20, 2),
  etapa(9, "Publicar e arquivar", "Pesquisador", "regra", 20, 10),
] });
const etapaValida = e => e && Number.isFinite(e.id) && typeof e.nome === "string" && typeof e.resp === "string" && ["regra", "texto", "verificacao", "julgamento"].includes(e.nat) && [e.min, e.prev, e.esp].every(Number.isFinite);

/* Converte etapas em nós e raias do fluxograma */
function modelar(p, versao) {
  const nos = [], raias = [];
  const raia = (nome, tipo) => { let i = raias.findIndex(r => r.nome === nome && r.tipo === tipo); if (i < 0) i = raias.push({ nome, tipo }) - 1; return i; };
  const novo = versao === "novo", lista = p.etapas.filter(e => !novo || e.nec !== "nao");
  lista.forEach(e => raia(e.resp, "pes"));
  const dest = lista.map(e => novo ? destinar(e) : "pessoa");
  if (dest.includes("codigo")) raia("Código", "cod");
  if (dest.includes("ia")) raia("IA generativa", "ia");
  lista.forEach((e, i) => {
    const d = dest[i], espera = e.esp ? `espera ${fmt(e.esp, e.esp % 1 ? 1 : 0)} d` : "", t = novo ? previsto(e) : e.min;
    const meta = [`${fmt(t, 0)} min`, espera].filter(Boolean).join(" · ");
    if (d === "ia") {
      nos.push({ de: e.id, raia: raia("IA generativa", "ia"), tipo: "ia", texto: e.nome + " (minuta)", meta: espera });
      nos.push({ raia: raia(e.resp, "pes"), tipo: "pes", texto: "Validar e concluir a minuta", meta: `${fmt(t, 0)} min` });
    } else nos.push({ de: e.id, raia: d === "codigo" ? raia("Código", "cod") : raia(e.resp, "pes"), tipo: d === "codigo" ? "cod" : "pes", texto: e.nome, meta });
    if (e.nat === "verificacao" && e.ret) nos.push({ raia: raia(e.resp, "pes"), decisao: true, volta: e.ret });
  });
  return { nos, raias };
}
function desenharFluxo(alvo, p, versao) {
  const { nos, raias } = modelar(p, versao);
  if (!nos.length) { alvo.innerHTML = "<p>Inclua a primeira etapa para gerar o fluxograma.</p>"; return; }
  const voltas = nos.filter(n => n.decisao).length, calha = voltas ? 14 + voltas * 12 : 4;
  const W = Math.max(alvo.clientWidth || 700, raias.length * 122 + calha), lw = (W - calha) / raias.length, nw = Math.min(lw - 16, 214);
  const quebrar = (t, larg, px) => { const m = Math.max(6, Math.floor(larg / px)), l = [""]; t.split(/\s+/).forEach(w => { while (w.length > m) { l.push(w.slice(0, m - 1) + "-"); w = w.slice(m - 1); } const c = l[l.length - 1]; if (c && (c + " " + w).length > m) l.push(w); else l[l.length - 1] = c ? c + " " + w : w; }); return l.filter(Boolean); };
  const cab = raias.map(r => quebrar(r.nome, lw - 12, 7.6)), hc = Math.max(...cab.map(c => c.length)) * 16 + 16, vao = 30;
  const cx = r => r * lw + lw / 2;
  let y = hc + 16;
  const inicio = { x: cx(nos[0].raia), y: y + 10 }; y += 20 + vao;
  nos.forEach(n => {
    n.x = cx(n.raia);
    if (n.decisao) { n.h = 52; n.w = 104; } else { n.l = quebrar(n.texto, nw - 14, 6.7); n.h = n.l.length * 16 + (n.meta ? 17 : 0) + 14; n.w = nw; }
    n.y = y; y += n.h + vao;
  });
  const fim = { x: nos[nos.length - 1].x, y: y + 10 }, H = y + 36;
  const cor = t => `var(--c-${t})`, seta = `marker-end="url(#ponta)"`;
  let g = "", s = "";
  raias.forEach((r, i) => {
    g += `<rect x="${i * lw}" y="0" width="${lw}" height="${H}" fill="${i % 2 ? "var(--fundo)" : "var(--claro)"}" stroke="var(--linha)"/><rect x="${i * lw}" y="0" width="${lw}" height="${hc}" fill="${cor(r.tipo)}"/>`;
    cab[i].forEach((t, k) => g += `<text x="${cx(i)}" y="${hc / 2 + 5 + (k - (cab[i].length - 1) / 2) * 16}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--fundo)">${esc(t)}</text>`);
  });
  const liga = (a, ya, b, yb) => { const m = ya + 14; return a === b ? `M${a} ${ya}V${yb - 2}` : `M${a} ${ya}V${m}H${b}V${yb - 2}`; };
  s += `<path d="${liga(inicio.x, inicio.y + 10, nos[0].x, nos[0].y)}" ${seta}/>`;
  let nv = 0, rot = "";
  nos.forEach((n, i) => {
    const q = nos[i + 1], b = q ? [q.x, q.y] : [fim.x, fim.y - 11];
    s += `<path d="${liga(n.x, n.y + n.h, ...b)}" ${seta}/>`;
    if (n.decisao) {
      rot += `<text x="${n.x + 7}" y="${n.y + n.h + 12}" font-size="12" fill="var(--tinta)">Sim</text><text x="${n.x + n.w / 2 + 4}" y="${n.y + n.h / 2 - 6}" font-size="12" fill="var(--tinta)">Não</text>`;
      const alvoN = nos.find(k => k.de === n.volta) || nos[Math.max(0, i - 1)], xc = W - calha + 10 + nv++ * 12;
      s += `<path d="M${n.x + n.w / 2} ${n.y + n.h / 2}H${xc}V${alvoN.y + alvoN.h / 2}H${alvoN.x + alvoN.w / 2 + 2}" stroke-dasharray="5 4" ${seta}/>`;
    }
  });
  g += `<g fill="none" stroke="var(--suave)" stroke-width="1.5">${s}</g>`;
  g += `<circle cx="${inicio.x}" cy="${inicio.y}" r="10" fill="var(--fundo)" stroke="var(--tinta)" stroke-width="2"/><circle cx="${fim.x}" cy="${fim.y}" r="10" fill="var(--fundo)" stroke="var(--tinta)" stroke-width="4"/>`;
  nos.forEach(n => {
    if (n.decisao) { const a = n.w / 2, b = n.h / 2; g += `<path d="M${n.x} ${n.y}l${a} ${b}l${-a} ${b}l${-a} ${-b}z" fill="var(--fundo)" stroke="var(--tinta)" stroke-width="1.5"/><text x="${n.x}" y="${n.y + b + 4}" text-anchor="middle" font-size="12" fill="var(--tinta)">Conforme?</text>`; return; }
    g += `<rect x="${n.x - n.w / 2}" y="${n.y}" width="${n.w}" height="${n.h}" rx="6" fill="var(--fundo)" stroke="${cor(n.tipo)}" stroke-width="2"/>`;
    n.l.forEach((t, k) => g += `<text x="${n.x}" y="${n.y + 20 + k * 16}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--tinta)">${esc(t)}</text>`);
    if (n.meta) g += `<text x="${n.x}" y="${n.y + 21 + n.l.length * 16}" text-anchor="middle" font-size="12" fill="var(--suave)">${esc(n.meta)}</text>`;
  });
  const desc = nos.filter(n => !n.decisao).map(n => `${n.texto} (${raias[n.raia].nome})`).join("; ");
  alvo.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Open Sans, Arial, sans-serif" role="img" aria-label="${esc("Fluxograma em raias. " + desc)}"><defs><marker id="ponta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--suave)"/></marker></defs>${g}${rot}</svg>`;
  if (W > alvo.clientWidth) { alvo.insertAdjacentHTML("afterbegin", `<p class="rolagem">Deslize lateralmente para ver todas as raias.</p>`); alvo.scrollLeft = inicio.x - alvo.clientWidth / 2; }
}

const salvoP = lerSalvo("processo");
let proc = salvoP && typeof salvoP.nome === "string" && Number.isFinite(salvoP.vol) && Array.isArray(salvoP.etapas) && salvoP.etapas.every(etapaValida) ? salvoP : EXEMPLO();
let versao = "atual", edita = 0;
const fp = $("#p-form"), alvoFluxo = $("#p-fluxo");
const totais = () => { const s = f => proc.etapas.reduce((a, e) => a + f(e), 0); return { a: s(e => e.min), n: s(previsto), esp: s(e => e.esp), espN: s(e => e.nec === "nao" ? 0 : e.esp) }; };
function opcoesRetorno(valor = 0) {
  fp.elements.ret.innerHTML = `<option value="0">Não há retorno</option>` + proc.etapas.filter(e => e.id !== edita).map(e => `<option value="${e.id}">${esc(e.nome)}</option>`).join("");
  fp.elements.ret.value = String(valor); if (fp.elements.ret.selectedIndex < 0) fp.elements.ret.value = "0";
  $("#p-ret").hidden = fp.elements.nat.value !== "verificacao";
}
function modoEtapa(id) {
  edita = id; $("[type=submit]", fp).textContent = id ? "Salvar etapa" : "Incluir etapa"; $("#p-cancelar").hidden = !id;
  if (!id) fp.reset();
  opcoesRetorno(id ? proc.etapas.find(e => e.id === id).ret : 0);
}
function mostrarProcesso() {
  guarda.gravar("processo", JSON.stringify(proc));
  const t = totais(), h = m => fmt(m * proc.vol / 60) + " h", dias = d => fmt(d, d % 1 ? 1 : 0);
  $("#p-resumo").innerHTML = `<div><span class="num">${fmt(t.a, 0)} <small>→ ${fmt(t.n, 0)} min</small></span>trabalho humano por execução</div><div><span class="num">${h(t.a)} <small>→ ${h(t.n)}</small></span>trabalho humano por mês</div><div><span class="num">${dias(t.esp)} <small>→ ${dias(t.espN)} dias</small></span>espera entre etapas</div>`;
  $$("[data-versao]").forEach(b => b.setAttribute("aria-pressed", b.dataset.versao === versao));
  $("#p-legenda").textContent = `${proc.nome || "Processo"}: ${versao === "novo" ? "fluxo redesenhado, com trabalho humano previsto" : "fluxo atual"}.`;
  desenharFluxo(alvoFluxo, proc, versao);
  $("#p-tabela tbody").innerHTML = proc.etapas.map((e, i) => { const d = DEST[destinar(e)], n = esc(e.nome); return `<tr><th scope="row">${i + 1}. ${n}</th><td><b class="marca-d ${d[1]}">${d[0]}</b>${condicao(e) ? `<small>${condicao(e)}</small>` : ""}</td><td class="n">${fmt(e.min, 0)} min</td><td class="n">${fmt(previsto(e), 0)} min</td><td class="acoes-t"><button type="button" class="mini" data-a="ed" data-i="${i}" aria-label="Editar: ${n}">Editar</button><button type="button" class="mini" data-a="up" data-i="${i}" aria-label="Mover para cima: ${n}" ${i ? "" : "disabled"}>↑</button><button type="button" class="mini" data-a="dn" data-i="${i}" aria-label="Mover para baixo: ${n}" ${i < proc.etapas.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="mini" data-a="rm" data-i="${i}" aria-label="Remover: ${n}">×</button></td></tr>`; }).join("")
    + `<tr class="destaque"><th scope="row">Total</th><td></td><td class="n">${fmt(t.a, 0)} min</td><td class="n">${fmt(t.n, 0)} min</td><td></td></tr>`;
  $("#p-resps").innerHTML = [...new Set(proc.etapas.map(e => e.resp))].map(r => `<option value="${esc(r)}">`).join("");
}
function carregar(p) { proc = p; $("#p-nome").value = p.nome; $("#p-vol").value = p.vol; modoEtapa(0); mostrarProcesso(); }
$("#p-nome").oninput = ev => { proc.nome = ev.target.value; mostrarProcesso(); };
$("#p-vol").oninput = ev => { proc.vol = Math.max(0, +ev.target.value || 0); mostrarProcesso(); };
$$("[data-versao]").forEach(b => b.onclick = () => { versao = b.dataset.versao; mostrarProcesso(); });
fp.elements.nat.onchange = () => $("#p-ret").hidden = fp.elements.nat.value !== "verificacao";
fp.onsubmit = ev => {
  ev.preventDefault();
  const v = k => fp.elements[k].value.trim(); if (!v("nome") || !v("resp")) return;
  const nat = v("nat"), e = { id: edita || Math.max(0, ...proc.etapas.map(x => x.id)) + 1, nome: v("nome"), resp: v("resp"), nat, min: +v("min"), prev: +v("prev"), esp: +v("esp") || 0, nec: v("nec"), pad: v("pad"), ver: v("ver"), dado: v("dado"), ret: nat === "verificacao" ? +v("ret") : 0 };
  const i = proc.etapas.findIndex(x => x.id === e.id);
  if (i < 0) proc.etapas.push(e); else proc.etapas[i] = e;
  modoEtapa(0); mostrarProcesso(); fp.elements.nome.focus();
};
$("#p-cancelar").onclick = () => modoEtapa(0);
$("#p-tabela").onclick = ev => {
  const b = ev.target.closest("[data-a]"); if (!b) return;
  const i = +b.dataset.i, l = proc.etapas, e = l[i];
  if (b.dataset.a === "ed") { modoEtapa(e.id); ["nome", "resp", "nat", "min", "prev", "esp", "nec", "pad", "ver", "dado"].forEach(k => fp.elements[k].value = e[k]); opcoesRetorno(e.ret); $("#p-edicao").open = true; fp.elements.nome.focus(); return; }
  if (b.dataset.a === "rm") { l.splice(i, 1); l.forEach(x => { if (x.ret === e.id) x.ret = 0; }); modoEtapa(0); }
  else { const j = i + (b.dataset.a === "up" ? -1 : 1); [l[i], l[j]] = [l[j], l[i]]; }
  mostrarProcesso();
};
$("#p-novo").onclick = () => { if (confirm("Iniciar um novo processo? As etapas atuais serão apagadas.")) { versao = "atual"; carregar({ nome: "", vol: 1, etapas: [] }); $("#p-edicao").open = true; $("#p-nome").focus(); } };
$("#p-exemplo").onclick = () => { if (confirm("Restaurar o exemplo? As etapas atuais serão apagadas.")) carregar(EXEMPLO()); };
$("#p-csv").onclick = () => planilha("etapas-do-processo.csv", [["Etapa", "Responsável", "Natureza", "Dados", "Espera (dias)", "Trabalho atual (min)", "Trabalho previsto (min)", "Destinação", "Condição"], ...proc.etapas.map(e => [e.nome, e.resp, e.nat, e.dado, e.esp, e.min, previsto(e), DEST[destinar(e)][0], condicao(e)])]);
$("#p-svg").onclick = () => {
  const svg = $("svg", alvoFluxo); if (!svg) return;
  const cs = getComputedStyle(document.documentElement);
  baixarArquivo(`fluxograma-${versao === "novo" ? "redesenhado" : "atual"}.svg`, "image/svg+xml", new XMLSerializer().serializeToString(svg).replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim()));
};

/* ---------- Matriz de priorização ---------- */
const CRIT = ["esf", "fre", "err", "pad", "ver", "dad", "con"];
const linhaC = (nome, ...n) => ({ nome, ...Object.fromEntries(CRIT.map((c, i) => [c, n[i]])) });
const CARTEIRA = () => [
  linhaC("Elaborar boletim mensal", 3, 3, 5, 5, 5, 5, 5),
  linhaC("Fichar artigos científicos", 5, 5, 3, 3, 3, 3, 5),
  linhaC("Responder a pedidos de dados", 5, 5, 3, 1, 3, 3, 3),
  linhaC("Padronizar referências", 1, 3, 3, 5, 5, 5, 5),
  linhaC("Codificar respostas abertas", 3, 1, 5, 3, 3, 1, 3),
  linhaC("Elaborar ata de reunião", 1, 5, 1, 3, 5, 3, 3),
  linhaC("Emitir parecer sobre projeto", 3, 3, 1, 1, 1, 3, 1),
];
function avaliar(p) {
  const imp = .5 * p.esf + .25 * p.fre + .25 * p.err, via = .3 * p.pad + .3 * p.ver + .2 * p.dad + .2 * p.con;
  const veto = p.ver === 1 || p.con === 1;
  return { ...p, imp, via, veto, enc: veto ? "Não elegível para IA" : imp >= 3 ? (via >= 3 ? "Selecionar para piloto" : "Preparar o processo") : via >= 3 ? "Melhoria simples" : "Manter como está" };
}
const salvaC = lerSalvo("carteira");
let cart = Array.isArray(salvaC) && salvaC.every(p => p && typeof p.nome === "string" && CRIT.every(c => [1, 3, 5].includes(p[c]))) ? salvaC : CARTEIRA(), editaC = -1;
const fc = $("#c-form"), alvoC = $("#c-matriz");
const ordenar = () => cart.map((p, i) => ({ ...avaliar(p), i })).sort((a, b) => a.veto - b.veto || (b.imp * b.via) - (a.imp * a.via));
function desenharMatriz(l) {
  const W = Math.max(290, Math.min(700, alvoC.clientWidth || 640)), H = Math.min(470, Math.max(330, W * .7)), e = 44, d = 12, t = 12, b = 46;
  const x = v => e + (v - .7) / 4.6 * (W - e - d), y = v => t + (5.3 - v) / 4.6 * (H - t - b);
  const larg = W < 480, pq = larg ? 11.5 : 13;
  let g = `<rect x="${x(3)}" y="${t}" width="${W - d - x(3)}" height="${y(3) - t}" fill="var(--claro)"/><rect x="${e}" y="${t}" width="${W - e - d}" height="${H - t - b}" fill="none" stroke="var(--linha)"/><path d="M${x(3)} ${t}V${H - b}M${e} ${y(3)}H${W - d}" stroke="var(--eixo)" stroke-dasharray="4 4"/>`;
  const rq = (tx, ax, ay, an) => `<text class="forte" style="font-size:${pq}px" x="${ax}" y="${ay}" text-anchor="${an}">${tx}</text>`;
  g += rq(larg ? "Preparar" : "Preparar o processo", e + 8, t + 18, "start") + rq(larg ? "Piloto" : "Selecionar para piloto", W - d - 8, t + 18, "end") + rq("Manter como está", e + 8, H - b - 9, "start") + rq("Melhoria simples", W - d - 8, H - b - 9, "end");
  for (let v = 1; v <= 5; v++) g += `<text x="${x(v)}" y="${H - b + 17}" text-anchor="middle">${v}</text><text x="${e - 9}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  g += `<text x="${(e + W - d) / 2}" y="${H - 8}" text-anchor="middle">Viabilidade</text><text transform="translate(13 ${(t + H - b) / 2}) rotate(-90)" text-anchor="middle">Impacto</text>`;
  const pts = l.map(p => ({ p, px: x(p.via), py: y(p.imp) }));
  for (let k = 0; k < 40; k++) for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) { // afasta marcadores sobrepostos
    const a = pts[i], c = pts[j], dx = a.px - c.px || .1, dy = a.py - c.py, dist = Math.hypot(dx, dy);
    if (dist < 28) { const f = (28 - dist) / 2 / dist; a.px += dx * f; a.py += dy * f; c.px -= dx * f; c.py -= dy * f; }
  }
  pts.forEach((q, i) => { q.px = Math.max(e + 14, Math.min(W - d - 14, q.px)); q.py = Math.max(t + 14, Math.min(H - b - 14, q.py)); const v = q.p.veto;
    g += `<g data-n="${i}"><circle cx="${q.px}" cy="${q.py}" r="18" fill="transparent"/><circle cx="${q.px}" cy="${q.py}" r="13" fill="${v ? "var(--fundo)" : "var(--link)"}" stroke="${v ? "var(--verm)" : "var(--fundo)"}" stroke-width="2" ${v ? 'stroke-dasharray="4 3"' : ""}/><text x="${q.px}" y="${q.py + 4.5}" text-anchor="middle" style="fill:${v ? "var(--verm)" : "var(--fundo)"};font-weight:700">${i + 1}</text></g>`; });
  alvoC.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="max-width:${W}px" role="img" aria-label="Matriz de impacto e viabilidade com ${l.length} processos. Os valores estão na tabela a seguir.">${g}</svg><div class="dica" hidden></div><div class="legenda"><span><i class="q" style="background:var(--link);border-color:var(--link)"></i>Elegível</span><span><i class="q" style="border:2px dashed var(--verm)"></i>Não elegível (critério eliminatório)</span></div>`;
  const dica = $(".dica", alvoC), svg = $("svg", alvoC);
  $$("[data-n]", svg).forEach(n => {
    n.onpointerenter = () => { const q = pts[+n.dataset.n], k = svg.getBoundingClientRect().width / W; dica.hidden = false; dica.innerHTML = `<b>${esc(q.p.nome)}</b><br>Impacto ${fmt(q.p.imp)} · Viabilidade ${fmt(q.p.via)}<br>${q.p.enc}`; dica.style.left = Math.max(0, Math.min(alvoC.clientWidth - dica.offsetWidth, q.px * k - dica.offsetWidth / 2)) + "px"; dica.style.top = Math.max(0, q.py * k - dica.offsetHeight - 20) + "px"; };
    n.onpointerleave = () => dica.hidden = true;
  });
}
function modoC(i) { editaC = i; $("[type=submit]", fc).textContent = i < 0 ? "Incluir processo" : "Salvar processo"; $("#c-cancelar").hidden = i < 0; if (i < 0) fc.reset(); }
function mostrarCarteira() {
  guarda.gravar("carteira", JSON.stringify(cart));
  const l = ordenar(); desenharMatriz(l);
  $("#c-tabela tbody").innerHTML = l.map((p, n) => `<tr><td>${n + 1}</td><th scope="row">${esc(p.nome)}</th><td class="n">${fmt(p.imp)}</td><td class="n">${fmt(p.via)}</td><td>${p.enc}</td><td class="acoes-t"><button type="button" class="mini" data-a="ed" data-i="${p.i}" aria-label="Editar: ${esc(p.nome)}">Editar</button><button type="button" class="mini" data-a="rm" data-i="${p.i}" aria-label="Remover: ${esc(p.nome)}">×</button></td></tr>`).join("") || `<tr><td colspan="6">Nenhum processo incluído.</td></tr>`;
}
fc.onsubmit = ev => {
  ev.preventDefault(); const nome = fc.elements.nome.value.trim(); if (!nome) return;
  const p = { nome, ...Object.fromEntries(CRIT.map(c => [c, +fc.elements[c].value])) };
  if (editaC < 0) cart.push(p); else cart[editaC] = p;
  modoC(-1); mostrarCarteira(); fc.elements.nome.focus();
};
$("#c-cancelar").onclick = () => modoC(-1);
$("#c-tabela").onclick = ev => {
  const b = ev.target.closest("[data-a]"); if (!b) return; const i = +b.dataset.i;
  if (b.dataset.a === "rm") { cart.splice(i, 1); modoC(-1); mostrarCarteira(); return; }
  modoC(i); fc.elements.nome.value = cart[i].nome; CRIT.forEach(c => fc.elements[c].value = cart[i][c]); $("#c-edicao").open = true; fc.elements.nome.focus();
};
$("#c-limpar").onclick = () => { if (confirm("Apagar todos os processos da lista?")) { cart = []; modoC(-1); mostrarCarteira(); } };
$("#c-exemplo").onclick = () => { if (confirm("Restaurar o exemplo? A lista atual será apagada.")) { cart = CARTEIRA(); modoC(-1); mostrarCarteira(); } };
$("#c-csv").onclick = () => planilha("priorizacao-de-processos.csv", [["Processo", "Esforço mensal", "Frequência", "Erros e retrabalho", "Padronização", "Verificabilidade", "Dados e insumos", "Conformidade", "Impacto", "Viabilidade", "Encaminhamento"], ...ordenar().map(p => [p.nome, ...CRIT.map(c => p[c]), p.imp, p.via, p.enc])]);

/* ---------- Termo de abertura ---------- */
const ficha = $("#ficha");
function importar() {
  const f = ficha.elements, t = totais(), nomes = d => proc.etapas.filter(e => destinar(e) === d).map(e => e.nome).join("; ");
  f.processo.value = proc.nome; f.codigo.value = nomes("codigo") || "Nenhuma"; f.ia.value = nomes("ia") || "Nenhuma";
  f.controle.value = [nomes("ia") && "Validação das minutas de IA", nomes("codigo") && "Teste do código", nomes("pessoa")].filter(Boolean).join("; ");
  f.antes.value = t.a; f.depois.value = t.n; f.vol.value = proc.vol; termo();
}
function termo() {
  const f = ficha.elements, n = k => Math.max(0, +f[k].value || 0), v = k => f[k].value.trim() || "[preencher]";
  const bruto = (n("antes") - n("depois")) * n("vol") / 60, liq = bruto - n("manter"), meses = liq > 0 ? n("implantar") / liq : 0, c = $("#ficha-conta");
  const prazo = `${fmt(meses)} ${meses < 2 ? "mês" : "meses"}`;
  c.className = "resultado " + (liq > 0 && meses <= 12 ? "siga" : "atencao");
  c.innerHTML = liq > 0 ? `<strong class="sinal">Ganho líquido estimado: ${fmt(liq)} h por mês</strong><p>A implantação é compensada em ${prazo}, descontada a manutenção.${meses > 12 ? " O prazo supera um ano: recomenda-se reduzir o escopo." : ""}</p>` : `<strong class="sinal">Sem ganho líquido de tempo</strong><p>O projeto só se justifica por outro benefício demonstrável, como a redução de erros.</p>`;
  $("#ficha-texto").textContent = `TERMO DE ABERTURA\n\nProcesso: ${v("processo")}\nResponsável: ${v("resp")}\nProblema: ${v("problema")}\n\nEtapas com código: ${v("codigo")}\nEtapas com IA: ${v("ia")}\nControles humanos: ${v("controle")}\nFerramenta e autorização: ${v("ferramenta")}\n\nTrabalho por execução: de ${fmt(n("antes"), 0)} para ${fmt(n("depois"), 0)} minutos (estimativa)\nExecuções por mês: ${fmt(n("vol"), n("vol") % 1 ? 1 : 0)}\nImplantação: ${fmt(n("implantar"))} h. Manutenção: ${fmt(n("manter"))} h por mês\n${liq > 0 ? `Ganho líquido: ${fmt(liq)} h por mês. Compensação em ${prazo}` : "Ganho líquido de tempo: nenhum"}\n\nCritério de interrupção: ${v("parar")}`;
}
$("#f-importar").onclick = importar;
ficha.onsubmit = e => e.preventDefault(); ficha.oninput = termo;

carregar(proc); mostrarCarteira(); importar();
let largM = innerWidth; addEventListener("resize", () => { if (innerWidth !== largM) { largM = innerWidth; desenharFluxo(alvoFluxo, proc, versao); desenharMatriz(ordenar()); } });
