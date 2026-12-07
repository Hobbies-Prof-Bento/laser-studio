// Refaz tudo: app HTML + arquivos de corte padrão de cada tipo (SVG plano e DXF) + peças de teste + conferências.
// Uso: node gerar_arquivos.js        (sai com código 1 se alguma conferência falhar)
const fs = require('fs'), path = require('path'), d = __dirname, raiz = path.join(d, '..');
require('child_process').execFileSync(process.execPath, [path.join(d, 'montar.js'), path.join(raiz, 'app', 'laser-studio.html')], { stdio: 'inherit' });
const C = require(path.join(d, 'motor.js'));
C.usarFonte(JSON.parse(fs.readFileSync(path.join(d, 'fonte.json')))); C.usarLogo(JSON.parse(fs.readFileSync(path.join(d, 'logo.json'))));
C.usarQR(require(path.join(d, 'libs', 'qrcode.js')));
const v = C.VERSAO; let falhou = false;
// regra do AutoLaser: só <path> na raiz (fora o <svg>), só comandos M L C Z
function svgPlanoOk(s) {
  const tags = [...new Set((s.match(/<[a-zA-Z]+/g) || []))].filter(t => t !== '<svg' && t !== '<path');
  const cmds = [...new Set((s.match(/ d="[^"]*"/g) || []).join('').replace(/ d="/g, '').match(/[A-Za-z]/g) || [])].filter(c => !'MLCZ'.includes(c));
  return tags.concat(cmds);
}
const MAT = { vCorte: 10, vGrav: 300, intervalo: 0.1, preco: 0 }; // suposição a confirmar
for (const tipo of Object.keys(C.TIPOS)) {
  const p = C.padrao(tipo), pasta = path.join(raiz, 'laser', tipo); fs.mkdirSync(pasta, { recursive: true });
  const nome = tipo === 'resistores' ? 'caixa_resistor_10k' : tipo;
  const arqs = { [`${nome}_${v}.svg`]: C.arquivoUm(tipo, p, { formato: 'plano' }), [`${nome}_${v}.dxf`]: C.arquivoUm(tipo, p, { formato: 'dxf' }),
    [`teste_encaixe_${tipo}_${v}.svg`]: C.arquivoTeste(tipo, p, { formato: 'plano' }) };
  Object.entries(arqs).forEach(([n, s]) => { fs.writeFileSync(path.join(pasta, n), s); if (n.endsWith('.svg')) { const r = svgPlanoOk(s); if (r.length) { console.log(`  ${n}: fora da regra SVG plano: ${r.join(' ')}`); falhou = true; } } });
  const m = C.modelo(tipo, p), r = C.conferir(m), e = C.estimar(C.chapasDe(tipo, p, 'caixa', ['10k']), p, MAT);
  const c3 = C.montagem3D(m).length;
  console.log(`${tipo}: ${m.resumo}\n  conferência 3D: ${r.ok === null ? 'não automática (' + r.msg + ')' : r.ok ? 'OK' : 'FALHA ' + r.exemplos.join('; ')} | vista 3D: ${c3} peça(s) | ` +
    `${e.chapas} chapa(s), aproveitamento ${Math.round(e.aproveitamento * 100)}%, corte ${(e.corte_mm / 1000).toFixed(2)} m, ≈ ${Math.round(e.tempo_s / 60)} min (velocidades = suposição)`);
  if (r.ok === false || !c3) falhou = true;
}
// gravações extras (texto, QR, imagem) numa caixa simples
const p = Object.assign(C.padrao('simples'), { gravExtras: [{ peca: 3, tipo: 'qr', conteudo: 'https://metabee.tec.br', x: 50, y: 50, tamanho: 25 }, { peca: 4, tipo: 'texto', conteudo: 'Teste', x: 50, y: 50, tamanho: 8 }] });
const s = C.arquivoUm('simples', p, { formato: 'plano' }), r = svgPlanoOk(s);
console.log(`gravações extras (QR + texto): ${r.length ? 'FALHA ' + r.join(' ') : 'OK'}`); if (r.length) falhou = true;
if (falhou) process.exit(1);
