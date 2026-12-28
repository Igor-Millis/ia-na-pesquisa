"""Monta o site estático em docs/ a partir de src/*.html. Só usa a biblioteca padrão."""
import re
from pathlib import Path

RAIZ = Path(__file__).parent
BASE = "https://igor-millis.github.io/ia-na-pesquisa/"
PAGINAS = [
    ("index", "Apresentação", "IA na pesquisa: guia prático para começar", "Tutorial de IA para equipes de pesquisa pública: teoria curta, exemplos para copiar, um exemplo guiado de previsão e as regras que valem no Espírito Santo."),
    ("teoria", "Teoria", "Como a IA generativa funciona e onde ela erra", "O essencial sobre modelos de linguagem para quem faz pesquisa: como geram texto, por que inventam e como pedir bem."),
    ("pratica", "Prática", "Oito tarefas de pesquisa com IA, com pedido pronto e conferência", "Pedidos prontos para copiar, forma de conferir cada resultado, um exercício de revisão e uma calculadora de tempo."),
    ("previsoes", "Exemplo: previsões", "Exemplo guiado: prever indicadores com IA, decisão por decisão", "Como conduzir a IA em uma previsão de indicadores, com dados fictícios, código aberto e simulador do método de Holt."),
    ("regras", "Regras e cuidados", "O que pode, o que não pode e como declarar", "Manual de IA do Governo do ES, portaria do CNPq e diretrizes europeias traduzidas para o dia a dia da pesquisa."),
    ("comunicar", "Como ensinar", "Como apresentar IA a quem nunca usou", "Roteiro de oficina, respostas às dúvidas mais comuns e plano de quatro semanas para uma equipe começar."),
    ("fontes", "Fontes e glossário", "Fontes, glossário e autoria", "Documentos consultados, termos explicados e declaração de uso de IA neste site."),
]

MODELO = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo} | IA na pesquisa</title>
<meta name="description" content="{descricao}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{descricao}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="pt_BR">
<link rel="icon" href="assets/icone.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="assets/estilo.css">
<script src="assets/site.js" defer></script>
</head>
<body>
<a class="pular" href="#conteudo">Ir para o conteúdo</a>
<div class="barra"><div class="caixa">
<span>Material independente de estudo. Não é página oficial.</span>
<div class="acesso" role="group" aria-label="Acessibilidade">
<button type="button" data-contraste aria-pressed="false">Contraste</button>
<button type="button" data-fonte="-1" aria-label="Diminuir texto">A-</button>
<button type="button" data-fonte="0" aria-label="Tamanho normal do texto">A=</button>
<button type="button" data-fonte="1" aria-label="Aumentar texto">A+</button>
</div></div></div>
<header class="topo"><div class="caixa">
<a class="marca" href="./"><strong>IA na pesquisa</strong><span>Guia prático para equipes<br>de pesquisa pública</span></a>
</div></header>
<nav class="menu" aria-label="Principal"><div class="caixa">{menu}</div></nav>
<main id="conteudo">
{corpo}
</main>
{proxima}
<footer class="rodape"><div class="caixa">
<p><strong>IA na pesquisa</strong>, por <a href="https://igor-millis.github.io/pt/">Igor Millis</a>. Visual inspirado no portal do <a href="https://ijsn.es.gov.br/">Instituto Jones dos Santos Neves</a>. Este site não é oficial, não representa o Instituto nem o Governo do Estado e não substitui as normas do órgão.</p>
<p>Feito com apoio de IA generativa, como explica a <a href="fontes.html#declaracao">declaração de uso</a>. Normas consultadas em 27/12/2026.</p>
</div></footer>
</body>
</html>
"""


def destino(slug):
    return "./" if slug == "index" else f"{slug}.html"


def montar():
    for i, (slug, rotulo, titulo, descricao) in enumerate(PAGINAS):
        corpo = (RAIZ / "src" / f"{slug}.html").read_text(encoding="utf-8")
        secoes = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', corpo)
        indice = "".join(f'<li><a href="#{a}">{t}</a></li>' for a, t in secoes)
        corpo = corpo.replace("{{INDICE}}", f'<nav class="indice" aria-label="Nesta página"><p>Nesta página</p><ol>{indice}</ol></nav>')
        menu = "".join(
            f'<a href="{destino(s)}"{" aria-current=page" if s == slug else ""}>{r}</a>' for s, r, _, _ in PAGINAS)
        proxima = ""
        if i + 1 < len(PAGINAS):
            s, r, t, _ = PAGINAS[i + 1]
            proxima = f'<div class="caixa"><a class="proxima" href="{destino(s)}"><span>A seguir: {r}</span><strong>{t}</strong></a></div>'
        html = MODELO.format(titulo=titulo, descricao=descricao, menu=menu, corpo=corpo, proxima=proxima,
                             url=BASE + ("" if slug == "index" else f"{slug}.html"))
        (RAIZ / "docs" / f"{slug}.html").write_text(html, encoding="utf-8", newline="\n")
    (RAIZ / "docs" / ".nojekyll").write_text("")
    print(f"{len(PAGINAS)} páginas em docs/")


if __name__ == "__main__":
    montar()
