"""Exemplo didático: comparar métodos de previsão em percentuais FICTÍCIOS.

Cria 78 municípios inventados, esconde os últimos anos, prevê e compara.
Só usa a biblioteca padrão do Python. Para rodar: python previsao.py
"""
import csv
import math
import random
from pathlib import Path

ANOS = list(range(2014, 2026))
ALFA, BETA = 0.5, 0.3
random.seed(2026)


def criar_series():
    """Percentuais que sobem e desaceleram perto de 100%, com oscilação anual."""
    series = {}
    for i in range(1, 79):
        inicio, ritmo = random.uniform(0.4, 2.6), random.uniform(-0.02, 0.32)
        oscila = random.uniform(0.08, 0.28)
        series[f"Município {i:02d}"] = [
            round(100 / (1 + math.exp(-(inicio + ritmo * t + random.gauss(0, oscila)))), 1)
            for t in range(len(ANOS))]
    return series


def ida(v):
    return math.asin(math.sqrt(v / 100))


def volta(z):
    return 100 * math.sin(min(math.pi / 2, max(0, z))) ** 2


def holt(z, phi, beta=BETA):
    """Devolve as previsões de 1 e 2 anos e a largura-base do intervalo."""
    nivel, tend, erros = z[0], (z[1] - z[0] if beta else 0), []
    for t in range(1, len(z)):
        previsto = nivel + phi * tend
        e = z[t] - previsto
        if t > 1:
            erros.append(e)
        nivel, tend = previsto + ALFA * e, phi * tend + ALFA * beta * e
    s = math.sqrt(sum(e * e for e in erros) / len(erros))
    largura2 = math.sqrt(1 + (ALFA * (1 + beta * phi)) ** 2)
    return [(nivel + phi * tend, s), (nivel + (phi + phi ** 2) * tend, s * largura2)]


def testar(series):
    """Esconde os anos finais (três cortes) e registra previsão x realidade."""
    linhas = []
    for m, (nome, y) in enumerate(series.items()):
        for corte in (len(y) - 4, len(y) - 3, len(y) - 2):
            passado, futuro = y[:corte], y[corte:corte + 2]
            z = [ida(v) for v in passado]
            bruto, transf, simples = holt(passado, 1), holt(z, 0.9), holt(z, 0, 0)
            for h, real in enumerate(futuro):
                linhas.append(dict(grupo=m % 2, real=real, ultimo=passado[-1],
                                   bruto=bruto[h], transf=transf[h], simples=simples[h]))
    return linhas


def calibrar(linhas, metodo):
    """Menor multiplicador k que cobre 95% dos valores reais do grupo."""
    razoes = sorted(abs(ida(l["real"]) - l[metodo][0]) / l[metodo][1] for l in linhas)
    return razoes[math.ceil(0.95 * len(razoes)) - 1]


def main():
    series = criar_series()
    with open(Path(__file__).with_name("dados_ficticios.csv"), "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["municipio", *ANOS])
        for nome, y in series.items():
            w.writerow([nome, *(str(v).replace(".", ",") for v in y)])
    L = testar(series)
    n = len(L)
    corta = lambda v: min(100, max(0, v))
    media = lambda it: sum(it) / n
    print(f"{len(series)} municípios fictícios, {n} previsões simuladas")
    fora = sum(l["bruto"][0] > 100 for l in L)
    print(f"Previsões acima de 100% antes do corte: {fora} de {n}")
    print("Erro médio (p.p.)")
    print(f"  Holt sem transformação, com corte: {media(abs(corta(l['bruto'][0]) - l['real']) for l in L):.2f}")
    print(f"  Suavização simples:                {media(abs(volta(l['simples'][0]) - l['real']) for l in L):.2f}")
    print(f"  Repetir o último valor:            {media(abs(l['ultimo'] - l['real']) for l in L):.2f}")
    print(f"  Holt amortecido e transformado:    {media(abs(volta(l['transf'][0]) - l['real']) for l in L):.2f}")
    acerto = media(corta(l["bruto"][0] - 1.96 * l["bruto"][1]) <= l["real"] <= corta(l["bruto"][0] + 1.96 * l["bruto"][1]) for l in L)
    teorico = media(abs(ida(l["real"]) - l["transf"][0]) <= 1.96 * l["transf"][1] for l in L)
    k = {g: calibrar([l for l in L if l["grupo"] != g], "transf") for g in (0, 1)}  # calibra em um grupo, testa no outro
    calibrado = media(abs(ida(l["real"]) - l["transf"][0]) <= k[l["grupo"]] * l["transf"][1] for l in L)
    print("Acerto do intervalo de 95%")
    print(f"  Holt sem transformação, 1,96:      {100 * acerto:.1f}%")
    print(f"  Holt transformado, 1,96:           {100 * teorico:.1f}%")
    print(f"  Holt transformado, k calibrado:    {100 * calibrado:.1f}%  (k = {k[0]:.2f} e {k[1]:.2f})")


if __name__ == "__main__":
    main()
