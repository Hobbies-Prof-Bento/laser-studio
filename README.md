# Laser Studio MetaBee

Gerador de caixas, peças e gravações para cortadora a laser. Funciona inteiro no navegador: um arquivo HTML só, sem instalar nada, sem internet depois de aberto e sem IA.

**Usar on-line:** https://laser.plataforma-metabee.com.br
**Usar no computador:** baixe `app/laser-studio.html` e abra no navegador.

## O que faz
- **Caixas com encaixe de dentes** e compensação de kerf: dispensador de resistores (estilo caixa de lenço), caixa simples (com puxador opcional), caixa com divisórias (soltas ou fixas, com ou sem tampa), gaveteiro, caixa com dobradiça flexível e caixa de N lados.
- **Outras peças:** expositor inclinado de balcão, engrenagens e polias (perfil evolvente), etiquetas e chaveiros em série.
- **Torre / casa de gato:** andares empilhados com linguetas aparentes, cantos retos ou arredondados (corte flexível), abertura redonda, janela lateral e frisos gravados.
- **Porta-medalhas hexagonal (colmeia):** módulos unidos por gravatas de encaixe, sem fita dupla face; versão com ímã ou sem ímã; módulos avulsos para ampliar um conjunto; placa temática opcional (atletismo / corrida, futebol, basquete, luta) com silhueta própria.
- **Gravação:** logo, texto com fonte própria (TTF/OTF), QR code e foto pontilhada, em qualquer peça.
- **Vista 3D** montada e explodida, com as peças numeradas, e **manual de montagem** para imprimir.
- **Conferência automática** das caixas em esquadro: monta em 3D e acusa peças que se invadem ou buracos.
- **Estimativa** de chapas, aproveitamento, tempo e custo, a partir de uma biblioteca de materiais (espessura, kerf, velocidades, preço).
- **Arrumação na chapa** com giro de 90°, colmeia para hexágonos e lote de várias peças.
- **Conversa guiada** (um roteiro de perguntas, sem IA) para quem prefere responder a preencher campos.
- **Conversor de SVG:** transforma qualquer SVG em "SVG plano" (sem grupos, só caminhos M/L/C/Z em mm), formato que funciona em softwares de laser que travam com grupos, como o AutoLaser. Veja `REGRAS_SVG_LASER.md`.

Saídas: SVG plano (padrão), SVG só com retas, DXF R12 (camadas GRAVAR e CORTAR). Preto = gravar, vermelho = cortar.

## Comece pela peça de teste
Os valores de kerf, folgas e velocidades que vêm no app são pontos de partida, não medidas da sua máquina. Corte a **Peça de teste**, conte na conversa se ficou justo, frouxo ou não entrou, e o app ajusta o kerf. Só então corte a peça inteira.

## Código
| Arquivo | O que é |
|---|---|
| `script/motor.js` | Geradores, encaixes, conferência 3D, estimativa, SVG/DXF, gravações |
| `script/conversor.js` | Conversor de SVG para SVG plano |
| `script/render3d.js` | Vista 3D em canvas |
| `script/app.js`, `script/app.html` | Interface e conversa |
| `script/montar.js` | Junta tudo em `app/laser-studio.html` |
| `script/gerar_arquivos.js` | Refaz o app e os exemplos de `laser/` e roda as conferências |
| `script/libs/` | opentype.js e qrcode-generator (MIT), com licenças |

Para refazer tudo (precisa de Node.js):

```
node script/gerar_arquivos.js
```

Sai com código 1 se alguma conferência falhar (montagem 3D, regra do SVG plano ou gravações).

## Publicar no seu servidor
O app é estático. `deploy/` tem um exemplo com Docker (nginx pequeno em `127.0.0.1:8009`), a configuração do nginx do servidor e `deploy/publicar.sh`. Qualquer servidor web que sirva `app/laser-studio.html` também funciona.

## Licença
MIT (veja `LICENSE`). O nome e o logo MetaBee são marca da MetaBee e não estão cobertos pela licença.
