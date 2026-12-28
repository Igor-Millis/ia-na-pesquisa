"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (v, c = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
const guarda = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } }, gravar(k, v) { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };

/* Acessibilidade */
let escala = +(guarda.ler("escala") || 1);
const aplicarEscala = () => document.documentElement.style.setProperty("--escala", escala);
aplicarEscala();
$$("[data-fonte]").forEach(b => b.onclick = () => {
  const d = +b.dataset.fonte;
  escala = d === 0 ? 1 : Math.min(1.5, Math.max(.875, escala + d * .125));
  guarda.gravar("escala", escala); aplicarEscala();
});
const bc = $("[data-contraste]");
const contraste = on => { document.documentElement.classList.toggle("contraste", on); bc.setAttribute("aria-pressed", on); };
contraste(guarda.ler("contraste") === "1");
bc.onclick = () => { const on = !document.documentElement.classList.contains("contraste"); contraste(on); guarda.gravar("contraste", on ? "1" : "0"); };
const atual = $(".menu [aria-current]");
if (atual) { const c = atual.parentElement; c.scrollLeft = atual.offsetLeft - c.clientWidth / 2 + atual.offsetWidth / 2; }

/* Copiar pedidos */
$$(".pedido").forEach(p => {
  const b = document.createElement("button");
  b.className = "mini"; b.type = "button"; b.textContent = p.closest("#ficha") ? "Copiar ficha" : "Copiar pedido";
  b.onclick = async () => {
    const alvo = $("pre", p);
    try { await navigator.clipboard.writeText(alvo.textContent); b.textContent = "Copiado"; }
    catch { const s = getSelection(); s.selectAllChildren(alvo); b.textContent = "Texto selecionado: use Ctrl+C"; }
    setTimeout(() => b.textContent = p.closest("#ficha") ? "Copiar ficha" : "Copiar pedido", 2500);
  };
  p.append(b);
});

/* Montador de pedido */
const montador = $("#montador");
if (montador) {
  const saida = $("#pedido-montado");
  const rot = { contexto: "Contexto", tarefa: "Tarefa", material: "Material de trabalho", limites: "Limites", formato: "Formato da resposta" };
  const montar = () => {
    saida.textContent = Object.keys(rot).map(k => { const v = montador.elements[k].value.trim(); return v && `${rot[k]}: ${v}`; }).filter(Boolean).join("\n\n")
      + ($("#duvida").checked ? "\n\nAntes de responder, faça as perguntas necessárias se faltar alguma informação. Se não souber, diga que não sabe." : "");
  };
  montador.oninput = montar; montador.onsubmit = e => e.preventDefault(); montar();
}

/* Semáforo */
const sem = $("#semaforo");
if (sem) {
  const out = $("#sem-saida");
  const mostrar = (c, t, x) => { out.className = "resultado " + c; out.innerHTML = `<strong class="sinal">${t}</strong><p>${x}</p>`; };
  sem.onsubmit = e => e.preventDefault();
  sem.onchange = () => {
    const f = new FormData(sem), dado = f.get("dado"), fer = f.get("ferramenta"), conf = f.get("conferir");
    if (!dado || !fer || !conf) return;
    if (fer === "pessoal") return mostrar("pare", "Pare: ferramenta não autorizada", "Conta pessoal ou versão gratuita não é lugar para material do trabalho. Pergunte à TI qual ferramenta você pode usar. Para aprender, use exemplos fictícios fora do trabalho.");
    if (fer === "naosei") return mostrar("pare", "Pare e pergunte primeiro", "Confirme com a TI se a ferramenta é permitida e para quais dados. Enquanto isso, faça a tarefa do jeito habitual.");
    if (dado === "pessoal") return mostrar("pare", "Não envie esses dados ainda", "Ferramenta autorizada não significa liberada para dado pessoal ou sigiloso. Consulte o encarregado de dados. Em muitos casos dá para pedir só o código, usando uma tabela fictícia com as mesmas colunas.");
    if (conf === "nao") return mostrar("atencao", "Atenção: falta quem confira", "Se você não consegue avaliar o resultado, combine a revisão com alguém da área antes de começar. Sem isso, a resposta não pode entrar no trabalho.");
    if (dado === "interno") return mostrar("atencao", "Pode, com cuidado", "Confira se a autorização cobre informação interna e envie só o trecho necessário. Revise o resultado e registre o uso.");
    mostrar("siga", "Pode seguir", "Dado público, ferramenta autorizada e resultado que você consegue conferir. Revise contra a fonte e declare o uso no produto final.");
  };
}

/* Exercício de revisão */
$$(".frases button").forEach(b => b.onclick = () => {
  b.setAttribute("aria-pressed", "true");
  let p = b.nextElementSibling;
  if (!p) { p = document.createElement("p"); b.after(p); }
  p.className = b.dataset.ok === "1" ? "certo" : "errado";
  p.textContent = (b.dataset.ok === "1" ? "Confere. " : "Tem erro. ") + b.dataset.por;
  const n = $$(".frases button[aria-pressed=true]").length, t = $$(".frases button").length;
  $("#placar").textContent = n < t ? `${n} de ${t} frases conferidas.` : "Todas conferidas: três das cinco frases tinham problema, e todas soavam bem.";
});

/* Calculadora de tempo */
const calc = $("#calculadora");
if (calc) {
  const out = $("#calc-saida");
  const rodar = () => {
    const v = k => Math.max(0, +calc.elements[k].value || 0);
    const liq = v("antes") - v("pedido") - v("revisao"), mes = liq * v("vezes") / 60;
    out.className = "resultado " + (liq > 0 ? "siga" : "atencao");
    out.innerHTML = liq > 0
      ? `<strong class="sinal">${fmt(mes)} h poupadas por mês</strong><p>${fmt(liq, 0)} min por tarefa, já descontada a revisão. Confirme medindo três execuções reais.</p>`
      : `<strong class="sinal">Não compensa por enquanto</strong><p>Pedir e revisar leva ${liq === 0 ? "o mesmo tempo que" : fmt(-liq, 0) + " min a mais do que"} fazer do jeito habitual. Tente uma tarefa mais longa ou mais fácil de conferir.</p>`;
  };
  calc.onsubmit = e => e.preventDefault(); calc.oninput = rodar; rodar();
}

/* Simulador: Holt amortecido */
function holt(dados, { phi, transf, h, alfa = .5, beta = .3, k = 1.96 }) {
  const ida = v => transf ? Math.asin(Math.sqrt(v / 100)) : v;
  const volta = z => transf ? 100 * Math.sin(Math.min(Math.PI / 2, Math.max(0, z))) ** 2 : z;
  const z = dados.map(ida);
  let n = z[0], b = z[1] - z[0]; const erros = [];
  for (let t = 1; t < z.length; t++) {
    const prev = n + phi * b, e = z[t] - prev;
    if (t > 1) erros.push(e);
    n = prev + alfa * e; b = phi * b + alfa * beta * e;
  }
  const s = Math.sqrt(erros.reduce((a, e) => a + e * e, 0) / erros.length);
  const r = []; let soma = 0, varia = 1;
  for (let i = 1; i <= h; i++) {
    soma += phi ** i;
    if (i > 1) { let c = 0; for (let j = 1; j < i; j++) c += phi ** j; varia += (alfa * (1 + beta * c)) ** 2; }
    const m = n + soma * b, d = k * s * Math.sqrt(varia);
    r.push({ y: volta(m), lo: volta(m - d), hi: volta(m + d) });
  }
  return r;
}
const sim = $("#form-simulador");
if (sim) {
  const alvo = $("#sim-grafico"), msg = $("#sim-msg"), tab = $("#sim-tabela"), erro = $("#sim-erro");
  const ANO0 = 2018;
  const ler = () => {
    const v = sim.elements.serie.value.split(";").map(s => s.trim()).filter(Boolean).map(s => Number(s.replace(",", ".")));
    return v.length >= 4 && v.length <= 20 && v.every(x => Number.isFinite(x) && x >= 0 && x <= 100) ? v : null;
  };
  const desenhar = () => {
    const d = ler();
    erro.textContent = d ? "" : "Digite de 4 a 20 percentuais entre 0 e 100, separados por ponto e vírgula.";
    if (!d) return;
    const phi = +sim.elements.phi.value, h = +sim.elements.h.value, transf = sim.elements.transf.checked;
    $("#phi-v").textContent = fmt(phi, 2); $("#h-v").textContent = h;
    const p = holt(d, { phi, transf, h });
    const W = Math.max(280, Math.min(760, alvo.clientWidth)), H = W < 500 ? 270 : 380, e = 48, di = W < 500 ? 58 : 74, t = 22, ba = 34, total = d.length + h;
    const todos = [...d, ...p.flatMap(q => [q.lo, q.hi])];
    let mi = Math.min(...todos), ma = Math.max(...todos); const fo = Math.max(1, (ma - mi) * .08);
    mi = Math.floor(mi - fo); ma = Math.ceil(ma + fo);
    if (transf) { mi = Math.max(0, mi); ma = Math.min(101, ma); }
    const x = i => e + i * (W - e - di) / (total - 1), y = v => t + (ma - v) * (H - t - ba) / (ma - mi);
    const passo = [1, 2, 5, 10, 20, 25].find(s => (ma - mi) / s <= 6) || 50;
    let g = "";
    for (let v = Math.ceil(mi / passo) * passo; v <= ma; v += passo) g += `<line x1="${e}" x2="${W - di}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linha)"/><text x="${e - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`;
    const cada = Math.ceil(total / (W < 500 ? 5 : 8));
    for (let i = 0; i < total; i += cada) g += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${ANO0 + i}</text>`;
    if (ma >= 100) g += `<line x1="${e}" x2="${W - di}" y1="${y(100)}" y2="${y(100)}" stroke="var(--verm)" stroke-width="1.5" stroke-dasharray="3 4"/><text x="${e + 6}" y="${y(100) - 6}">Limite de 100%</text>`;
    const u = d.length - 1, pts = [{ y: d[u], lo: d[u], hi: d[u] }, ...p];
    const cam = (a, k, i0 = 0) => a.map((q, i) => `${i ? "L" : "M"}${x(i0 + i)} ${y(k ? q[k] : q)}`).join("");
    const area = cam(pts, "hi", u) + [...pts].map((q, i) => ({ q, i })).reverse().map(({ q, i }) => `L${x(u + i)} ${y(q.lo)}`).join("") + "Z";
    const ult = p[h - 1];
    g += `<path d="${area}" fill="var(--faixa)"/><path d="${cam(d)}" fill="none" stroke="var(--tinta)" stroke-width="2"/><path d="${cam(pts, "y", u)}" fill="none" stroke="var(--link)" stroke-width="2" stroke-dasharray="6 4"/>`;
    d.forEach((v, i) => g += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--tinta)" stroke="var(--fundo)" stroke-width="2"/>`);
    p.forEach((q, i) => g += `<circle cx="${x(u + 1 + i)}" cy="${y(q.y)}" r="4.5" fill="var(--link)" stroke="var(--fundo)" stroke-width="2"/>`);
    g += `<text class="forte" x="${x(total - 1) + 10}" y="${y(ult.y) + 4}">${fmt(ult.y)}%</text><line id="mira" y1="${t}" y2="${H - ba}" stroke="var(--eixo)" visibility="hidden"/>`;
    alvo.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Série fictícia com previsão de ${h} anos. Último valor previsto: ${fmt(ult.y)}%.">${g}</svg><div class="dica" hidden></div>`;
    const svg = $("svg", alvo), dica = $(".dica", alvo), mira = $("#mira", alvo);
    svg.onpointermove = ev => {
      const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
      const i = Math.max(0, Math.min(total - 1, Math.round((px - e) / (x(1) - x(0))))), q = p[i - u - 1];
      mira.setAttribute("x1", x(i)); mira.setAttribute("x2", x(i)); mira.setAttribute("visibility", "visible");
      dica.hidden = false;
      dica.innerHTML = q ? `${ANO0 + i}, previsto: <b>${fmt(q.y)}%</b><br>Intervalo: ${fmt(q.lo)}% a ${fmt(q.hi)}%` : `${ANO0 + i}, observado: <b>${fmt(d[i])}%</b>`;
      const cx = x(i) / W * r.width; dica.style.top = "0"; dica.style.left = Math.min(r.width - dica.offsetWidth, Math.max(0, cx - dica.offsetWidth / 2)) + "px";
    };
    svg.onpointerleave = () => { dica.hidden = true; mira.setAttribute("visibility", "hidden"); };
    tab.innerHTML = p.map((q, i) => `<tr><th scope="row">${ANO0 + u + 1 + i}</th><td class="n">${fmt(q.y)}%</td><td class="n">${fmt(q.lo)}% a ${fmt(q.hi)}%</td></tr>`).join("");
    const fora = p.some(q => q.y > 100 || q.y < 0), faixaFora = p.some(q => q.hi > 100 || q.lo < 0);
    const parada = Math.abs(p[1].y - p[0].y) < .1; // mesma definição usada no projeto
    msg.className = "resultado " + (fora || faixaFora ? "pare" : parada ? "atencao" : "siga");
    msg.innerHTML = fora ? `<strong class="sinal">Valor impossível</strong><p>A previsão saiu da faixa de 0% a 100%. O código rodou sem erro; quem percebe o absurdo é você. Ligue a transformação.</p>`
      : faixaFora ? `<strong class="sinal">Intervalo impossível</strong><p>A previsão cabe entre 0% e 100%, mas o intervalo não. Cortar no limite esconde o problema; transformar os dados resolve.</p>`
      : parada ? `<strong class="sinal">Previsão quase reta</strong><p>Com esse amortecimento, a tendência recente praticamente some. Pode ser prudente ou pode ser sinal de que o modelo ignora os dados. Só um teste no passado responde.</p>`
      : `<strong class="sinal">Resultado possível</strong><p>Nada fora dos limites. Falta a pergunta principal: esse ajuste teria acertado os anos que já conhecemos?</p>`;
  };
  sim.onsubmit = ev => ev.preventDefault(); sim.oninput = desenhar; desenhar();
  let larg = innerWidth; addEventListener("resize", () => { if (innerWidth !== larg) { larg = innerWidth; desenhar(); } });
}

/* Mapa da rotina */
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const horas = min => fmt(min / 60) + " h";
const CAMINHOS = {
  codigo: ["Automatize com código", "Peça à IA que escreva a fórmula ou o script. Teste com um caso que você já conhece."],
  ia: ["Use IA no rascunho", "Escreva um pedido padrão, guarde-o e revise sempre contra a fonte."],
  padronize: ["Padronize antes", "Escreva o passo a passo e repita igual três vezes. Depois volte a este mapa."],
  dados: ["Proteja os dados", "Não envie esses dados à IA. Peça só o código, com uma tabela fictícia de mesmas colunas, e rode localmente."],
  pessoa: ["Mantenha com você", "Use a IA, no máximo, para criticar seu raciocínio."],
  revisor: ["Ache quem confira", "Sem alguém que avalie o resultado, a economia de tempo é risco."],
  nao: ["Não compensa mudar", "O jeito novo não é mais rápido. Deixe como está."],
};
function classificar(t) {
  const poupa = (t.antes - t.depois) * t.vezes;
  const c = t.tipo === "decisao" ? "pessoa" : poupa <= 0 ? "nao" : t.padrao === "nao" ? "padronize" : t.conferir === "nao" ? "revisor" : t.dado === "pessoal" ? "dados" : t.tipo === "regra" ? "codigo" : "ia";
  return { ...t, caminho: c, total: t.antes * t.vezes, poupa: c === "ia" || c === "codigo" ? poupa : 0, depende: ["padronize", "revisor", "dados"].includes(c) ? poupa : 0 };
}
const formMapa = $("#form-mapa");
if (formMapa) {
  const saida = $("#mapa-saida");
  const EX = [
    ["Atualizar planilha de indicadores", 120, 30, 2, "regra", "sim", "publico", "sim"],
    ["Escrever destaques do boletim", 90, 40, 1, "texto", "sim", "publico", "sim"],
    ["Resumir artigos para o projeto", 60, 35, 6, "texto", "sim", "publico", "sim"],
    ["Padronizar referências", 45, 15, 2, "regra", "sim", "publico", "sim"],
    ["Fazer ata de reunião", 50, 25, 4, "texto", "sim", "interno", "sim"],
    ["Responder pedidos de dados", 40, 20, 8, "texto", "nao", "interno", "sim"],
    ["Montar slides de resultados", 180, 110, 1, "texto", "sim", "publico", "sim"],
    ["Escolher o método de análise", 240, 200, 1, "decisao", "nao", "publico", "sim"],
  ];
  const campos = ["nome", "antes", "depois", "vezes", "tipo", "padrao", "dado", "conferir"];
  let tarefas = [], editando = -1;
  const botao = $("button[type=submit]", formMapa);
  const modo = i => { editando = i; botao.textContent = i < 0 ? "Adicionar ao mapa" : "Salvar alteração"; };
  try { const g = JSON.parse(guarda.ler("mapa") || "[]"); if (Array.isArray(g)) tarefas = g.filter(t => t && typeof t.nome === "string" && [t.antes, t.depois, t.vezes].every(Number.isFinite)); } catch { /* mapa salvo inválido */ }
  const preencher = v => campos.forEach(c => formMapa.elements[c].value = v[c]);
  EX.forEach(e => {
    const b = document.createElement("button"); b.type = "button"; b.className = "mini"; b.textContent = e[0];
    b.onclick = () => { preencher(Object.fromEntries(campos.map((c, i) => [c, e[i]]))); formMapa.elements.antes.focus(); formMapa.elements.antes.select(); };
    $("#exemplos").append(b);
  });
  const baixar = lista => {
    const cel = v => { let s = typeof v === "number" ? String(v).replace(".", ",") : String(v); if (/^[=+\-@]/.test(s) && typeof v !== "number") s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const linhas = [["Tarefa", "Minutos hoje", "Minutos depois", "Vezes por mês", "Horas hoje por mês", "Horas que podem voltar", "Caminho", "Próximo passo"],
      ...lista.map(t => [t.nome, t.antes, t.depois, t.vezes, +(t.total / 60).toFixed(1), +(t.poupa / 60).toFixed(1), ...CAMINHOS[t.caminho]])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + linhas.map(l => l.map(cel).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "mapa-da-rotina.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const render = () => {
    guarda.gravar("mapa", JSON.stringify(tarefas));
    if (!tarefas.length) { saida.innerHTML = `<div class="resultado"><p>Seu mapa aparece aqui quando você adicionar a primeira tarefa.</p></div>`; return; }
    const l = tarefas.map((t, i) => ({ ...classificar(t), i })).sort((a, b) => b.poupa - a.poupa || b.depende - a.depende || b.total - a.total);
    const soma = k => l.reduce((s, t) => s + t[k], 0), max = Math.max(...l.map(t => t.total)), p = l[0];
    saida.innerHTML = `<div class="resumo"><div><span class="num">${horas(soma("total"))}</span>mapeadas por mês</div><div><span class="num">${horas(soma("poupa"))}</span>podem voltar para você</div><div><span class="num">${horas(soma("depende"))}</span>dependem de um ajuste antes</div></div>
      ${p.poupa ? `<div class="nota"><p><strong>Comece por: ${esc(p.nome)}.</strong> Estimativa de ${horas(p.poupa)} por mês, já com a revisão. ${CAMINHOS[p.caminho][1]}</p></div>` : `<div class="nota"><p><strong>Ainda não há uma tarefa pronta para mudar.</strong> Resolva primeiro o ajuste indicado em cada linha ou inclua outras tarefas.</p></div>`}
      <div class="legenda"><span><i class="bl" style="background:var(--link)"></i>Pode voltar</span><span><i class="bl" style="background:var(--eixo)"></i>Continua ocupado</span></div>
      <ol class="mapa">${l.map(t => `<li><div class="cab"><strong>${esc(t.nome)}</strong><span class="selo ${t.caminho}">${CAMINHOS[t.caminho][0]}</span></div>
        <div class="barra-h" style="width:${Math.max(3, t.total / max * 100)}%" title="${horas(t.total)} por mês hoje; ${horas(t.poupa)} podem voltar">${t.poupa ? `<i style="flex:${t.poupa};background:var(--link)"></i>` : ""}<i style="flex:${t.total - t.poupa};background:var(--eixo)"></i></div>
        <p>${horas(t.total)} por mês hoje${t.poupa ? `, ${horas(t.poupa)} podem voltar` : t.depende ? `, ${horas(t.depende)} dependem do ajuste` : ""}. ${CAMINHOS[t.caminho][1]}${t.dado === "interno" && t.poupa ? " Como o dado é interno, use só ferramenta autorizada." : ""}</p>
        <div class="acoes"><button type="button" class="mini" data-ed="${t.i}" aria-label="Editar ${esc(t.nome)}">Editar</button><button type="button" class="mini" data-rm="${t.i}" aria-label="Remover ${esc(t.nome)}">Remover</button></div></li>`).join("")}</ol>
      <div class="botoes"><button type="button" class="botao" id="mapa-csv">Baixar planilha</button><button type="button" class="botao claro" id="mapa-ficha">Levar a primeira para a ficha</button><button type="button" class="botao claro" id="mapa-limpar">Limpar mapa</button></div>
      <p style="font-size:.92rem">São estimativas suas. Trate como hipótese até cronometrar.</p>`;
    $$("[data-rm]", saida).forEach(b => b.onclick = () => { tarefas.splice(+b.dataset.rm, 1); modo(-1); render(); });
    $$("[data-ed]", saida).forEach(b => b.onclick = () => { preencher(tarefas[+b.dataset.ed]); modo(+b.dataset.ed); formMapa.elements.nome.focus(); });
    $("#mapa-csv").onclick = () => baixar(l);
    $("#mapa-limpar").onclick = () => { if (confirm("Apagar todas as tarefas do mapa?")) { tarefas = []; modo(-1); render(); } };
    $("#mapa-ficha").onclick = () => {
      const f = $("#ficha").elements;
      f.tarefa.value = p.nome; f.antes.value = p.antes; f.depois.value = p.depois; f.vezes.value = p.vezes;
      f.mudanca.value = CAMINHOS[p.caminho][0]; f.problema.value = `Ocupa ${horas(p.total)} por mês`; f.preparo.value = "";
      $("#ficha").dispatchEvent(new Event("input")); $("#projeto").scrollIntoView();
    };
  };
  formMapa.onsubmit = e => {
    e.preventDefault();
    const t = Object.fromEntries(campos.map(c => [c, formMapa.elements[c].value.trim()]));
    if (!t.nome) return;
    ["antes", "depois", "vezes"].forEach(c => t[c] = +t[c]);
    if (editando < 0) tarefas.push(t); else tarefas[editando] = t;
    modo(-1); formMapa.reset(); render(); formMapa.elements.nome.focus();
  };
  render();
}

/* Ficha de projeto */
const ficha = $("#ficha");
if (ficha) {
  const rodar = () => {
    const f = ficha.elements, n = k => Math.max(0, +f[k].value || 0), v = k => f[k].value.trim() || "[preencher]";
    const mes = (n("antes") - n("depois")) * n("vezes") / 60, prep = n("preparo"), semPrep = f.preparo.value === "";
    const meses = mes > 0 ? prep / mes : 0;
    const paga = semPrep ? "Informe as horas para preparar e veja quando o esforço se paga." : `O preparo de ${fmt(prep)} h se paga em cerca de ${fmt(meses)} ${meses < 2 ? "mês" : "meses"}.`;
    const c = $("#ficha-conta");
    c.className = "resultado " + (mes > 0 && meses <= 12 ? "siga" : "atencao");
    c.innerHTML = mes > 0 ? `<strong class="sinal">${fmt(mes)} h por mês</strong><p>${paga}${meses > 12 ? " É mais de um ano: procure uma versão menor do projeto." : ""}</p>` : `<strong class="sinal">Sem ganho de tempo</strong><p>Só vale seguir se houver outro motivo, como reduzir erros.</p>`;
    $("#ficha-texto").textContent = `Projeto: ${v("tarefa")}\nProblema: ${v("problema")}\nO que muda: ${v("mudanca")}\nO que continua com uma pessoa: ${v("pessoa")}\nComo vamos conferir: ${v("conferencia")}\nQuando desistir: ${v("parar")}\nTempo por vez: de ${n("antes")} para ${n("depois")} minutos, com revisão (estimativa)\n` + (mes > 0 ? `Ganho estimado: ${fmt(mes)} h por mês` + (semPrep ? "" : `\nPreparo: ${fmt(prep)} h, pago em cerca de ${fmt(meses)} ${meses < 2 ? "mês" : "meses"}`) : "Ganho de tempo: nenhum");
  };
  ficha.onsubmit = e => e.preventDefault(); ficha.oninput = rodar; rodar();
}
