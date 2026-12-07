# Regras de SVG para a laser (AutoLaser) — formato "SVG plano"

Problema observado em 2026-12-07: o AutoLaser travava ao abrir SVGs gerados por script (com grupos e estilos herdados). O contorno manual era: abrir no Inkscape, desagrupar, combinar a gravação (logo), separar e combinar de novo.

## Causa provável (suposição a confirmar com o teste abaixo)
Todos os arquivos que travam têm em comum:
- grupos `<g>` com preenchimento, `fill-rule` ou `transform` herdados pelos filhos (o AutoLaser parece não aplicar herança de estilo de grupo);
- a gravação inteira (logo + texto) num único caminho gigante com dezenas de subcaminhos;
- em alguns: comandos `Q` (curva quadrática), `A` (arco), `H`/`V`, e formas `<rect rx>`/`<circle>`.

O passo "desagrupar + separar + combinar" no Inkscape elimina exatamente isso: tira os grupos, coloca o estilo em cada caminho e refaz cada objeto como um caminho próprio.

## Regra (formato "SVG plano")
1. Nada de `<g>`, `transform`, `<use>`, `<text>`, `<rect>`, `<circle>`: só `<path>` direto dentro de `<svg>`.
2. Só comandos absolutos `M L C Z` (quadráticas viram cúbicas; arcos viram cúbicas; `H`/`V` viram `L`).
3. Estilo explícito em cada caminho, como atributo e como `style` (gravação: `fill:#000000;fill-rule:evenodd;stroke:none`; corte: `fill:none;stroke:#ff0000;stroke-width:0.1`).
4. Um objeto por forma: cada letra/forma com seus furos (ex.: "o", "e", o anel do hexágono) é um caminho; nada de juntar tudo num caminho só.
5. Unidades: `width`/`height` em mm e `viewBox` 1 unidade = 1 mm. Até 3 casas decimais.
6. Plano B: mesmo SVG com as curvas transformadas em retas ("só retas"). Plano C: DXF R12 com camadas GRAVAR e CORTAR.

## Situação
O formato SVG plano abriu e funcionou no AutoLaser (2026-12-07). É o formato padrão do Laser Studio, e a aba **Converter** aplica esta regra a qualquer SVG.
