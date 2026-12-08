# CHANGELOG — Laser Studio MetaBee (caixas, peças e gravação para laser)

## v2.1 — 2026-12-08 (medalha com corrente)
- Porta-medalhas: versão nova **corrente (fresta-fechadura + gancho)**. A frente continua igual (moldura colada). O fundo ganha uma fechadura (furo largo em cima para passar o fecho, parte estreita para baixo onde a corrente fica), e atrás, no vão do espaçador, vai um **gancho em U** (uma camada por espaçador, colado no fundo) onde a sobra da corrente enrola; a parede segura a corrente no gancho. Serve para corrente de elos e de bolinha. Medidas ajustáveis e marcadas como suposição: furo largo 12 mm, parte estreita 4 × 16 mm, gancho 36 mm.
- Quando não sobra espaço, o furo do parafuso de parede desce para logo abaixo do gancho (continua escondido atrás da medalha).
- Peça de teste da versão corrente: 3 fechaduras (estreita −1, igual, +1 mm) e um gancho.

## v2.0 — 2026-12-08 (ajustes do segundo teste)
- Caixa com divisórias: a altura das divisórias agora é **medida do chão** (por baixo do fundo) até o topo da divisória. Se o valor passar da parede, a divisória para na altura da parede (antes dava erro); valores muito baixos sobem para o mínimo de 10 mm acima do fundo. 0 continua sendo até a borda. Sem a caixa, a medida é da base da própria divisória.
- Porta-medalhas: opção **só módulos avulsos** para ampliar um conjunto que já existe: escolha quantos módulos (1 por medalha) e quantos lados de cada um encostam no conjunto; sai 1 gravata por lado e por camada de espaçador. Tema e silhueta ficam desligados nesse modo.
- `gerar_arquivos.js` gera e confere também `medalhas_avulso_1modulo` e `divisorias_altura_25mm`.

## v1.9 — 2026-12-08 (ajustes do primeiro teste)
- Caixa com divisórias: altura das divisórias **em mm** (0 = altura interna toda) no lugar da porcentagem.
- Torre / casa de gato: opção de **cantos arredondados** com corte flexível (as linhas da dobra ficam parecendo frisos). Cada andar tem 4 paredes em cata-vento, cada uma com uma face reta e uma curva, unidas por chave em T. Piso e tampo têm cantos arredondados, e as linguetas atravessam as faces retas. Raio, passo, corte e ponte são ajustáveis. A peça de teste ganhou uma amostra de corte flexível.
- Porta-medalhas, temas refeitos:
  - Silhuetas redesenhadas, com proporções de corpo (cabeça com rosto, tronco, coxa, panturrilha e pés).
  - A silhueta grande ganhou **faixas de velocidade** que apoiam numa base, e a base é presa por gravata ao lado reto do módulo da direita. Assim a silhueta fica ligada ao favo e não solta na parede.
- `gerar_arquivos.js` também gera e confere variantes: cantos arredondados, com ímã, os 4 temas, divisórias fixas com tampa e puxador, e simples com puxador.

## v1.8 — 2026-12-08 (divisórias fixas, tampa e puxador)
- Caixa com divisórias: opção **divisórias soltas ou fixas**. Nas fixas, cada divisória tem abas nas pontas que atravessam as paredes e abas embaixo (entre os cruzamentos) que entram em rasgos do fundo.
- Caixa com divisórias: opção de **tampa** (aberta, solta com abas ou fechada colada), como na caixa simples.
- Caixa simples e caixa com divisórias: **puxador** opcional, uma meia-lua na borda de cima da frente para levantar a tampa solta com o dedo (raio ajustável). Com o puxador, a tampa passa a ter duas abas de cada lado em vez de uma no meio.

## v1.7 — 2026-12-08 (temas do porta-medalhas)
- Placa temática opcional no porta-medalhas: **atletismo / corrida**, futebol, basquete e luta. Hexágono cheio com a silhueta e o nome gravados (nome editável), no lugar marcado com `T` no desenho livre ou à esquerda da 1ª linha.
- Silhueta grande opcional ao lado das medalhas (altura ajustável), cortada inteira, com 2 furos para parafuso (cabeça preta fica decorativa).
- Silhuetas desenhadas do zero pelo script (esqueleto de traços com espessura, contorno por marching squares), sem cópia de anúncios.

## v1.6 — 2026-12-08 (porta-medalhas hexagonal)
- Tipo novo **Porta-medalhas hexagonal**: módulos em colmeia com espaçador (atrás), fundo e moldura. Formatos favo, linha, pirâmide e livre (desenho com 1 e 0, linhas separadas por /). Tamanho a partir da maior medalha.
- Sem fita dupla face: os módulos vizinhos se unem por **gravatas** (rabo-de-andorinha duplo) encaixadas nos espaçadores, e cada módulo vai na parede com um parafuso no centro, escondido atrás da medalha.
- Duas versões: **sem ímã** (fita passa por uma fresta do fundo e a moldura é colada) e **com ímã** (3 ímãs no fundo e 3 na moldura; a moldura sai e prende a fita, troca a medalha sem ferramenta).
- Peça de teste própria: duas meias-placas com gravata, furos de ímã com 4 folgas e a fresta da fita.
- Arrumação em **colmeia** para hexágonos iguais (13 por chapa de 600 × 400 contra 8 pela caixa envolvente).
- Motor: furos de forma livre (polígono) e furos redondos entram na conferência 3D.

## v1.5 — 2026-12-08 (torre / casa de gato)
- Tipo novo **Torre / casa de gato**: 1 a 4 andares empilhados, cada um com frente, trás, 2 laterais e piso; tampo no último. Frente, trás e piso passam por rasgos nas laterais e as **linguetas ficam aparentes** do lado de fora. Andares travados entre si por linguetas na borda de baixo que entram em entalhes do andar de baixo.
- Abertura redonda (diâmetro, altura, posição e andar), furo de 4 mm para pendurar brinquedo, janela lateral de cantos arredondados (lado e andar à escolha).
- **Frisos verticais gravados** (largura, distância e margem) que desviam sozinhos de furos, rasgos e entalhes; em frente, trás, lados ou todas as faces.
- MDF padrão 6 mm neste tipo (suposição; 3 mm é fraco para o peso de um gato). Conferência 3D automática OK.
- Peça de teste própria: rasgos com folgas 0 a 0,3 mm, lingueta e amostras de friso de 1 a 3 mm.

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
