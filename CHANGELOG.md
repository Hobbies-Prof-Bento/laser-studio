# CHANGELOG — Laser Studio MetaBee (caixas, peças e gravação para laser)

## v1.4 — 2026-12-07 (publicação)
- Código aberto (licença MIT) e versão on-line. Sem mudança no funcionamento.
- README, licenças das bibliotecas e da fonte, e arquivos de publicação (`deploy/`: container nginx e configuração do site).

## v1.3 — 2026-12-07 (gravação)
- Gravação em qualquer peça (aba **Gravar**): texto (várias linhas), QR code e foto/imagem pontilhada (Floyd–Steinberg), com posição em % da peça, tamanho, giro e espelhar. Fica salva junto com as medidas do tipo e nos projetos.
- Fonte própria: carregue um TTF/OTF (opentype.js, MIT, embutido); vale para todos os textos. Botão para voltar à DejaVu Sans Bold.
- QR code com qrcode-generator (MIT, embutido); módulos unidos num contorno só.
- Download da imagem pontilhada em PNG (para gravar como bitmap no AutoLaser, se preferir).

## v1.2 — 2026-12-07 (geradores novos)
- Caixa de N lados (hexagonal etc.), expositor inclinado de balcão (celular, cartões, placas), engrenagens e polias (perfil evolvente), etiquetas e chaveiros em série (lista de textos ou sequência numérica).
- Divisórias com larguras e profundidades diferentes por compartimento.
- Todos ligados na aba Medidas e na conversa. Tipos sem conferência 3D automática mostram o motivo em laranja.

## v1.1 — 2026-12-07 (arrumação na chapa)
- Arrumação MaxRects com giro de 90° (gaveteiro: 2 chapas, 59% de aproveitamento).
- Etiquetas retangulares em grade com linhas de corte compartilhadas (as peças com dentes não compartilham linha: os dentes se alternam).

## v1.0 — 2026-12-07 (conversor)
- Aba **Converter**: abre qualquer SVG e salva cópia "SVG plano" (_autolaser.svg): achata grupos e transformações, converte rect/circle/ellipse/line/polyline/polygon/path (relativos, H V S T Q A) em M/L/C/Z absolutos em mm, estilo explícito, um objeto por letra/forma, emenda traços abertos em sequência, avisa o que não converteu (<text>, <image>, recortes).
- Testado com 13 SVGs reais (Inkscape e gerados por script): a gravação convertida fica igual à original.

## v0.9 — 2026-12-07 (materiais e projetos)
- Aba **Material**: biblioteca com MDF 3 mm, acrílico preto 2 mm e lâmina de madeira 2 mm (espessura, kerf, velocidades, preço da chapa, tamanho da chapa). Valores iniciais = suposição. "Usar" aplica a todos os tipos. Dá para criar, editar e apagar materiais.
- Projetos salvos com nome (tipo, medidas, gravações, lote, material); exportar e importar JSON.

## v0.8 — 2026-12-07 (3D, manual, estimativa)
- **Vista 3D** da peça montada (girar, zoom, explodir, vistas prontas) com as peças numeradas.
- Números das peças na prévia da chapa (só na tela e no manual, nunca no arquivo de corte).
- **Manual de montagem** para imprimir/salvar em PDF: resumo, estimativa, fotos 3D montada e explodida, lista de peças com nº e tamanho, mapa da chapa numerado e passos de montagem.
- **Estimativa** de chapas, aproveitamento, comprimento de corte, tempo e custo de material (velocidades e preço = suposição).
- Atalhos novos na conversa: `3d`, `manual`, `estimativa`, `material acrílico`.

## v0.7.1 — 2026-12-07
- Projeto renomeado de caixa-resistores para laser-studio. Sem mudança no app nem nos arquivos de corte.

## v0.7 — 2026-12-07
- Caixa com dobradiça flexível: tampa + costas numa peça, linhas de corte abertas na dobra (SVG e DXF), puxador na tampa.

## v0.6 — 2026-12-07
- Gaveteiro: carcaça, prateleiras com abas nas laterais, N gavetas com puxador recortado e rótulos gravados; logo no topo.

## v0.5 — 2026-12-07
- Caixa com divisórias: grade N × M com encaixe meia-madeira, com ou sem a caixa.

## v0.4 — 2026-12-07
- Caixa simples: aberta, tampa solta com abas ou fechada com dentes; medidas internas ou externas; logo e texto gravados.

## v0.3 — 2026-12-07
- Motor de caixas genérico (motor.js) no lugar de caixa.js: caixa aberta com dentes reaproveitável, posição 3D de cada peça e conferência 3D genérica (sobreposição + buracos).
- App renomeado para laser-studio.html: menu "Tipo de caixa", aba Medidas e conversa montadas a partir dos parâmetros de cada tipo; lote por quantidade nos tipos novos; peça de teste com aba-no-furo e meia-madeira.
- Arquivos antigos em versoes\v0.1 e versoes\v0.2; exemplos de cada tipo em laser\<tipo>.

## v0.2 — 2026-12-07
- Exportação compatível com AutoLaser: novo formato padrão "SVG plano" (sem grupos, só M/L/C/Z, estilo explícito, um caminho por letra/forma). Geometria igual à v0.1.
- Novos formatos de saída: "SVG só com retas" e "DXF R12" (camadas GRAVAR e CORTAR). O antigo continua como "SVG com grupos".
- Fresta agora feita com curvas cúbicas (sem arcos).
- REGRAS_SVG_LASER.md com a regra para os outros geradores. Arquivos v0.1 movidos para laser\versoes.

## v0.1 — 2026-12-07
- Primeira versão. App HTML único (sem internet, sem IA) com conversa guiada e aba de medidas.
- Gerador paramétrico: caixa com encaixe de dentes, compensação de kerf, tampa removível com entalhes nas abas das paredes, fresta com pontas redondas.
- Gravação na tampa: logo MetaBee, valor (ex.: 10 kΩ), desenho do resistor com as faixas e nome das cores (código de 4 faixas, 5%).
- Lote de vários valores em chapas de 600 × 400 mm; peça de teste de encaixe e de frestas (6, 8, 10 mm).
- Conferência 3D automática das peças montadas.
