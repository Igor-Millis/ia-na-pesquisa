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
  b.className = "mini"; b.type = "button"; b.textContent = "Copiar";
  b.onclick = async () => {
    const alvo = $("pre", p);
    try { await navigator.clipboard.writeText(alvo.textContent); b.textContent = "Copiado"; }
    catch { const s = getSelection(); s.selectAllChildren(alvo); b.textContent = "Texto selecionado: use Ctrl+C"; }
    setTimeout(() => b.textContent = "Copiar", 2500);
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
      + ($("#duvida").checked ? "\n\nAntes de responder, pergunte se faltar alguma informação. Quando não houver base para responder, declare a limitação." : "");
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
    if (fer === "pessoal") return mostrar("pare", "Uso não recomendado: ferramenta não autorizada", "Contas pessoais e versões gratuitas não devem receber material de trabalho. Consulte a área de TI sobre as ferramentas permitidas. Para aprendizado, utilize exemplos fictícios, fora do trabalho.");
    if (fer === "naosei") return mostrar("pare", "Uso suspenso até confirmação", "Confirme com a área de TI se a ferramenta é permitida e para quais dados. Até a resposta, mantenha o procedimento atual.");
    if (dado === "pessoal") return mostrar("pare", "Envio de dados não recomendado", "A autorização da ferramenta não abrange necessariamente dados pessoais ou sigilosos. Consulte o encarregado de dados. Como alternativa, solicite apenas o código, com uma tabela fictícia de mesma estrutura.");
    if (conf === "nao") return mostrar("atencao", "Uso condicionado à revisão", "Designe um revisor com conhecimento da área antes de iniciar. Sem verificação, o resultado não deve ser incorporado ao trabalho.");
    if (dado === "interno") return mostrar("atencao", "Uso permitido com restrições", "Confirme se a autorização abrange informação interna e envie somente o necessário. Revise o resultado e registre o uso.");
    mostrar("siga", "Uso adequado", "Dados públicos, ferramenta autorizada e resultado verificável. Revise com base na fonte e declare o uso no produto final.");
  };
}

/* Exercício de revisão */
$$(".frases button").forEach(b => b.onclick = () => {
  b.setAttribute("aria-pressed", "true");
  let p = b.nextElementSibling;
  if (!p) { p = document.createElement("p"); b.after(p); }
  p.className = b.dataset.ok === "1" ? "certo" : "errado";
  p.textContent = (b.dataset.ok === "1" ? "Correta. " : "Incorreta. ") + b.dataset.por;
  const n = $$(".frases button[aria-pressed=true]").length, t = $$(".frases button").length;
  $("#placar").textContent = n < t ? `${n} de ${t} afirmações avaliadas.` : "Avaliação concluída: três das cinco afirmações estavam incorretas, embora todas fossem plausíveis.";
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
      ? `<strong class="sinal">${fmt(mes)} h de redução por mês</strong><p>${fmt(liq, 0)} min por execução, incluída a revisão. Confirme com a medição de três execuções.</p>`
      : `<strong class="sinal">Sem ganho de tempo</strong><p>Instruir e revisar demanda ${liq === 0 ? "o mesmo tempo que" : fmt(-liq, 0) + " min a mais que"} o procedimento atual. Avalie uma tarefa mais extensa ou de verificação mais simples.</p>`;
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
    erro.textContent = d ? "" : "Informe de 4 a 20 percentuais entre 0 e 100, separados por ponto e vírgula.";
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
    msg.innerHTML = fora ? `<strong class="sinal">Valor impossível</strong><p>A previsão saiu da faixa de 0% a 100%. O código foi executado sem erro; a identificação da falha depende do pesquisador. Ative a transformação.</p>`
      : faixaFora ? `<strong class="sinal">Intervalo impossível</strong><p>A previsão cabe entre 0% e 100%, mas o intervalo não. Limitar os valores oculta o problema; a transformação dos dados o corrige.</p>`
      : parada ? `<strong class="sinal">Previsão quase constante</strong><p>Com esse amortecimento, a tendência recente quase não influencia o resultado. Um teste retrospectivo indica se essa escolha é adequada.</p>`
      : `<strong class="sinal">Resultado plausível</strong><p>Os valores estão dentro dos limites. Resta verificar, por teste retrospectivo, o desempenho em anos já observados.</p>`;
  };
  sim.onsubmit = ev => ev.preventDefault(); sim.oninput = desenhar; desenhar();
  let larg = innerWidth; addEventListener("resize", () => { if (innerWidth !== larg) { larg = innerWidth; desenhar(); } });
}
