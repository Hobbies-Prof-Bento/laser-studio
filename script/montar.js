// Monta o app num único HTML (abre direto no navegador, sem internet).
// Uso: node montar.js <saida.html>
const fs = require('fs'), path = require('path'), d = __dirname;
let h = fs.readFileSync(path.join(d, 'app.html'), 'utf8');
const rep = (marca, txt) => { const i = h.indexOf(marca); if (i < 0) throw new Error('marca ' + marca); h = h.slice(0, i) + txt + h.slice(i + marca.length); };
rep('/*FONTE*/', 'window.FONTE=' + fs.readFileSync(path.join(d, 'fonte.json'), 'utf8') + ';');
rep('/*LOGO*/', 'window.LOGO=' + fs.readFileSync(path.join(d, 'logo.json'), 'utf8') + ';');
const lib = (a, b) => { for (const f of [path.join(d, 'libs', b)]) if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').replace(/<\/script/gi, '<\\/script'); throw new Error('biblioteca ' + b); };
rep('/*OPENTYPE*/', lib('opentype.js/dist/opentype.min.js', 'opentype.min.js'));
rep('/*QRCODE*/', lib('qrcode-generator/dist/qrcode.js', 'qrcode.js'));
rep('/*CONVERSOR*/', fs.readFileSync(path.join(d, 'conversor.js'), 'utf8'));
rep('/*RENDER3D*/', fs.readFileSync(path.join(d, 'render3d.js'), 'utf8'));
rep('/*CAIXA*/', fs.readFileSync(path.join(d, 'motor.js'), 'utf8'));
rep('/*APP*/', fs.readFileSync(path.join(d, 'app.js'), 'utf8'));
fs.mkdirSync(path.dirname(process.argv[2]), { recursive: true }); fs.writeFileSync(process.argv[2], h); console.log('ok', process.argv[2], (h.length / 1024).toFixed(0) + ' KB');
