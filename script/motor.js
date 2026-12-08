/* Laser Studio MetaBee — motor de caixas (sem dependências).
   Funciona no navegador (window.Caixa) e no Node (module.exports).
   Tipos: dispensador de resistores, caixa simples, divisórias, gaveteiro, caixa com dobradiça flexível, N lados, expositor, engrenagens, etiquetas, torre/casa de gato, porta-medalhas hexagonal (com silhuetas temáticas).
   Saídas: SVG plano (padrão, compatível com AutoLaser), SVG só com retas, DXF R12, SVG com grupos.
   Unidades: milímetros. */
(function (root) {
  'use strict';
  const VERSAO = 'v2.1';

  // ---------- resistores ----------
  const CORES = [
    ['preto', '#111'], ['marrom', '#7a4a1e'], ['vermelho', '#d11'], ['laranja', '#f80'], ['amarelo', '#fd0'],
    ['verde', '#2a2'], ['azul', '#26d'], ['violeta', '#83c'], ['cinza', '#888'], ['branco', '#eee']];
  const OURO = ['ouro', '#c9a227'], PRATA = ['prata', '#bbb'];

  function lerValor(txt) {
    let s = String(txt).trim().replace(/Ω|ohms?/gi, '').replace(/\s+/g, '').replace(',', '.');
    const mult = c => ({ r: 1, R: 1, k: 1e3, K: 1e3, m: 1e6, M: 1e6 })[c] || 1;
    let m = s.match(/^(\d+)([rRkKmM])(\d+)$/);
    if (m) return parseFloat(m[1] + '.' + m[3]) * mult(m[2]);
    m = s.match(/^(\d*\.?\d+)([rRkKmM]?)$/);
    if (m) return parseFloat(m[1]) * mult(m[2]);
    return NaN;
  }
  function numBR(v) { return (Math.round(v * 1000) / 1000).toString().replace('.', ','); }
  function rotulo(ohm) {
    if (ohm >= 1e6) return numBR(ohm / 1e6) + ' MΩ';
    if (ohm >= 1e3) return numBR(ohm / 1e3) + ' kΩ';
    return numBR(ohm) + ' Ω';
  }
  // Código de 4 faixas (2 dígitos + multiplicador + tolerância 5% ouro)
  function faixas(ohm) {
    if (!(ohm > 0)) return null;
    let e = Math.floor(Math.log10(ohm)) - 1;
    let d = Math.round(ohm / Math.pow(10, e));
    if (d >= 100) { d = Math.round(d / 10); e += 1; }
    if (e < -2 || e > 9) return null;
    const exato = Math.abs(d * Math.pow(10, e) - ohm) / ohm < 1e-9;
    const mul = e === -1 ? OURO : e === -2 ? PRATA : CORES[e];
    return { cores: [CORES[Math.floor(d / 10)], CORES[d % 10], mul, OURO], exato };
  }

  // ---------- geometria: união de retângulos -> contorno ortogonal ----------
  function contorno(adds, subs) {
    const X = [...new Set([].concat(...adds.concat(subs).map(r => [r[0], r[2]])))].sort((a, b) => a - b);
    const Y = [...new Set([].concat(...adds.concat(subs).map(r => [r[1], r[3]])))].sort((a, b) => a - b);
    const dentro = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
    const nx = X.length - 1, ny = Y.length - 1;
    const cheio = (i, j) => {
      if (i < 0 || j < 0 || i >= nx || j >= ny) return false;
      const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      return adds.some(r => dentro(r, cx, cy)) && !subs.some(r => dentro(r, cx, cy));
    };
    const C = []; for (let i = 0; i < nx; i++) { C.push([]); for (let j = 0; j < ny; j++) C[i].push(cheio(i, j)); }
    return tracar(C, X, Y);
  }
  // C[i][j] = célula cheia; X, Y = coordenadas das linhas da grade. Devolve laços ortogonais (material à esquerda)
  function tracar(C, X, Y) {
    const nx = X.length - 1, ny = Y.length - 1;
    const f = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && C[i][j];
    const arestas = []; // [i0,j0,i1,j1] em índices da grade; material à esquerda
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      if (!C[i][j]) continue;
      if (!f(i, j - 1)) arestas.push([i, j, i + 1, j]);
      if (!f(i + 1, j)) arestas.push([i + 1, j, i + 1, j + 1]);
      if (!f(i, j + 1)) arestas.push([i + 1, j + 1, i, j + 1]);
      if (!f(i - 1, j)) arestas.push([i, j + 1, i, j]);
    }
    const porInicio = new Map();
    arestas.forEach((a, k) => { const key = a[0] + ',' + a[1]; (porInicio.get(key) || porInicio.set(key, []).get(key)).push(k); });
    const usada = new Array(arestas.length).fill(false), laços = [];
    for (let k0 = 0; k0 < arestas.length; k0++) {
      if (usada[k0]) continue;
      const laço = []; let k = k0;
      while (!usada[k]) {
        usada[k] = true; const a = arestas[k]; laço.push(a);
        const cand = (porInicio.get(a[2] + ',' + a[3]) || []).filter(q => !usada[q]);
        if (!cand.length) break;
        // em ponto de pinça, preferir virar à esquerda (mantém laços simples)
        const dx = a[2] - a[0], dy = a[3] - a[1];
        cand.sort((p, q) => {
          const t = b => { const ex = arestas[b][2] - arestas[b][0], ey = arestas[b][3] - arestas[b][1]; return -(dx * ey - dy * ex); };
          return t(p) - t(q);
        });
        k = cand[0];
      }
      // juntar arestas colineares -> vértices
      const pts = laço.map(a => [X[a[0]], Y[a[1]]]);
      const v = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[(i - 1 + pts.length) % pts.length], c = pts[i], n = pts[(i + 1) % pts.length];
        const colin = (p[0] === c[0] && c[0] === n[0]) || (p[1] === c[1] && c[1] === n[1]);
        if (!colin) v.push(c);
      }
      laços.push(v);
    }
    return laços;
  }
  // desloca um laço ortogonal d mm para o lado sem material (fora do contorno, dentro dos furos)
  function deslocar(v, d) {
    if (!d) return v.map(p => p.slice());
    const n = v.length, lin = [];
    for (let i = 0; i < n; i++) {
      const a = v[i], b = v[(i + 1) % n];
      const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
      // normal à direita (lado sem material): (dy, -dx)
      lin.push(dx !== 0 ? { h: true, y: a[1] - dx * d } : { h: false, x: a[0] + dy * d });
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const e0 = lin[(i - 1 + n) % n], e1 = lin[i];
      const x = e0.h ? e1.x : e0.x, y = e0.h ? e0.y : e1.y;
      out.push([x, y]);
    }
    return out;
  }
  const f3 = x => (Math.round(x * 1000) / 1000).toString();
  function caminhoPoli(v, ox, oy) { return 'M' + v.map(p => f3(p[0] + ox) + ',' + f3(p[1] + oy)).join(' L') + ' Z'; }
  function caminhoFresta(cx, cy, L, w) { // retângulo com pontas redondas, horizontal (só M/L/C/Z)
    const r = w / 2, x0 = cx - L / 2 + r, x1 = cx + L / 2 - r, k = 0.5523 * r, P = (x, y) => f3(x) + ',' + f3(y);
    return `M${P(x0, cy - r)} L${P(x1, cy - r)} C${P(x1 + k, cy - r)} ${P(x1 + r, cy - k)} ${P(x1 + r, cy)} C${P(x1 + r, cy + k)} ${P(x1 + k, cy + r)} ${P(x1, cy + r)} ` +
      `L${P(x0, cy + r)} C${P(x0 - k, cy + r)} ${P(x0 - r, cy + k)} ${P(x0 - r, cy)} C${P(x0 - r, cy - k)} ${P(x0 - k, cy - r)} ${P(x0, cy - r)} Z`;
  }

  // ---------- normalização de caminhos (para softwares de laser exigentes, ex.: AutoLaser) ----------
  // Lê d com comandos absolutos M L H V Q C Z e devolve subcaminhos só com segmentos cúbicos/retos.
  function subcaminhos(d) {
    const tk = d.match(/[MLHVQCZA]|-?\d*\.?\d+(?:e-?\d+)?/g) || [], out = []; let i = 0, cmd = '', cur = null, x = 0, y = 0, sx = 0, sy = 0;
    const n = () => parseFloat(tk[i++]);
    while (i < tk.length) {
      if (/[A-Z]/.test(tk[i])) cmd = tk[i++];
      if (cmd === 'A') throw new Error('arco não suportado');
      if (cmd === 'M') { x = n(); y = n(); sx = x; sy = y; cur = { ini: [x, y], seg: [] }; out.push(cur); cmd = 'L'; }
      else if (cmd === 'L') { const a = n(), b = n(); cur.seg.push(['L', a, b]); x = a; y = b; }
      else if (cmd === 'H') { x = n(); cur.seg.push(['L', x, y]); }
      else if (cmd === 'V') { y = n(); cur.seg.push(['L', x, y]); }
      else if (cmd === 'C') { const v = [n(), n(), n(), n(), n(), n()]; cur.seg.push(['C', ...v]); x = v[4]; y = v[5]; }
      else if (cmd === 'Q') { const qx = n(), qy = n(), ex = n(), ey = n();
        cur.seg.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey]); x = ex; y = ey; }
      else if (cmd === 'Z') { x = sx; y = sy; cur = null; cmd = ''; }
      else throw new Error('comando inesperado ' + cmd + ' em ' + tk[i]);
    }
    return out.filter(s => s.seg.length);
  }
  function dSub(s) { return 'M' + f3(s.ini[0]) + ',' + f3(s.ini[1]) + s.seg.map(g => g[0] === 'L' ? ` L${f3(g[1])},${f3(g[2])}` : ` C${f3(g[1])},${f3(g[2])} ${f3(g[3])},${f3(g[4])} ${f3(g[5])},${f3(g[6])}`).join('') + ' Z'; }
  // transforma curvas em polilinha (n pedaços por curva)
  function poligono(s, n) {
    const p = [s.ini.slice()]; let x = s.ini[0], y = s.ini[1];
    s.seg.forEach(g => {
      if (g[0] === 'L') { x = g[1]; y = g[2]; p.push([x, y]); return; }
      for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t;
        p.push([u * u * u * x + 3 * u * u * t * g[1] + 3 * u * t * t * g[3] + t * t * t * g[5], u * u * u * y + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6]]); }
      x = g[5]; y = g[6];
    });
    const a = p[0], b = p[p.length - 1]; if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) p.pop();
    return p;
  }
  // separa um desenho em objetos: cada contorno externo + os furos dentro dele (ex.: cada letra, o hexágono do logo)
  function objetos(d) {
    const sub = subcaminhos(d).map(s => { const pg = poligono(s, 4), xs = pg.map(q => q[0]), ys = pg.map(q => q[1]);
      return { s, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
    const contem = (a, b) => a !== b && a.bb[0] <= b.bb[0] + 1e-6 && a.bb[1] <= b.bb[1] + 1e-6 && a.bb[2] >= b.bb[2] - 1e-6 && a.bb[3] >= b.bb[3] - 1e-6 &&
      (a.bb[2] - a.bb[0]) * (a.bb[3] - a.bb[1]) > (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]);
    const topo = sub.filter(b => !sub.some(a => contem(a, b)));
    const dono = new Map(); sub.forEach(b => { if (topo.includes(b)) return; const t = topo.filter(a => contem(a, b)).sort((p, q) => (p.bb[2] - p.bb[0]) - (q.bb[2] - q.bb[0]))[0]; if (t) (dono.get(t) || dono.set(t, []).get(t)).push(b); });
    return topo.map(t => [t].concat(dono.get(t) || []).map(o => o.s));
  }
  // ---------- texto (glifos DejaVu Sans Bold embutidos) ----------
  let FONTE = null, LOGO = null;
  function usarFonte(f) { FONTE = f; } function usarLogo(l) { LOGO = l; }
  function transformar(d, sx, sy, tx, ty) { // só comandos absolutos M L Q C H V Z
    const tk = d.match(/[MLQCHVZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || []; let out = [], cmd = '', par = 0;
    for (const k of tk) {
      if (/[A-Z]/.test(k)) { cmd = k; out.push(k); par = 0; continue; }
      const v = parseFloat(k);
      if (cmd === 'H') out.push(f3(v * sx + tx));
      else if (cmd === 'V') out.push(f3(v * sy + ty));
      else { out.push(f3(par % 2 === 0 ? v * sx + tx : v * sy + ty)); par++; }
    }
    return out.join(' ');
  }
  // fonte ativa: null = DejaVu Sans Bold embutida; ou um objeto de fonte do opentype.js (TTF/OTF do usuário)
  let FONTE_EXTRA = null;
  function usarFonteExtra(f) { FONTE_EXTRA = f || null; }
  const tamanhoOT = (f, alt) => { const cap = (f.tables.os2 && f.tables.os2.sCapHeight) || f.unitsPerEm * 0.7; return alt * f.unitsPerEm / cap; };
  function larguraTexto(txt, alt) {
    if (FONTE_EXTRA) return FONTE_EXTRA.getAdvanceWidth(txt, tamanhoOT(FONTE_EXTRA, alt));
    if (!FONTE) return 0; const s = alt / (0.73 * FONTE.upm); let w = 0;
    for (const ch of txt) w += (FONTE.g[ch] || FONTE.g['?'])[0] * s; return w;
  }
  // alt = altura das maiúsculas; (x, yBase) = início da linha de base
  function texto(txt, x, yBase, alt) {
    if (FONTE_EXTRA) return FONTE_EXTRA.getPath(txt, x, yBase, tamanhoOT(FONTE_EXTRA, alt)).toPathData(3);
    if (!FONTE) return ''; const s = alt / (0.73 * FONTE.upm); let d = '';
    for (const ch of txt) { const g = FONTE.g[ch] || FONTE.g['?']; if (g[1]) d += transformar(g[1], s, -s, x, yBase) + ' '; x += g[0] * s; }
    return d;
  }
  function textoCentro(txt, cx, yBase, alt) { return texto(txt, cx - larguraTexto(txt, alt) / 2, yBase, alt); }
  function logo(cx, cy, larg) {
    if (!LOGO) return ''; const [x0, y0, x1, y1] = LOGO.bb, s = larg / (x1 - x0);
    return transformar(LOGO.d, s, s, cx - (x0 + x1) / 2 * s, cy - (y0 + y1) / 2 * s);
  }
  function retArred(x, y, w, h, r) {
    return `M${f3(x + r)},${f3(y)} L${f3(x + w - r)},${f3(y)} Q${f3(x + w)},${f3(y)} ${f3(x + w)},${f3(y + r)} L${f3(x + w)},${f3(y + h - r)} Q${f3(x + w)},${f3(y + h)} ${f3(x + w - r)},${f3(y + h)} L${f3(x + r)},${f3(y + h)} Q${f3(x)},${f3(y + h)} ${f3(x)},${f3(y + h - r)} L${f3(x)},${f3(y + r)} Q${f3(x)},${f3(y)} ${f3(x + r)},${f3(y)} Z`;
  }
  const ret = (x, y, w, h) => `M${f3(x)},${f3(y)} L${f3(x + w)},${f3(y)} L${f3(x + w)},${f3(y + h)} L${f3(x)},${f3(y + h)} Z`;

  // desenho do resistor: devolve {d (gravação), faixas:[{d,cor}]}
  function desenhoResistor(cx, cy, comp, fx) {
    const h = comp * 0.3, bx = cx - comp / 2, by = cy - h / 2, parede = Math.max(0.6, h * 0.08), perna = comp * 0.28, fio = Math.max(0.8, h * 0.1);
    let d = retArred(bx, by, comp, h, h * 0.45) + ' ' + retArred(bx + parede, by + parede, comp - 2 * parede, h - 2 * parede, h * 0.45 - parede);
    d += ' ' + ret(bx - perna, cy - fio / 2, perna, fio) + ' ' + ret(bx + comp, cy - fio / 2, perna, fio);
    const fb = [], bw = comp * 0.075, pos = [0.22, 0.36, 0.5, 0.76];
    (fx ? fx.cores : []).forEach((c, i) => fb.push({ d: ret(bx + comp * pos[i] - bw / 2, by + parede, bw, h - 2 * parede), cor: c }));
    return { d, faixas: fb, largTotal: comp + 2 * perna };
  }

  // ---------- dentes do encaixe ----------
  function segs(a, b, alvo) {
    let n = Math.max(3, Math.round((b - a) / alvo)); if (n % 2 === 0) n += 1;
    const w = (b - a) / n; const s = [];
    for (let i = 0; i < n; i++) s.push([a + i * w, a + (i + 1) * w]);
    return s;
  }
  const pares = s => s.filter((_, i) => i % 2 === 0), impares = s => s.filter((_, i) => i % 2 === 1);

  // ---------- posição 3D das peças ----------
  // place: chapa perpendicular ao eixo n, de a até a+t; coordenadas locais u = s*P[ax]+o, v = s*P[ax]+o
  const pl = (n, a, t, u, v) => ({ n, a, t, u, v });
  // muda o sistema de eixos: mapa[eixoAntigo] = [eixoNovo, sinal, deslocamento]  (antigo = sinal*novo + desl)
  function remapear(place, mapa) {
    const [n2, sn, on] = mapa[place.n];
    const a2 = sn > 0 ? place.a - on : on - (place.a + place.t);
    const conv = ([ax, s, o]) => { const [ax2, sg, off] = mapa[ax]; return [ax2, s * sg, s * off + o]; };
    return { n: n2, a: a2, t: place.t, u: conv(place.u), v: conv(place.v) };
  }
  function mover(place, dx, dy, dz) { const d = { x: dx, y: dy, z: dz };
    const conv = ([ax, s, o]) => [ax, s, o - s * d[ax]]; return { n: place.n, a: place.a + d[place.n], t: place.t, u: conv(place.u), v: conv(place.v) }; }
  const caixa3 = (x0, y0, z0, x1, y1, z1) => [x0, y0, z0, x1, y1, z1];

  // ---------- caixa aberta com encaixe de dentes (base de todos os tipos) ----------
  // eixos: x = largura (Wo), y = profundidade (Do, frente em y=0), z = altura (Ho). Medidas externas.
  // o.topo: 'liso' | 'abas' (2 abas na frente/trás para tampa solta) | 'dentes' (tampa colada com dentes)
  // o.extras[nome] = {adds, subs, furos, grav} somados à peça
  function caixaAberta(Wo, Do, Ho, t, dedo, o) {
    o = o || {}; const topo = o.topo || 'liso', ex = o.extras || {}, aw = o.abaLarg || 16, abaX = o.abaX || [Wo / 2];
    const sv = segs(0, Ho, dedo), sw = segs(0, Wo, dedo), sd = segs(t, Do - t, dedo);
    const vTopo = topo === 'dentes' ? t : 0;
    const parede = () => {
      const adds = [[t, vTopo, Wo - t, Ho - t]];
      pares(sv).forEach(s => { adds.push([0, s[0], t, s[1]]); adds.push([Wo - t, s[0], Wo, s[1]]); });
      pares(sw).forEach(s => adds.push([s[0], Ho - t, s[1], Ho]));
      if (topo === 'dentes') pares(sw).forEach(s => adds.push([s[0], 0, s[1], t]));
      if (topo === 'abas') abaX.forEach(x => adds.push([x - aw / 2, -t, x + aw / 2, 0]));
      return adds;
    };
    const lado = () => {
      const adds = [[t, vTopo, Do - t, Ho - t]];
      impares(sv).forEach(s => { adds.push([0, s[0], t, s[1]]); adds.push([Do - t, s[0], Do, s[1]]); });
      pares(sd).forEach(s => adds.push([s[0], Ho - t, s[1], Ho]));
      if (topo === 'dentes') pares(sd).forEach(s => adds.push([s[0], 0, s[1], t]));
      return adds;
    };
    const chapa = () => {
      const adds = [[t, t, Wo - t, Do - t]];
      impares(sw).forEach(s => { adds.push([s[0], 0, s[1], t]); adds.push([s[0], Do - t, s[1], Do]); });
      impares(sd).forEach(s => { adds.push([0, s[0], t, s[1]]); adds.push([Wo - t, s[0], Wo, s[1]]); });
      return adds;
    };
    const P = [
      { nome: 'fundo', adds: chapa(), place: pl('z', 0, t, ['x', 1, 0], ['y', 1, 0]) },
      { nome: 'frente', adds: parede(), place: pl('y', 0, t, ['x', 1, 0], ['z', -1, Ho]) },
      { nome: 'traseira', adds: parede(), place: pl('y', Do - t, t, ['x', 1, 0], ['z', -1, Ho]) },
      { nome: 'lado_esq', adds: lado(), place: pl('x', 0, t, ['y', 1, 0], ['z', -1, Ho]) },
      { nome: 'lado_dir', adds: lado(), place: pl('x', Wo - t, t, ['y', 1, 0], ['z', -1, Ho]) }
    ];
    if (topo === 'dentes') P.push({ nome: 'tampa', adds: chapa(), place: pl('z', Ho - t, t, ['x', 1, 0], ['y', 1, 0]) });
    P.forEach(p => { const e = ex[p.nome] || {}; if (e.entalhe) p.entalhe = e.entalhe; p.subs = (e.subs || []).slice(); p.adds = p.adds.concat(e.adds || []); p.furos = e.furos || []; p.grav = e.grav || []; p.linhas = e.linhas || []; });
    const casca = [caixa3(0, 0, 0, Wo, Do, t), caixa3(0, 0, 0, Wo, t, Ho), caixa3(0, Do - t, 0, Wo, Do, Ho), caixa3(0, 0, 0, t, Do, Ho), caixa3(Wo - t, 0, 0, Wo, Do, Ho)];
    if (topo === 'dentes') casca.push(caixa3(0, 0, Ho - t, Wo, Do, Ho));
    return { pecas: P, casca, vazios: [] };
  }
  // tampa solta que encaixa nas abas da frente e de trás
  function tampaAbas(Wo, Do, Ho, t, aw, c, furos, grav, abaX) {
    abaX = abaX || [Wo / 2]; const subs = [], vazios = [];
    abaX.forEach(x => { subs.push([x - aw / 2 - c, -1, x + aw / 2 + c, t + c], [x - aw / 2 - c, Do - t - c, x + aw / 2 + c, Do + 1]);
      vazios.push(caixa3(x - aw / 2 - c, 0, Ho, x + aw / 2 + c, t + c, Ho + t), caixa3(x - aw / 2 - c, Do - t - c, Ho, x + aw / 2 + c, Do, Ho + t)); });
    return { nome: 'tampa', adds: [[0, 0, Wo, Do]], subs, furos: furos || [], grav: grav || [], linhas: [], place: pl('z', Ho, t, ['x', 1, 0], ['y', 1, 0]), vazios };
  }
  // puxador: meia-lua na borda de cima da frente (tampa solta). Devolve {abaX, extras da frente} e confere se cabe.
  function puxadorFrente(p, Wo, Ho, t) {
    if (!p.puxador) return { abaX: null };
    const r = p.puxadorR, aw = p.abaLarg, abaX = [Wo * 0.25, Wo * 0.75];
    if (Wo / 2 - r - 3 < Wo * 0.25 + aw / 2 || Wo * 0.25 - aw / 2 < t + 3) throw new Error(`Caixa estreita demais para o puxador de raio ${n2(r)} mm com duas abas de ${n2(aw)} mm: diminua o raio ou as abas.`);
    if (r > Ho - t - 5) throw new Error('Puxador mais fundo que a altura da caixa.');
    return { abaX, entalhe: { cx: Wo / 2, r } };
  }
  // corta a meia-lua no laço externo (borda v = 0) de uma peça de retângulos
  function aplicarEntalhe(pc) {
    const e = pc.entalhe, l = pc.laços[0], n = 16;
    for (let i = 0; i < l.length; i++) {
      const a = l[i], b = l[(i + 1) % l.length];
      if (Math.abs(a[1]) > 1e-9 || Math.abs(b[1]) > 1e-9) continue;
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); if (e.cx - e.r < x0 || e.cx + e.r > x1) continue;
      const arco = []; for (let k = 0; k <= n; k++) { const g = Math.PI * k / n; arco.push([e.cx - e.r * Math.cos(g), e.r * Math.sin(g)]); }
      if (a[0] > b[0]) arco.reverse();
      l.splice(i + 1, 0, ...arco); pc.geral = true; return;
    }
    throw new Error('não achei a borda de cima para o puxador');
  }

  // ---------- gravação genérica: logo em cima, linhas de texto embaixo, dentro de um retângulo ----------
  // gira180: para peças cuja leitura, montada, fica de cabeça para baixo (topo do gaveteiro, tampa com dobradiça)
  function blocoGravacao(r, comLogo, linhas, altMax, gira180) {
    const res = blocoGravacao0(r, comLogo, linhas, altMax);
    return gira180 ? res.map(g => ({ d: transformar(g.d, -1, -1, r[0] + r[2], r[1] + r[3]), cor: g.cor })) : res;
  }
  function blocoGravacao0(r, comLogo, linhas, altMax) {
    const [x0, y0, x1, y1] = r, W = x1 - x0, H = y1 - y0, out = []; linhas = (linhas || []).filter(Boolean);
    if (W <= 4 || H <= 4) return out;
    const temLogo = comLogo && LOGO; const fatias = (temLogo ? 1.6 : 0) + linhas.length; if (!fatias) return out;
    const h1 = H / fatias; let y = y0;
    if (temLogo) {
      const razao = (LOGO.bb[3] - LOGO.bb[1]) / (LOGO.bb[2] - LOGO.bb[0]), larg = Math.min(W * 0.85, h1 * 1.6 * 0.8 / razao);
      out.push({ d: logo((x0 + x1) / 2, y + h1 * 0.8, larg) }); y += h1 * 1.6;
    }
    linhas.forEach(l => {
      let th = Math.min(h1 * 0.6, altMax || 12); const w = larguraTexto(l, th); if (w > W * 0.92) th *= W * 0.92 / w;
      out.push({ d: textoCentro(l, (x0 + x1) / 2, y + h1 / 2 + th / 2, th) }); y += h1;
    });
    return out;
  }
  const ok = (p, k, def) => (p[k] === undefined ? def : p[k]);

  // =====================================================================
  // TIPOS DE CAIXA. Cada um: {nome, descricao, params:[...], gerar(p) -> {pecas, casca, vazios, medidas, resumo}}
  // =====================================================================
  const COMUNS = [
    { k: 'mdf', rot: 'Espessura do MDF', tipo: 'num', def: 3.0, min: 1.5, max: 10, passo: 0.05, sup: 'medir', grupo: 'Material e laser',
      perg: 'Espessura do MDF, medida com paquímetro (mm)?' },
    { k: 'kerf', rot: 'Kerf (largura do corte)', tipo: 'num', def: 0.15, min: 0, max: 1, passo: 0.01, sup: 'testar', grupo: 'Material e laser' },
    { k: 'dedo', rot: 'Largura dos dentes', tipo: 'num', def: 10, min: 4, max: 60, passo: 0.5, grupo: 'Material e laser' },
    { k: 'chapaL', rot: 'Chapa: largura', tipo: 'num', def: 600, min: 50, max: 3000, grupo: 'Material e laser' },
    { k: 'chapaA', rot: 'Chapa: altura', tipo: 'num', def: 400, min: 50, max: 3000, grupo: 'Material e laser' },
    { k: 'margem', rot: 'Margem da chapa', tipo: 'num', def: 5, min: 0, max: 50, grupo: 'Material e laser' },
    { k: 'espaco', rot: 'Espaço entre peças', tipo: 'num', def: 3, min: 0, max: 50, grupo: 'Material e laser' }
  ];
  const TIPOS = {};

  // ---------- 1. resistores ----------
  TIPOS.resistores = {
    passos: ["Encaixe {lado_esq} e {lado_dir} em {frente} e {traseira} (os dentes se alternam).", "Encaixe o conjunto em {fundo}. Se quiser, passe cola branca nos dentes.", "Coloque a fita em sanfona dentro e puxe a ponta pela fresta de {tampa}.", "Apoie {tampa} sobre as paredes encaixando as duas abas nos entalhes."],
    nome: 'Dispensador de resistores', descricao: 'Caixa de lenço para fita de resistores: a fita sai pela fresta da tampa.',
    params: [
      { k: 'valor', rot: 'Valor (ex.: 10k, 4k7, 220)', tipo: 'valor', def: '10k', grupo: 'Resistor', perg: 'Qual o valor do resistor desta caixa? (ex.: 10k, 4k7, 220, 1M)' },
      { k: 'fitaLargura', rot: 'Largura da fita (ponta a ponta)', tipo: 'num', def: 70, min: 20, max: 300, passo: 0.5, grupo: 'Fita e caixa (mm)', perg: 'Largura da fita, de ponta a ponta dos terminais (mm)?' },
      { k: 'folgaLateral', rot: 'Folga da fita em cada lado', tipo: 'num', def: 5, min: 0, max: 50, passo: 0.5, sup: 'suposição', grupo: 'Fita e caixa (mm)' },
      { k: 'profInterna', rot: 'Comprimento interno', tipo: 'num', def: 90, min: 20, max: 380, sup: 'suposição', grupo: 'Fita e caixa (mm)', perg: 'Comprimento interno, no sentido das dobras da sanfona (mm)? Dica: distância entre duas dobras + 10 mm.' },
      { k: 'alturaInterna', rot: 'Altura interna', tipo: 'num', def: 60, min: 15, max: 300, sup: 'suposição', grupo: 'Fita e caixa (mm)', perg: 'Altura interna (mm)? Quanto maior, mais fita cabe.' },
      { k: 'frestaLarg', rot: 'Largura da fresta', tipo: 'num', def: 8, min: 3, max: 30, passo: 0.5, sup: 'suposição', grupo: 'Fita e caixa (mm)', perg: 'Largura da fresta (mm)? Se testou a tira de frestas, diga qual funcionou melhor.' },
      { k: 'frestaFolga', rot: 'Folga da fresta em cada ponta', tipo: 'num', def: 2, min: 0, max: 20, passo: 0.5, grupo: 'Fita e caixa (mm)' },
      { k: 'abaLarg', rot: 'Largura das abas da tampa', tipo: 'num', def: 16, min: 6, max: 60, passo: 0.5, grupo: 'Fita e caixa (mm)' },
      { k: 'abaFolga', rot: 'Folga das abas da tampa', tipo: 'num', def: 0.2, min: 0, max: 2, passo: 0.05, grupo: 'Fita e caixa (mm)' },
      { k: 'logo', rot: 'Logo MetaBee', tipo: 'bool', def: true, grupo: 'Gravação' },
      { k: 'gravarValor', rot: 'Valor (ex.: 10 kΩ)', tipo: 'bool', def: true, grupo: 'Gravação' },
      { k: 'gravarCores', rot: 'Desenho com faixas e nomes das cores', tipo: 'bool', def: true, grupo: 'Gravação' }
    ].concat(COMUNS),
    lotePorValor: true,
    gerar(p) {
      const t = p.mdf, W = p.fitaLargura + 2 * p.folgaLateral, D = p.profInterna, H = p.alturaInterna;
      const Wo = W + 2 * t, Do = D + 2 * t, Ho = H + t, frestaL = p.fitaLargura + 2 * p.frestaFolga;
      const cx = caixaAberta(Wo, Do, Ho, t, p.dedo, { topo: 'abas', abaLarg: p.abaLarg });
      const furo = { tipo: 'fresta', cx: Wo / 2, cy: Do / 2, L: frestaL, w: p.frestaLarg };
      const tampa = tampaAbas(Wo, Do, Ho, t, p.abaLarg, p.abaFolga, [furo], gravacaoResistor(p, Wo, Do, t));
      cx.pecas.unshift(tampa); cx.casca.push(caixa3(0, 0, Ho, Wo, Do, Ho + t));
      cx.vazios = tampa.vazios.concat([caixa3(Wo / 2 - frestaL / 2, Do / 2 - p.frestaLarg / 2, Ho, Wo / 2 + frestaL / 2, Do / 2 + p.frestaLarg / 2, Ho + t)]);
      const ohm = lerValor(p.valor), fx = faixas(ohm);
      cx.resumo = `externo ${n2(Wo)} × ${n2(Do)} × ${n2(Ho + t)} mm · interno ${n2(W)} × ${n2(D)} × ${n2(H)} mm · fresta ${n2(frestaL)} × ${n2(p.frestaLarg)} mm · ` +
        (isFinite(ohm) ? rotulo(ohm) + (fx ? ' = ' + fx.cores.map(c => c[0]).join(', ') + (fx.exato ? '' : ' (fora da série de 2 dígitos!)') : '') : 'valor inválido');
      cx.externo = [Wo, Do, Ho + t];
      return cx;
    }
  };
  function gravacaoResistor(p, Wo, Do, t) {
    const c = p.abaFolga, out = [];
    const ohm = lerValor(p.valor), fx = faixas(ohm);
    const topoLivre = t + c + 2, meioCima = Do / 2 - p.frestaLarg / 2 - 3, meioBaixo = Do / 2 + p.frestaLarg / 2 + 3, baseLivre = Do - t - c - 2;
    const largUtil = Wo - 2 * t - 6;
    if (p.logo && LOGO) {
      const alturaMax = meioCima - topoLivre, razao = (LOGO.bb[3] - LOGO.bb[1]) / (LOGO.bb[2] - LOGO.bb[0]);
      const larg = Math.min(largUtil * 0.8, alturaMax * 0.8 / razao);
      if (larg > 5) out.push({ d: logo(Wo / 2, (topoLivre + meioCima) / 2, larg) });
    }
    const alt = baseLivre - meioBaixo; let y = meioBaixo;
    if (p.gravarValor && isFinite(ohm)) {
      const th = Math.min(alt * 0.3, 11); y += th; out.push({ d: textoCentro(rotulo(ohm), Wo / 2, y, th) }); y += alt * 0.08;
    }
    if (p.gravarCores && fx) {
      const comp = Math.min(largUtil * 0.62, alt * 0.9);
      const dr = desenhoResistor(Wo / 2, y + comp * 0.15 + 1, comp, fx);
      out.push({ d: dr.d }); dr.faixas.forEach(f => out.push({ d: f.d, cor: f.cor[1] }));
      y += comp * 0.3 + 2 + alt * 0.06;
      const nomes = fx.cores.map(c => c[0]).join(' · '), th2 = Math.min(3.2, largUtil / (larguraTexto(nomes, 1) || 1));
      out.push({ d: textoCentro(nomes, Wo / 2, y + th2, th2) });
    }
    return out;
  }
  const n2 = v => (Math.round(v * 100) / 100).toString().replace('.', ',');

  // medidas internas/externas comuns
  const MEDIDAS = (larg, prof, alt) => [
    { k: 'medidas', rot: 'As medidas são', tipo: 'opc', opcoes: ['internas', 'externas'], def: 'internas', grupo: 'Medidas (mm)', perg: 'As medidas que você vai me passar são internas (espaço útil) ou externas (tamanho final)?' },
    { k: 'largura', rot: 'Largura', tipo: 'num', def: larg, min: 15, max: 1000, grupo: 'Medidas (mm)', perg: 'Largura (mm)?' },
    { k: 'profundidade', rot: 'Profundidade', tipo: 'num', def: prof, min: 15, max: 1000, grupo: 'Medidas (mm)', perg: 'Profundidade (mm)?' },
    { k: 'altura', rot: 'Altura', tipo: 'num', def: alt, min: 10, max: 1000, grupo: 'Medidas (mm)', perg: 'Altura (mm)?' }];
  const GRAV = [
    { k: 'logo', rot: 'Logo MetaBee', tipo: 'bool', def: true, grupo: 'Gravação', perg: 'Gravar o logo MetaBee?' },
    { k: 'texto', rot: 'Texto gravado', tipo: 'texto', def: '', grupo: 'Gravação', perg: 'Algum texto para gravar? (deixe "nenhum" para não gravar)' }];

  // ---------- 2. caixa simples ----------
  TIPOS.simples = {
    passos: ["Encaixe {lado_esq} e {lado_dir} em {frente} e {traseira}.", "Encaixe o conjunto em {fundo} (cola branca opcional).", "Tampa: apoie {tampa} sobre as abas (tampa solta) ou encaixe e cole (fechada)."],
    nome: 'Caixa simples', descricao: 'Caixa com encaixe de dentes: aberta, com tampa solta (abas) ou fechada.',
    params: [{ k: 'tampa', rot: 'Tampa', tipo: 'opc', opcoes: ['aberta', 'solta com abas', 'fechada (colada)'], def: 'solta com abas', grupo: 'Caixa', perg: 'Como é a tampa?' }]
      .concat(MEDIDAS(100, 80, 50), [
        { k: 'abaLarg', rot: 'Largura das abas da tampa', tipo: 'num', def: 16, min: 6, max: 60, grupo: 'Caixa' },
        { k: 'abaFolga', rot: 'Folga das abas da tampa', tipo: 'num', def: 0.2, min: 0, max: 2, passo: 0.05, grupo: 'Caixa' },
        { k: 'puxador', rot: 'Puxador (meia-lua na frente, tampa solta)', tipo: 'bool', def: false, grupo: 'Caixa', perg: 'Faço o puxador (meia-lua na borda da frente) para abrir a tampa com o dedo? (só para tampa solta)' },
        { k: 'puxadorR', rot: 'Puxador: raio', tipo: 'num', def: 12, min: 5, max: 40, passo: 0.5, sup: 'suposição', grupo: 'Caixa' },
        { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Caixa' }], GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, tp = p.tampa.startsWith('solta') ? 'abas' : p.tampa.startsWith('fechada') ? 'dentes' : 'liso';
      const int = p.medidas === 'internas';
      const Wo = int ? p.largura + 2 * t : p.largura, Do = int ? p.profundidade + 2 * t : p.profundidade;
      // altura: com tampa solta a tampa fica por cima das paredes
      const Ho = int ? p.altura + t + (tp === 'dentes' ? t : 0) : p.altura - (tp === 'abas' ? t : 0);
      const px = tp === 'abas' ? puxadorFrente(p, Wo, Ho, t) : { abaX: null };
      const cx = caixaAberta(Wo, Do, Ho, t, p.dedo, { topo: tp, abaLarg: p.abaLarg, abaX: px.abaX, extras: px.entalhe ? { frente: { entalhe: px.entalhe } } : {} });
      const linhas = p.texto ? String(p.texto).split('|') : [];
      if (tp === 'abas') {
        const tampa = tampaAbas(Wo, Do, Ho, t, p.abaLarg, p.abaFolga, [], blocoGravacao([t + 3, t + p.abaFolga + 3, Wo - t - 3, Do - t - p.abaFolga - 3], p.logo, linhas), px.abaX);
        cx.pecas.unshift(tampa); cx.casca.push(caixa3(0, 0, Ho, Wo, Do, Ho + t)); cx.vazios = tampa.vazios;
      } else if (tp === 'dentes') {
        cx.pecas.find(q => q.nome === 'tampa').grav = blocoGravacao([t + 3, t + 3, Wo - t - 3, Do - t - 3], p.logo, linhas);
      } else {
        cx.pecas.find(q => q.nome === 'frente').grav = blocoGravacao([t + 3, 3, Wo - t - 3, Ho - t - 3], p.logo, linhas);
      }
      const Htot = Ho + (tp === 'abas' ? t : 0);
      cx.resumo = `externo ${n2(Wo)} × ${n2(Do)} × ${n2(Htot)} mm · interno ${n2(Wo - 2 * t)} × ${n2(Do - 2 * t)} × ${n2(Ho - t - (tp === 'dentes' ? t : 0))} mm`;
      cx.externo = [Wo, Do, Htot];
      return cx;
    }
  };

  // ---------- 3. divisórias ----------
  TIPOS.divisorias = {
    passos: ["Divisórias soltas: monte a caixa (laterais nas paredes de frente e trás, depois o fundo), cruze as divisórias (as que têm rasgo embaixo entram por cima das que têm rasgo em cima) e desça a grade dentro da caixa.",
      "Divisórias fixas: cruze as divisórias, encaixe as abas de baixo nos rasgos do {fundo}, depois encaixe {frente} e {traseira} nas abas das pontas e feche com {lado_esq} e {lado_dir}. Cola branca nas abas deixa tudo rígido.",
      "Tampa solta: apoie {tampa} sobre as duas abas. Tampa fechada: encaixe e cole os dentes."],
    nome: 'Caixa com divisórias', descricao: 'Grade de divisórias com encaixe meia-madeira, soltas ou fixas (com abas nas paredes e no fundo); caixa aberta, com tampa solta ou fechada.',
    params: [{ k: 'comCaixa', rot: 'Gerar a caixa junto', tipo: 'bool', def: true, grupo: 'Divisórias', perg: 'Gero a caixa junto com as divisórias? (não = só divisórias para uma caixa que você já tem)' },
      { k: 'fixacao', rot: 'Divisórias', tipo: 'opc', opcoes: ['soltas', 'fixas (abas nas paredes e no fundo)'], def: 'soltas', grupo: 'Divisórias', perg: 'As divisórias ficam soltas (a grade sai inteira) ou fixas (abas encaixadas nas paredes e no fundo)?' },
      { k: 'tampa', rot: 'Tampa', tipo: 'opc', opcoes: ['aberta', 'solta com abas', 'fechada (colada)'], def: 'aberta', grupo: 'Divisórias', perg: 'Como é a tampa? Aberta, solta com abas ou fechada (colada)?' }]
      .concat(MEDIDAS(150, 100, 40), [
        { k: 'colunas', rot: 'Compartimentos na largura', tipo: 'num', def: 3, min: 1, max: 20, passo: 1, grupo: 'Divisórias', perg: 'Quantos compartimentos na largura?' },
        { k: 'linhas', rot: 'Compartimentos na profundidade', tipo: 'num', def: 2, min: 1, max: 20, passo: 1, grupo: 'Divisórias', perg: 'Quantos compartimentos na profundidade?' },
        { k: 'tamCols', rot: 'Larguras das colunas (mm, ex.: 30, 50, 40; vazio = iguais)', tipo: 'texto', def: '', grupo: 'Divisórias', perg: 'Quer compartimentos de larguras diferentes? Digite as larguras em mm separadas por vírgula (ex.: 30, 50, 40) ou "nenhum" para todos iguais.' },
        { k: 'tamLins', rot: 'Profundidades das linhas (mm, vazio = iguais)', tipo: 'texto', def: '', grupo: 'Divisórias', perg: 'E profundidades diferentes? (mm separados por vírgula, ou "nenhum")' },
        { k: 'alturaDivMm', rot: 'Altura das divisórias, medida do chão (mm; 0 = até a borda)', tipo: 'num', def: 0, min: 0, max: 1000, passo: 0.5, grupo: 'Divisórias', perg: 'Altura das divisórias em mm, medida do chão (por baixo do fundo) até o topo da divisória? Se passar da parede, paro na altura da parede. (0 = até a borda)' },
        { k: 'folgaDiv', rot: 'Folga das divisórias soltas', tipo: 'num', def: 0.5, min: 0, max: 3, passo: 0.1, sup: 'suposição', grupo: 'Divisórias' },
        { k: 'folgaFixa', rot: 'Folga dos rasgos das divisórias fixas', tipo: 'num', def: 0.1, min: 0, max: 1, passo: 0.05, sup: 'testar', grupo: 'Divisórias' },
        { k: 'abaLarg', rot: 'Largura das abas da tampa', tipo: 'num', def: 16, min: 6, max: 60, grupo: 'Divisórias' },
        { k: 'abaFolga', rot: 'Folga das abas da tampa', tipo: 'num', def: 0.2, min: 0, max: 2, passo: 0.05, grupo: 'Divisórias' },
        { k: 'puxador', rot: 'Puxador (meia-lua na frente, tampa solta)', tipo: 'bool', def: false, grupo: 'Divisórias', perg: 'Faço o puxador (meia-lua na borda da frente) para abrir a tampa com o dedo? (só para tampa solta)' },
        { k: 'puxadorR', rot: 'Puxador: raio', tipo: 'num', def: 12, min: 5, max: 40, passo: 0.5, sup: 'suposição', grupo: 'Divisórias' },
        { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Divisórias' }], GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, int = p.medidas === 'internas', tp = !p.comCaixa ? 'liso' : p.tampa.startsWith('solta') ? 'abas' : p.tampa.startsWith('fechada') ? 'dentes' : 'liso';
      const fixa = p.comCaixa && p.fixacao.startsWith('fixas'), c = fixa ? 0 : p.folgaDiv, ff = p.folgaFixa;
      const W = int ? p.largura : p.largura - 2 * t, D = int ? p.profundidade : p.profundidade - 2 * t;
      const H = int ? p.altura : p.altura - t - (tp === 'dentes' ? t : 0) - (tp === 'abas' ? t : 0);
      const Wo = W + 2 * t, Do = D + 2 * t, Ho = H + t + (tp === 'dentes' ? t : 0);
      // altura digitada = do chão (por baixo do fundo) até o topo da divisória; passa da parede -> para na altura da parede
      // sem caixa: mede da base da própria divisória
      const z0 = p.comCaixa ? t : 0, hPedida = +p.alturaDivMm || 0, hMin = 10 + z0;
      const hd = hPedida > 0 ? Math.min(H, Math.max(10, hPedida - z0)) : H;
      const avisoAlt = hPedida <= 0 ? '' : hPedida - z0 > H + 1e-9 ? ` (pedido ${n2(hPedida)} mm, limitado à ${p.comCaixa ? 'parede' : 'altura informada'})` : hPedida < hMin - 1e-9 ? ` (pedido ${n2(hPedida)} mm, aumentado para o mínimo de ${n2(hMin)} mm)` : '';
      // posições das divisórias: tamanhos digitados (o último compartimento fica com o que sobrar) ou iguais
      const cortes = (lista, n, L, nome) => {
        const v = String(lista || '').split(/[;,\s]+/).map(x => parseFloat(x.replace(',', '.'))).filter(x => x > 0);
        if (!v.length) { const c = (L - (n - 1) * t) / n; return { pos: Array.from({ length: n - 1 }, (_, i) => t + (i + 1) * c + i * t), tam: Array(n).fill(c) }; }
        const resto = L - v.reduce((a, b) => a + b, 0) - v.length * t;
        if (resto < 3) throw new Error(`As ${nome} digitadas somam mais que o espaço interno (${n2(L)} mm, contando ${n2(t)} mm de cada divisória).`);
        const tam = v.concat([resto]), pos = []; let x = t; v.forEach(c => { x += c; pos.push(x); x += t; });
        return { pos, tam };
      };
      const cx_ = cortes(p.tamCols, Math.round(p.colunas), W, 'larguras'), cy_ = cortes(p.tamLins, Math.round(p.linhas), D, 'profundidades');
      const xs = cx_.pos, ys = cy_.pos, nx = xs.length + 1, ny = ys.length + 1;
      const fs = 0.1; // folga do rasgo meia-madeira por lado
      const Ly0 = t + c, Ly1 = Do - t - c, Lx0 = t + c, Lx1 = Wo - t - c;
      // divisórias fixas: abas nas pontas (atravessam as paredes) e embaixo (atravessam o fundo), entre os cruzamentos
      const te = Math.min(30, hd * 0.5), va = hd / 2 - te / 2, vb = hd / 2 + te / 2, vParede = v => Ho - t - hd + v;
      const ex = { frente: { subs: [] }, traseira: { subs: [] }, lado_esq: { subs: [] }, lado_dir: { subs: [] }, fundo: { subs: [] } };
      const trechos = (cruz, a, b) => { const r = []; let ini = a; cruz.forEach(q => { r.push([ini, q]); ini = q + t; }); r.push([ini, b]); return r; };
      const abasDiv = [];
      xs.forEach(x => { if (!fixa) return;
        ['frente', 'traseira'].forEach(w => ex[w].subs.push([x - ff, vParede(va) - ff, x + t + ff, vParede(vb) + ff]));
        trechos(ys, t, Do - t).forEach(([a, b]) => { const L = Math.min(20, (b - a) * 0.4), m = (a + b) / 2; ex.fundo.subs.push([x - ff, m - L / 2 - ff, x + t + ff, m + L / 2 + ff]); abasDiv.push(['y', x, m, L]); });
      });
      ys.forEach(y => { if (!fixa) return;
        ['lado_esq', 'lado_dir'].forEach(w => ex[w].subs.push([y - ff, vParede(va) - ff, y + t + ff, vParede(vb) + ff]));
        trechos(xs, t, Wo - t).forEach(([a, b]) => { const L = Math.min(20, (b - a) * 0.4), m = (a + b) / 2; ex.fundo.subs.push([m - L / 2 - ff, y - ff, m + L / 2 + ff, y + t + ff]); abasDiv.push(['x', y, m, L]); });
      });
      const px = tp === 'abas' ? puxadorFrente(p, Wo, Ho, t) : { abaX: null }; if (px.entalhe) ex.frente.entalhe = px.entalhe;
      const cx = p.comCaixa ? caixaAberta(Wo, Do, Ho, t, p.dedo, { topo: tp, abaLarg: p.abaLarg, abaX: px.abaX, extras: ex }) : { pecas: [], casca: [], vazios: [] };
      const linhasTxt = p.texto ? String(p.texto).split('|') : [];
      if (p.comCaixa) {
        if (tp === 'abas') {
          const tampa = tampaAbas(Wo, Do, Ho, t, p.abaLarg, p.abaFolga, [], blocoGravacao([t + 3, t + p.abaFolga + 3, Wo - t - 3, Do - t - p.abaFolga - 3], p.logo, linhasTxt), px.abaX);
          cx.pecas.unshift(tampa); cx.casca.push(caixa3(0, 0, Ho, Wo, Do, Ho + t)); cx.vazios = tampa.vazios.slice();
        } else if (tp === 'dentes') cx.pecas.find(q => q.nome === 'tampa').grav = blocoGravacao([t + 3, t + 3, Wo - t - 3, Do - t - 3], p.logo, linhasTxt);
        else cx.pecas.find(q => q.nome === 'frente').grav = blocoGravacao([t + 3, 3, Wo - t - 3, Ho - t - 3], p.logo, linhasTxt);
        cx.pecas.forEach(q => { if (q.place && ex[q.nome]) ex[q.nome].subs.forEach(s => cx.vazios.push(caixaDe(q.place, s))); });
      }
      // divisória ao longo de y (plano x = xi): rasgos de baixo para cima nos cruzamentos
      xs.forEach((x, i) => {
        const subs = ys.map(y => [y - Ly0 - fs, hd / 2, y + t - Ly0 + fs, hd + (fixa ? t : 0) + 1]), adds = [[0, 0, Ly1 - Ly0, hd]];
        if (fixa) { adds.push([-t, va, 0, vb], [Ly1 - Ly0, va, Ly1 - Ly0 + t, vb]); abasDiv.filter(a => a[0] === 'y' && a[1] === x).forEach(a => adds.push([a[2] - Ly0 - a[3] / 2, hd, a[2] - Ly0 + a[3] / 2, hd + t])); }
        cx.pecas.push({ nome: 'divisoria_y' + (i + 1), adds, subs, furos: [], grav: [], linhas: [], place: pl('x', x, t, ['y', 1, -Ly0], ['z', -1, t + hd]) });
      });
      ys.forEach((y, j) => {
        const subs = xs.map(x => [x - Lx0 - fs, -1, x + t - Lx0 + fs, hd / 2]), adds = [[0, 0, Lx1 - Lx0, hd]];
        if (fixa) { adds.push([-t, va, 0, vb], [Lx1 - Lx0, va, Lx1 - Lx0 + t, vb]); abasDiv.filter(a => a[0] === 'x' && a[1] === y).forEach(a => adds.push([a[2] - Lx0 - a[3] / 2, hd, a[2] - Lx0 + a[3] / 2, hd + t])); }
        cx.pecas.push({ nome: 'divisoria_x' + (j + 1), adds, subs, furos: [], grav: [], linhas: [], place: pl('y', y, t, ['x', 1, -Lx0], ['z', -1, t + hd]) });
      });
      const Htot = Ho + (tp === 'abas' ? t : 0);
      cx.resumo = `externo ${n2(Wo)} × ${n2(Do)} × ${n2(Htot)} mm · ${nx} × ${ny} compartimentos (larguras ${cx_.tam.map(n2).join(' / ')}; profundidades ${cy_.tam.map(n2).join(' / ')} mm) · divisórias ${fixa ? 'fixas' : 'soltas'} com ${n2(hd + z0)} mm ${p.comCaixa ? 'do chão' : 'da base'} ao topo${avisoAlt}` +
        (p.comCaixa ? ` · tampa ${p.tampa}` : ' (só divisórias)');
      cx.externo = [Wo, Do, Htot];
      return cx;
    }
  };

  // ---------- 4. gaveteiro ----------
  TIPOS.gaveteiro = {
    passos: ["Encaixe {lateral_esq} e {lateral_dir} em {base} e {topo}.", "Passe as abas das prateleiras pelos furos das laterais (de dentro para fora).", "Encaixe {costas} por trás; cole os dentes da carcaça se quiser.", "Monte cada gaveta como uma caixa aberta: laterais na frente (com puxador) e no fundo traseiro, depois o fundo.", "Coloque as gavetas: a de rótulo 1 vai em cima."],
    nome: 'Gaveteiro', descricao: 'Móvel com N gavetas iguais, prateleiras encaixadas nas laterais e puxador recortado.',
    params: [
      { k: 'largura', rot: 'Largura externa', tipo: 'num', def: 160, min: 40, max: 1000, grupo: 'Gaveteiro (mm)', perg: 'Largura externa do gaveteiro (mm)?' },
      { k: 'profundidade', rot: 'Profundidade externa', tipo: 'num', def: 140, min: 40, max: 1000, grupo: 'Gaveteiro (mm)', perg: 'Profundidade externa (mm)?' },
      { k: 'altura', rot: 'Altura externa', tipo: 'num', def: 150, min: 30, max: 1000, grupo: 'Gaveteiro (mm)', perg: 'Altura externa (mm)?' },
      { k: 'gavetas', rot: 'Número de gavetas', tipo: 'num', def: 3, min: 1, max: 12, passo: 1, grupo: 'Gaveteiro (mm)', perg: 'Quantas gavetas (uma em cima da outra)?' },
      { k: 'folgaGaveta', rot: 'Folga da gaveta (cada lado)', tipo: 'num', def: 1, min: 0.2, max: 5, passo: 0.1, sup: 'suposição', grupo: 'Gaveteiro (mm)' },
      { k: 'puxadorL', rot: 'Puxador: largura do furo', tipo: 'num', def: 30, min: 0, max: 200, grupo: 'Gaveteiro (mm)' },
      { k: 'puxadorA', rot: 'Puxador: altura do furo', tipo: 'num', def: 12, min: 0, max: 60, grupo: 'Gaveteiro (mm)' },
      { k: 'rotulos', rot: 'Rótulos das gavetas (separe com vírgula)', tipo: 'texto', def: '', grupo: 'Gravação', perg: 'Quer gravar um rótulo em cada gaveta? Separe com vírgula (ex.: 1 kΩ, 10 kΩ, 100 kΩ) ou diga "nenhum".' },
      { k: 'logo', rot: 'Logo MetaBee no topo', tipo: 'bool', def: true, grupo: 'Gravação', perg: 'Gravar o logo MetaBee no topo do gaveteiro?' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 50, passo: 1, grupo: 'Gaveteiro (mm)' }
    ].concat(COMUNS),
    gerar(p) {
      const t = p.mdf, W = p.largura, Dc = p.profundidade, Hc = p.altura, n = Math.max(1, Math.round(p.gavetas)), fl = p.folgaGaveta;
      const hc = (Hc - 2 * t - (n - 1) * t) / n;
      if (hc < 15) throw new Error('Gavetas baixas demais: aumente a altura ou diminua o número de gavetas.');
      // prateleiras: abas que atravessam as laterais
      const zs = []; for (let k = 1; k < n; k++) zs.push(t + k * hc + (k - 1) * t);
      const tw = Math.max(8, p.dedo * 1.2), ya = [(Dc - t) * 0.25, (Dc - t) * 0.75];
      // carcaça = caixa aberta "deitada": fundo da caixa = costas; frente/trás da caixa = base/topo; altura da caixa = profundidade
      const sub = []; zs.forEach(z => ya.forEach(y => sub.push([z, y - tw / 2, z + t, y + tw / 2]))); // lateral local: u = Z, v = Y
      const linhasRot = String(p.rotulos || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean);
      const cx = caixaAberta(W, Hc, Dc, t, p.dedo, { topo: 'liso', extras: { lado_esq: { subs: sub }, lado_dir: { subs: sub } } });
      const mapa = { x: ['x', 1, 0], y: ['z', 1, 0], z: ['y', -1, Dc] };
      const nomes = { fundo: 'costas', frente: 'base', traseira: 'topo', lado_esq: 'lateral_esq', lado_dir: 'lateral_dir' };
      cx.pecas.forEach(q => { q.place = remapear(q.place, mapa); q.nome = nomes[q.nome]; });
      // logo no topo (face de fora): topo local u = X, v = Dc - Y (frente do móvel em v = Dc)
      const topo = cx.pecas.find(q => q.nome === 'topo'); topo.grav = p.logo ? blocoGravacao([t + 4, 4, W - t - 4, Dc - t - 4], true, [], 12, true) : [];
      cx.casca = cx.casca.map(b => { const c = (ax, v) => v; return [b[0], Dc - b[5], b[1], b[3], Dc - b[2], b[4]]; });
      zs.forEach((z, k) => {
        const adds = [[t, 0, W - t, Dc - t]]; ya.forEach(y => { adds.push([0, y - tw / 2, t, y + tw / 2]); adds.push([W - t, y - tw / 2, W, y + tw / 2]); });
        cx.pecas.push({ nome: 'prateleira' + (k + 1), adds, subs: [], furos: [], grav: [], linhas: [], place: pl('z', z, t, ['x', 1, 0], ['y', 1, 0]) });
      });
      // gavetas: caixas abertas com puxador na frente
      const Wd = W - 2 * t - 2 * fl, Hd = hc - fl * 1.5, Dd = Dc - t - 2 * fl;
      for (let k = 0; k < n; k++) {
        const zBase = k === 0 ? t : zs[k - 1] + t, rot = linhasRot[n - 1 - k] || '';
        const furos = p.puxadorL > 0 && p.puxadorA > 0 ? [{ tipo: 'fresta', cx: Wd / 2, cy: Math.max(p.puxadorA / 2 + 4, Hd * 0.3), L: Math.min(p.puxadorL, Wd - 2 * t - 6), w: Math.min(p.puxadorA, Hd * 0.4) }] : [];
        const gy0 = furos.length ? furos[0].cy + furos[0].w / 2 + 2 : 3;
        const grav = rot ? blocoGravacao([t + 3, gy0, Wd - t - 3, Hd - t - 2], false, [rot], 10) : [];
        const g = caixaAberta(Wd, Dd, Hd, t, p.dedo, { topo: 'liso', extras: { frente: { furos, grav } } });
        g.pecas.forEach(q => { q.nome = `gaveta${k + 1}_` + q.nome; q.place = mover(q.place, t + fl, 0, zBase); cx.pecas.push(q); });
      }
      cx.resumo = `externo ${n2(W)} × ${n2(Dc)} × ${n2(Hc)} mm · ${n} gaveta(s) de ${n2(Wd)} × ${n2(Dd)} × ${n2(Hd)} mm (externo) · vão de cada gaveta ${n2(W - 2 * t)} × ${n2(hc)} mm`;
      cx.externo = [W, Dc, Hc];
      return cx;
    }
  };

  // ---------- 5. tampa com dobradiça flexível ----------
  TIPOS.dobradica = {
    passos: ["Encaixe {lado_esq} e {lado_dir} em {frente} e em {fundo}.", "Dobre devagar a região com linhas de corte de {tampa_e_costas} (aqueça levemente se o MDF resistir).", "Encaixe a parte das costas entre as laterais e no fundo; a tampa cai sobre a frente."],
    nome: 'Caixa com dobradiça', descricao: 'Tampa e fundo traseiro numa peça só, com dobradiça flexível (cortes que deixam o MDF dobrar).',
    params: MEDIDAS(120, 90, 60).slice(1).map(q => Object.assign({}, q, { rot: q.rot + ' interna', perg: q.perg.replace('?', ' interna?') })).concat([
      { k: 'raio', rot: 'Raio da dobra (externo)', tipo: 'num', def: 12, min: 6, max: 60, passo: 0.5, sup: 'suposição', grupo: 'Dobradiça', perg: 'Raio da dobra (mm)? Quanto maior, mais fácil de dobrar. 12 mm é um bom começo para MDF 3 mm.' },
      { k: 'passoDobra', rot: 'Distância entre linhas de corte', tipo: 'num', def: 1.6, min: 0.8, max: 5, passo: 0.1, sup: 'testar', grupo: 'Dobradiça' },
      { k: 'corteDobra', rot: 'Comprimento de cada corte', tipo: 'num', def: 20, min: 5, max: 100, passo: 1, grupo: 'Dobradiça' },
      { k: 'ponteDobra', rot: 'Ponte entre cortes', tipo: 'num', def: 3, min: 1, max: 20, passo: 0.5, grupo: 'Dobradiça' },
      { k: 'folgaTampa', rot: 'Folga da tampa nas laterais', tipo: 'num', def: 0.5, min: 0, max: 3, passo: 0.1, grupo: 'Dobradiça' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Dobradiça' }], GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, W = p.largura, D = p.profundidade, H = p.altura, R = p.raio, c = p.folgaTampa;
      const Wo = W + 2 * t, Do = D + 2 * t, Hz = H + 2 * t; // altura total, tampa incluída
      if (R < 2 * t) throw new Error('Raio da dobra precisa ser pelo menos 2× a espessura.');
      if (R > Math.min(D, H) / 2) throw new Error('Raio da dobra grande demais para essa caixa.');
      const Hf = Hz - t, Hb = Hz - R; // frente vai até embaixo da tampa; parte reta das costas
      const sw = segs(0, Wo, p.dedo), sd = segs(t, Do - t, p.dedo), sf = segs(0, Hf, p.dedo), sb = segs(0, Hb, p.dedo);
      const P = [];
      // fundo
      const fundo = [[t, t, Wo - t, Do - t]];
      impares(sw).forEach(s => { fundo.push([s[0], 0, s[1], t]); fundo.push([s[0], Do - t, s[1], Do]); });
      impares(sd).forEach(s => { fundo.push([0, s[0], t, s[1]]); fundo.push([Wo - t, s[0], Wo, s[1]]); });
      P.push({ nome: 'fundo', adds: fundo, place: pl('z', 0, t, ['x', 1, 0], ['y', 1, 0]) });
      // frente (altura Hf), v = Hf - z
      const fr = [[t, 0, Wo - t, Hf - t]];
      pares(sf).forEach(s => { fr.push([0, s[0], t, s[1]]); fr.push([Wo - t, s[0], Wo, s[1]]); });
      pares(sw).forEach(s => fr.push([s[0], Hf - t, s[1], Hf]));
      P.push({ nome: 'frente', adds: fr, place: pl('y', 0, t, ['x', 1, 0], ['z', -1, Hf]) });
      // laterais: u = y, v = Hz - z
      const lado = () => {
        const a = [[t, 0, Do - t, Hz - t]];
        // frente: até z = Hf usa segmentos ímpares; acima (embaixo da tampa) a lateral é cheia
        impares(sf).forEach(s => a.push([0, Hz - Hf + s[0], t, Hz - Hf + s[1]])); a.push([0, 0, t, Hz - Hf]);
        impares(sb).forEach(s => a.push([Do - t, Hz - Hb + s[0], Do, Hz - Hb + s[1]])); a.push([Do - t, 0, Do, Hz - Hb]);
        pares(sd).forEach(s => a.push([s[0], Hz - t, s[1], Hz]));
        return a;
      };
      P.push({ nome: 'lado_esq', adds: lado(), place: pl('x', 0, t, ['y', 1, 0], ['z', -1, Hz]) });
      P.push({ nome: 'lado_dir', adds: lado(), place: pl('x', Wo - t, t, ['y', 1, 0], ['z', -1, Hz]) });
      // peça flexível: tampa (v 0..Dl) + dobra (Dl..Dl+Lb) + costas (..+Hb). u = x
      const Dl = Do - R, Lb = Math.PI / 2 * (R - t / 2), v0 = Dl + Lb, x0 = t + c, x1 = Wo - t - c;
      const flex = [[x0, 0, x1, v0], [t, v0, Wo - t, v0 + Hb - t]];
      pares(sb).forEach(s => { flex.push([0, v0 + Hb - s[1], t, v0 + Hb - s[0]]); flex.push([Wo - t, v0 + Hb - s[1], Wo, v0 + Hb - s[0]]); });
      pares(sw).forEach(s => flex.push([s[0], v0 + Hb - t, s[1], v0 + Hb]));
      // lado de cima da parte das costas, perto da dobra: estreitar para a largura da tampa (folga nas laterais)
      const pux = Math.min(30, (x1 - x0) / 3);
      const linhas = [];
      const nLin = Math.max(2, Math.floor(Lb / p.passoDobra));
      for (let i = 0; i <= nLin; i++) {
        const v = Dl + Lb * i / nLin, L = p.corteDobra, g = p.ponteDobra, per = L + g, desl = i % 2 ? per / 2 : 0;
        for (let u = x0 + g - desl; u < x1 - g; u += per) {
          const a = Math.max(u, x0 + g), b = Math.min(u + L, x1 - g); if (b - a > 1) linhas.push([[a, v], [b, v]]);
        }
      }
      const linhasGrav = p.texto ? String(p.texto).split('|') : [];
      P.push({ nome: 'tampa_e_costas', adds: flex, subs: [[Wo / 2 - pux / 2, -1, Wo / 2 + pux / 2, 4]], linhas,
        grav: blocoGravacao([x0 + 3, 7, x1 - 3, Dl - 4], p.logo, linhasGrav, 12, true),
        place: null, // dobrada: conferida em duas partes (virtuais)
        arco3d: { x0, x1, yc: Do - R, zc: Hz - R, R, t },
        virtuais: [
          { vMin: 0, vMax: Dl, place: pl('z', Hz - t, t, ['x', 1, 0], ['y', 1, 0]) },
          { vMin: v0, vMax: v0 + Hb, place: pl('y', Do - t, t, ['x', 1, 0], ['z', -1, v0 + Hb]) }] });
      P.forEach(q => { q.subs = q.subs || []; q.furos = q.furos || []; q.grav = q.grav || []; q.linhas = q.linhas || []; });
      const casca = [caixa3(0, 0, 0, Wo, Do, t), caixa3(0, 0, 0, Wo, t, Hf), caixa3(0, Do - t, 0, Wo, Do, Hb), caixa3(0, 0, 0, t, Do, Hz), caixa3(Wo - t, 0, 0, Wo, Do, Hz), caixa3(t + c, 0, Hz - t, Wo - t - c, Dl, Hz)];
      const vazios = [caixa3(Wo / 2 - pux / 2, 0, Hz - t, Wo / 2 + pux / 2, 4, Hz)];
      return { pecas: P, casca, vazios, externo: [Wo, Do, Hz],
        resumo: `externo ${n2(Wo)} × ${n2(Do)} × ${n2(Hz)} mm · interno ${n2(W)} × ${n2(D)} × ${n2(H)} mm · dobra de raio ${n2(R)} mm com ${nLin + 1} linhas de corte (${n2(Lb)} mm)` };
    }
  };

  // ---------- utilitários para peças de forma livre ----------
  const rotP = (q, a) => [q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a)];
  const circuloPts = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]);
  function retArredPts(w, h, r, n) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); if (r < 0.01) return [[0, 0], [w, 0], [w, h], [0, h]];
    const pts = [], cs = [[w - r, r, -Math.PI / 2], [w - r, h - r, 0], [r, h - r, Math.PI / 2], [r, r, Math.PI]];
    cs.forEach(([cx, cy, a0]) => { for (let i = 0; i <= n; i++) { const a = a0 + Math.PI / 2 * i / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
    return pts;
  }
  // polígono com entalhes abertos: arestas[i] de v[i] a v[i+1]; ent = [{i, s1, s2, prof}] (s ao longo da aresta, prof para dentro)
  function poligonoComEntalhes(v, ent) {
    const out = [], sgn = areaSinal(v) > 0 ? 1 : -1;
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const nIn = [-d[1] * sgn, d[0] * sgn]; // normal para dentro (material à esquerda quando sgn>0)
      out.push(a);
      ent.filter(e => e.i === i).sort((x, y) => x.s1 - y.s1).forEach(e => {
        const P = s => [a[0] + d[0] * s, a[1] + d[1] * s];
        const p1 = P(e.s1), p2 = P(e.s2);
        out.push(p1, [p1[0] + nIn[0] * e.prof, p1[1] + nIn[1] * e.prof], [p2[0] + nIn[0] * e.prof, p2[1] + nIn[1] * e.prof], p2);
      });
    }
    return out;
  }
  // referencial 3D livre: P(u, v, w) = o + u*eu + v*ev + w*en  (w de 0 a t)
  const fr = (o, eu, ev, en, t) => ({ o, eu, ev, en, t });
  const SEM_CONF = 'peças em ângulo: a conferência 3D automática ainda só cobre peças em esquadro';

  // ---------- 6. caixa de N lados ----------
  TIPOS.poligonal = {
    passos: ["Encaixe as abas de cada parede nos furos do {fundo}.", "Passe cola branca nas quinas entre paredes vizinhas.", "Tampa solta: cole {guia_da_tampa} centralizada por baixo de {tampa}."],
    nome: 'Caixa de N lados', descricao: 'Caixa hexagonal (ou de 3 a 12 lados): paredes com abas encaixadas no fundo; quinas coladas.',
    params: [
      { k: 'lados', rot: 'Número de lados', tipo: 'num', def: 6, min: 3, max: 12, passo: 1, grupo: 'Caixa', perg: 'Quantos lados? (6 = hexagonal)' },
      { k: 'lado', rot: 'Comprimento interno de cada lado', tipo: 'num', def: 50, min: 15, max: 400, grupo: 'Caixa', perg: 'Comprimento interno de cada lado (mm)?' },
      { k: 'altura', rot: 'Altura interna', tipo: 'num', def: 50, min: 10, max: 400, grupo: 'Caixa', perg: 'Altura interna (mm)?' },
      { k: 'tampa', rot: 'Tampa', tipo: 'opc', opcoes: ['aberta', 'solta com guia'], def: 'solta com guia', grupo: 'Caixa', perg: 'Tampa aberta ou solta (com uma guia colada por baixo para não escorregar)?' },
      { k: 'folgaTampa', rot: 'Folga da guia da tampa', tipo: 'num', def: 0.5, min: 0, max: 3, passo: 0.1, grupo: 'Caixa' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Caixa' }].concat(GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, N = Math.round(p.lados), L = p.lado, H = p.altura, ang = Math.PI / N;
      const ap = L / (2 * Math.tan(ang)), R = (ap + t) / Math.cos(ang); // apótema interno; raio do fundo (cobre as paredes)
      const nTab = L > 60 ? 2 : 1, tw = Math.min(12, L / (nTab * 2 + 1)), tabs = nTab === 1 ? [L / 2] : [L / 4, 3 * L / 4];
      const pecas = [];
      // fundo: polígono com furos retangulares girados sob cada parede
      const vert = Array.from({ length: N }, (_, i) => rotP([R, 0], ang + 2 * ang * i));
      const furos = [];
      for (let i = 0; i < N; i++) {
        const th = 2 * ang * i; // parede i: normal para fora na direção th
        tabs.forEach(s => {
          const sl = s - L / 2, c = [[ap, sl - tw / 2], [ap + t, sl - tw / 2], [ap + t, sl + tw / 2], [ap, sl + tw / 2]];
          furos.push(c.map(q => rotP(q, th)));
        });
      }
      const sh = q => [q[0] + R, q[1] + R]; // tudo positivo
      const gravF = [];
      pecas.push({ nome: 'fundo', contornos: [vert.map(sh)].concat(furos.map(f => f.map(sh))), grav: gravF,
        frame: fr([-R, -R, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
      // paredes: retângulo L × H com abas embaixo (altura t). u ao longo da parede, v para baixo
      for (let i = 0; i < N; i++) {
        const th = 2 * ang * i, nrm = [Math.cos(th), Math.sin(th)], tg = [-Math.sin(th), Math.cos(th)];
        const adds = [[0, 0, L, H]]; tabs.forEach(s => adds.push([s - tw / 2, H, s + tw / 2, H + t]));
        // origem: canto superior esquerdo da face interna; u = tangente, v = -z, w = normal para fora
        const o = [ap * nrm[0] - L / 2 * tg[0], ap * nrm[1] - L / 2 * tg[1], t + H];
        pecas.push({ nome: 'parede' + (i + 1), adds, subs: [], grav: i === 0 ? blocoGravacao([3, 3, L - 3, H - 3], p.logo, p.texto ? String(p.texto).split('|') : []) : [],
          frame: fr(o, [tg[0], tg[1], 0], [0, 0, -1], [nrm[0], nrm[1], 0], t) });
      }
      if (p.tampa.startsWith('solta')) {
        pecas.push({ nome: 'tampa', contornos: [vert.map(sh)], frame: fr([-R, -R, t + H], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
        const Rg = (ap - p.folgaTampa) / Math.cos(ang), vg = Array.from({ length: N }, (_, i) => rotP([Rg, 0], ang + 2 * ang * i));
        pecas.push({ nome: 'guia_da_tampa', contornos: [vg.map(q => [q[0] + Rg, q[1] + Rg])], frame: fr([-Rg, -Rg, t + H - t], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
      }
      const fendaExt = 2 * t * Math.tan(ang);
      return { pecas, semConferencia: SEM_CONF, externo: [2 * R, 2 * R, H + t + (p.tampa.startsWith('solta') ? t : 0)],
        resumo: `${N} lados · interno: lado ${n2(L)} mm, ${n2(2 * ap)} mm entre lados opostos, altura ${n2(H)} mm · nas quinas de fora fica uma fresta em V de ${n2(fendaExt)} mm (colar as quinas)` };
    }
  };

  // ---------- 7. expositor inclinado (celular, cartão, placa) ----------
  TIPOS.expositor = {
    passos: ["Encaixe {labio}, {assento} e {encosto} em {lateral_esq} (entalhes abertos).", "Feche com {lateral_dir}. Cole os encaixes com cola branca."],
    nome: 'Expositor inclinado', descricao: 'Suporte de balcão para celular, cartão ou plaquinha: 2 laterais, encosto inclinado, assento e lábio, tudo encaixado.',
    params: [
      { k: 'largura', rot: 'Largura total', tipo: 'num', def: 90, min: 30, max: 500, grupo: 'Expositor (mm)', perg: 'Largura total do expositor (mm)? (celular: uns 90; cartão: uns 95)' },
      { k: 'angulo', rot: 'Ângulo do encosto (graus da horizontal)', tipo: 'num', def: 65, min: 30, max: 85, grupo: 'Expositor (mm)', perg: 'Inclinação do encosto em graus a partir da mesa? (65 é confortável para celular)' },
      { k: 'encosto', rot: 'Comprimento do encosto', tipo: 'num', def: 80, min: 20, max: 400, grupo: 'Expositor (mm)', perg: 'Comprimento do encosto (mm)?' },
      { k: 'assento', rot: 'Profundidade do assento', tipo: 'num', def: 14, min: 3, max: 100, grupo: 'Expositor (mm)', perg: 'Espessura do que vai apoiado (mm)? Vira a profundidade do assento. (celular com capa: uns 14)' },
      { k: 'alturaAssento', rot: 'Altura do assento', tipo: 'num', def: 20, min: 6, max: 200, grupo: 'Expositor (mm)' },
      { k: 'labio', rot: 'Altura do lábio acima do assento', tipo: 'num', def: 8, min: 2, max: 60, grupo: 'Expositor (mm)' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Expositor (mm)' }].concat(GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, W = p.largura, th = p.angulo * Math.PI / 180, hs = p.alturaAssento, hl = p.labio, Ds = p.assento, Hb = p.encosto;
      const yb = t + Ds, d = [Math.cos(th), Math.sin(th)], nIn = [Math.sin(th), -Math.cos(th)];
      const top = [yb + Hb * d[0], hs + Hb * d[1]], topIn = [top[0] + nIn[0] * t, top[1] + nIn[1] * t];
      const ybk = Math.max(topIn[0], yb + 10) + 3;
      // perfil (y, z) no sentido anti-horário: chão, fundo, topo, encosto, assento, lábio
      const per = [[0, 0], [ybk, 0], [ybk, topIn[1] - (ybk - topIn[0]) * Math.tan(Math.PI / 2 - th) > 0 ? topIn[1] : topIn[1]], topIn, top, [yb, hs], [t, hs], [t, hs + hl], [0, hs + hl]];
      const tabsDe = Lp => { const w = Math.min(15, Lp / 3); return [[Lp / 4 - w / 2, Lp / 4 + w / 2], [3 * Lp / 4 - w / 2, 3 * Lp / 4 + w / 2]]; };
      const Lfr = hs + hl, Las = Ds, Len = Hb;
      // entalhes nas laterais: lábio (aresta 8: (0,hs+hl)->(0,0)), assento (aresta 5: (yb,hs)->(t,hs)), encosto (aresta 4: top->(yb,hs))
      const ent = [];
      tabsDe(Lfr).forEach(([a, b]) => ent.push({ i: 8, s1: a, s2: b, prof: t }));               // s a partir do topo do lábio
      tabsDe(Las).forEach(([a, b]) => ent.push({ i: 5, s1: Las - b + (yb - t - Las), s2: Las - a + (yb - t - Las), prof: t }));
      tabsDe(Len).forEach(([a, b]) => ent.push({ i: 4, s1: a, s2: b, prof: t }));               // s a partir do topo do encosto
      const perfil = poligonoComEntalhes(per, ent);
      const pecas = [];
      const lado = (nome, x) => ({ nome, contornos: [perfil.map(q => [q[0], -q[1]])], frame: fr([x, 0, 0], [0, 1, 0], [0, 0, -1], [1, 0, 0], t) });
      pecas.push(lado('lateral_esq', 0), lado('lateral_dir', W - t));
      const travessa = (nome, Lp, frame, grav, inv) => {
        const adds = [[t, 0, W - t, Lp]]; tabsDe(Lp).forEach(([a, b]) => { const A = inv ? Lp - b : a, B = inv ? Lp - a : b; adds.push([0, A, t, B]); adds.push([W - t, A, W, B]); });
        return { nome, adds, subs: [], grav: grav || [], frame };
      };
      // lábio: plano y ∈ [0,t], v de cima (z = hs+hl) para baixo
      pecas.push(travessa('labio', Lfr, fr([0, 0, hs + hl], [1, 0, 0], [0, 0, -1], [0, 1, 0], t), []));
      // assento: plano z ∈ [hs-t, hs], v ao longo de y a partir de y = t
      pecas.push(travessa('assento', Las, fr([0, t, hs - t], [1, 0, 0], [0, 1, 0], [0, 0, 1], t), [], false));
      // encosto: v do topo descendo pela rampa; w para dentro (trás/baixo)
      pecas.push(travessa('encosto', Len, fr([0, top[0], top[1]], [1, 0, 0], [0, -d[0], -d[1]], [0, nIn[0], nIn[1]], t),
        blocoGravacao([t + 3, 4, W - t - 3, Len * 0.6], p.logo, p.texto ? String(p.texto).split('|') : [])));
      return { pecas, semConferencia: SEM_CONF, externo: [W, ybk, Math.max(hs + hl, top[1])],
        resumo: `largura ${n2(W)} mm · profundidade ${n2(ybk)} mm · altura ${n2(top[1])} mm · encosto a ${n2(p.angulo)}° · assento de ${n2(Ds)} mm a ${n2(hs)} mm da mesa` };
    }
  };

  // ---------- 8. engrenagens e polias ----------
  function engrenagem(m, z, alfa, folga, furo) {
    const r = m * z / 2, rb = r * Math.cos(alfa), ra = r + m, rf = Math.max(r - 1.25 * m, furo / 2 + m);
    const inv = a => Math.tan(a) - a, invR = rr => inv(Math.acos(Math.min(1, rb / rr)));
    const meio = (Math.PI / (2 * z)) - folga / (2 * r) + inv(alfa); // meia espessura angular no círculo de base (em ângulo polar)
    const pts = [], nF = 8, rIni = Math.max(rb, rf);
    for (let k = 0; k < z; k++) {
      const c = 2 * Math.PI * k / z;
      const flanco = []; for (let i = 0; i <= nF; i++) { const rr = rIni + (ra - rIni) * i / nF; flanco.push([rr, meio - invR(rr)]); }
      // raiz -> flanco esquerdo -> topo -> flanco direito
      pts.push([rf * Math.cos(c - meio - Math.PI / z * 0.5), rf * Math.sin(c - meio - Math.PI / z * 0.5)]);
      if (rf < rb) pts.push([rf * Math.cos(c - meio), rf * Math.sin(c - meio)]);
      flanco.forEach(([rr, a]) => pts.push([rr * Math.cos(c - a), rr * Math.sin(c - a)]));
      flanco.slice().reverse().forEach(([rr, a]) => pts.push([rr * Math.cos(c + a), rr * Math.sin(c + a)]));
      if (rf < rb) pts.push([rf * Math.cos(c + meio), rf * Math.sin(c + meio)]);
    }
    return { pts, r, ra, rf };
  }
  TIPOS.engrenagens = {
    passos: ["Passe um eixo do diâmetro do furo em cada peça.", "Engrenagens: monte os eixos na distância indicada no resumo e confira a folga girando à mão.", "Polia: cole as camadas do miolo entre as duas abas, com os furos alinhados."],
    nome: 'Engrenagens e polias', descricao: 'Par de engrenagens de dentes evolventes (ou uma só) e polias com abas.',
    params: [
      { k: 'peca', rot: 'O que gerar', tipo: 'opc', opcoes: ['par de engrenagens', 'uma engrenagem', 'polia'], def: 'par de engrenagens', grupo: 'Engrenagem', perg: 'O que vamos gerar?' },
      { k: 'modulo', rot: 'Módulo (tamanho do dente)', tipo: 'num', def: 2, min: 0.8, max: 10, passo: 0.1, grupo: 'Engrenagem', perg: 'Módulo (tamanho do dente, mm)? 2 é bom para MDF 3 mm.' },
      { k: 'dentes1', rot: 'Dentes da engrenagem 1', tipo: 'num', def: 20, min: 8, max: 200, passo: 1, grupo: 'Engrenagem', perg: 'Quantos dentes na engrenagem 1?' },
      { k: 'dentes2', rot: 'Dentes da engrenagem 2', tipo: 'num', def: 40, min: 8, max: 200, passo: 1, grupo: 'Engrenagem', perg: 'E na engrenagem 2?' },
      { k: 'pressao', rot: 'Ângulo de pressão (graus)', tipo: 'num', def: 20, min: 14.5, max: 25, passo: 0.5, grupo: 'Engrenagem' },
      { k: 'folgaDente', rot: 'Folga entre dentes', tipo: 'num', def: 0.2, min: 0, max: 1, passo: 0.05, sup: 'suposição', grupo: 'Engrenagem' },
      { k: 'furo', rot: 'Diâmetro do furo do eixo', tipo: 'num', def: 5, min: 0, max: 100, passo: 0.1, grupo: 'Engrenagem', perg: 'Diâmetro do furo do eixo (mm)? 0 = sem furo.' },
      { k: 'diametroPolia', rot: 'Polia: diâmetro do miolo', tipo: 'num', def: 40, min: 5, max: 380, grupo: 'Polia' },
      { k: 'abaPolia', rot: 'Polia: altura da aba', tipo: 'num', def: 4, min: 0, max: 50, grupo: 'Polia' },
      { k: 'camadasPolia', rot: 'Polia: camadas do miolo', tipo: 'num', def: 2, min: 1, max: 20, passo: 1, grupo: 'Polia' },
      { k: 'gravarDados', rot: 'Gravar módulo e dentes', tipo: 'bool', def: true, grupo: 'Gravação' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Engrenagem' }].concat(COMUNS),
    gerar(p) {
      const t = p.mdf, m = p.modulo, alfa = p.pressao * Math.PI / 180, pecas = [];
      const furo = p.furo > 0 ? [{ tipo: 'circulo', cx: 0, cy: 0, r: p.furo / 2 }] : [];
      const desloca = (pc, dx, dy) => { pc.contornos = pc.contornos.map(l => l.map(q => [q[0] + dx, q[1] + dy])); pc.furos.forEach(f => { f.cx += dx; f.cy += dy; }); pc.grav = pc.grav.map(g => ({ d: transformar(g.d, 1, 1, dx, dy) })); return pc; };
      if (p.peca === 'polia') {
        const r = p.diametroPolia / 2, ra = r + p.abaPolia;
        const disco = (nome, rr, z) => { const pc = { nome, contornos: [circuloPts(0, 0, rr, 96)], furos: furo.map(f => Object.assign({}, f)), grav: [], frame: fr([-rr, -rr, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) }; return desloca(pc, rr, rr); };
        pecas.push(disco('aba_1', ra, 0));
        for (let i = 0; i < p.camadasPolia; i++) pecas.push(disco('miolo_' + (i + 1), r, t * (i + 1)));
        pecas.push(disco('aba_2', ra, t * (p.camadasPolia + 1)));
        return { pecas, semConferencia: 'polia: discos empilhados (cole as camadas)', externo: [2 * ra, 2 * ra, t * (p.camadasPolia + 2)],
          resumo: `polia: miolo ${n2(2 * r)} mm em ${p.camadasPolia} camada(s) (canal de ${n2(t * p.camadasPolia)} mm), abas de ${n2(2 * ra)} mm` };
      }
      const zs = p.peca === 'uma engrenagem' ? [Math.round(p.dentes1)] : [Math.round(p.dentes1), Math.round(p.dentes2)];
      let x = 0; const dist = m * (zs[0] + (zs[1] || 0)) / 2;
      zs.forEach((z, i) => {
        const g = engrenagem(m, z, alfa, p.folgaDente, p.furo);
        const cxp = i === 0 ? 0 : dist, rot = i === 1 && z % 2 === 0 ? Math.PI / z : 0; // gira a 2ª para os dentes casarem
        const grav = p.gravarDados && g.rf - p.furo / 2 > 8 ? [{ d: textoCentro(`m${n2(m)} z${z}`, 0, (p.furo / 2 + g.rf) / 2 + 1.5, Math.min(3.5, (g.rf - p.furo / 2) / 3)) }] : [];
        const pc = { nome: 'engrenagem_z' + z, contornos: [g.pts.map(q => rotP(q, rot))], furos: furo.map(f => Object.assign({}, f)), grav,
          frame: fr([cxp - g.ra, -g.ra, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) };
        pecas.push(desloca(pc, g.ra, g.ra));
      });
      return { pecas, semConferencia: 'engrenagens: confira o engrenamento na vista 3D', externo: [dist + m * ((zs[1] || zs[0]) / 2 + 1) + m * (zs[0] / 2 + 1), m * (Math.max(...zs) + 2), t],
        resumo: `módulo ${n2(m)} · ` + zs.map(z => `z${z}: ⌀ primitivo ${n2(m * z)} mm, externo ${n2(m * z + 2 * m)} mm`).join(' · ') + (zs.length > 1 ? ` · distância entre eixos ${n2(dist)} mm · relação ${n2(zs[1] / zs[0])}:1` : '') };
    }
  };

  // ---------- 9. etiquetas e chaveiros em série ----------
  TIPOS.etiquetas = {
    passos: ["Retire as peças da chapa; nas grades com cortes compartilhados, cada etiqueta já sai solta.", "Lixe de leve as bordas queimadas, se quiser."],
    nome: 'Etiquetas e chaveiros', descricao: 'Peças planas em série com texto ou número sequencial; cortes compartilhados nas etiquetas retangulares.',
    params: [
      { k: 'forma', rot: 'Forma', tipo: 'opc', opcoes: ['retângulo', 'retângulo arredondado', 'chaveiro', 'círculo'], def: 'chaveiro', grupo: 'Etiqueta (mm)', perg: 'Qual a forma?' },
      { k: 'largura', rot: 'Largura', tipo: 'num', def: 50, min: 8, max: 500, grupo: 'Etiqueta (mm)', perg: 'Largura (mm)? (no círculo, é o diâmetro)' },
      { k: 'altura', rot: 'Altura', tipo: 'num', def: 20, min: 5, max: 380, grupo: 'Etiqueta (mm)', perg: 'Altura (mm)?' },
      { k: 'raio', rot: 'Raio dos cantos', tipo: 'num', def: 4, min: 0, max: 100, grupo: 'Etiqueta (mm)' },
      { k: 'furoChaveiro', rot: 'Furo da argola (diâmetro)', tipo: 'num', def: 5, min: 0, max: 30, passo: 0.5, grupo: 'Etiqueta (mm)' },
      { k: 'textos', rot: 'Textos (um por linha ou separados por vírgula)', tipo: 'texto', def: '', grupo: 'Conteúdo', perg: 'Digite os textos, separados por vírgula (ex.: Ana, Bruno, Carla), ou "nenhum" para usar número sequencial.' },
      { k: 'prefixo', rot: 'Sequência: prefixo', tipo: 'texto', def: 'Nº ', grupo: 'Conteúdo' },
      { k: 'inicio', rot: 'Sequência: primeiro número', tipo: 'num', def: 1, min: 0, max: 1e9, passo: 1, grupo: 'Conteúdo' },
      { k: 'quantidade', rot: 'Sequência: quantidade', tipo: 'num', def: 10, min: 1, max: 2000, passo: 1, grupo: 'Conteúdo', perg: 'Quantas peças (se for sequência)?' },
      { k: 'digitos', rot: 'Sequência: dígitos (zeros à esquerda)', tipo: 'num', def: 3, min: 1, max: 10, passo: 1, grupo: 'Conteúdo' },
      { k: 'alturaTexto', rot: 'Altura do texto', tipo: 'num', def: 7, min: 1.5, max: 100, passo: 0.5, grupo: 'Conteúdo' },
      { k: 'logo', rot: 'Logo MetaBee junto', tipo: 'bool', def: false, grupo: 'Conteúdo' },
      { k: 'compartilhar', rot: 'Cortes compartilhados (só retângulo)', tipo: 'bool', def: true, grupo: 'Etiqueta (mm)' }].concat(COMUNS),
    loteInterno: true, // a lista já é o lote
    gerar(p) {
      const t = p.mdf, W = p.forma === 'círculo' ? p.largura : p.largura, H = p.forma === 'círculo' ? p.largura : p.altura;
      const lista = String(p.textos || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      const textos = lista.length ? lista : Array.from({ length: Math.round(p.quantidade) }, (_, i) => (p.prefixo || '') + String(Math.round(p.inicio) + i).padStart(Math.round(p.digitos), '0'));
      const furoX = p.forma === 'chaveiro' && p.furoChaveiro > 0 ? p.furoChaveiro / 2 + 3 : 0; // espaço do furo à esquerda
      const gravDe = (txt) => blocoGravacao([furoX * 2 + 2, 2, W - 2, H - 2], p.logo, [txt], p.alturaTexto);
      const pecas = [];
      if (p.forma === 'retângulo' && p.compartilhar) {
        // grade única com cortes compartilhados: cabe quantas colunas/linhas na chapa
        const cols = Math.max(1, Math.floor((p.chapaL - 2 * p.margem) / W)), lins = Math.max(1, Math.floor((p.chapaA - 2 * p.margem) / H)), porGrade = cols * lins;
        for (let g = 0; g * porGrade < textos.length; g++) {
          const parte = textos.slice(g * porGrade, (g + 1) * porGrade), nc = Math.min(cols, parte.length), nl = Math.ceil(parte.length / nc);
          const linhas = [], grav = [];
          for (let i = 1; i < nc; i++) linhas.push([[i * W, 0], [i * W, nl * H]]);
          for (let j = 1; j < nl; j++) linhas.push([[0, j * H], [nc * W, j * H]]);
          const cont = [[0, 0], [nc * W, 0], [nc * W, nl * H], [0, nl * H]]; // células que sobram na última linha saem em branco (reserva)
          parte.forEach((txt, k) => { const cx = (k % nc) * W, cy = Math.floor(k / nc) * H; gravDe(txt).forEach(gg => grav.push({ d: transformar(gg.d, 1, 1, cx, cy) })); });
          pecas.push({ nome: 'grade_' + (g + 1), contornos: [cont], linhas, grav, frame: fr([0, g * (nl * H + 10), 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
        }
        return { pecas, semConferencia: 'peças planas', externo: [W, H, t], unidades: textos.length,
          resumo: `${textos.length} etiqueta(s) de ${n2(W)} × ${n2(H)} mm com cortes compartilhados (economiza tempo de laser)` };
      }
      const forma = p.forma === 'círculo' ? circuloPts(W / 2, W / 2, W / 2, 96) : retArredPts(W, H, p.forma === 'retângulo' ? 0 : p.raio, 8);
      textos.forEach((txt, i) => {
        const furos = furoX ? [{ tipo: 'circulo', cx: furoX, cy: H / 2, r: p.furoChaveiro / 2 }] : [];
        pecas.push({ nome: 'peca_' + (i + 1), contornos: [forma], furos, grav: p.forma === 'círculo' ? blocoGravacao([W * 0.15, W * 0.3, W * 0.85, W * 0.7], p.logo, [txt], p.alturaTexto) : gravDe(txt),
          frame: fr([(i % 10) * (W + 5), Math.floor(i / 10) * (H + 5), 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
      });
      return { pecas, semConferencia: 'peças planas', externo: [W, H, t], unidades: textos.length, resumo: `${textos.length} peça(s) ${p.forma} de ${n2(W)} × ${n2(H)} mm` };
    }
  };


  // ---------- furos genéricos: fresta, círculo e polígono qualquer (tipo 'poli', pts) ----------
  function furoBB(f) {
    if (f.tipo === 'circulo') return [f.cx - f.r, f.cy - f.r, f.cx + f.r, f.cy + f.r];
    if (f.tipo === 'poli') { const xs = f.pts.map(q => q[0]), ys = f.pts.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
    return [f.cx - f.L / 2, f.cy - f.w / 2, f.cx + f.L / 2, f.cy + f.w / 2];
  }
  function dentroPoli(pts, x, y) {
    let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) d = !d; }
    return d;
  }
  const furoOrientado = l => areaSinal(l) > 0 ? l.slice().reverse() : l.slice(); // furos: área negativa (como em finalizar)

  // ---------- frisos gravados: faixas verticais que desviam de furos, rasgos e entalhes ----------
  // area = [u0, v0, u1, v1]; excl = [{r:[x0,y0,x1,y1]} | {c:[cx,cy,raio]}]; devolve gravações (retângulos)
  function frisos(area, larg, passo, margem, excl) {
    const [u0, v0, u1, v1] = area, out = [], W = u1 - u0 - 2 * margem; if (W < larg || passo <= larg) return out;
    const n = Math.floor((W - larg) / passo) + 1, ini = u0 + margem + (W - ((n - 1) * passo + larg)) / 2;
    for (let i = 0; i < n; i++) {
      const a = ini + i * passo, b = a + larg; let livres = [[v0 + margem, v1 - margem]];
      excl.forEach(e => {
        let y0, y1;
        if (e.r) { if (b <= e.r[0] - margem || a >= e.r[2] + margem) return; y0 = e.r[1] - margem; y1 = e.r[3] + margem; }
        else { const [cx, cy, r] = e.c, R = r + margem, dx = cx < a ? a - cx : cx > b ? cx - b : 0; if (dx >= R) return; const h = Math.sqrt(R * R - dx * dx); y0 = cy - h; y1 = cy + h; }
        livres = [].concat(...livres.map(([p, q]) => q <= y0 || p >= y1 ? [[p, q]] : [[p, Math.min(q, y0)], [Math.max(p, y1), q]].filter(x => x[1] - x[0] > 0)));
      });
      livres.filter(([p, q]) => q - p >= 3).forEach(([p, q]) => out.push({ d: ret(a, p, larg, q - p) }));
    }
    return out;
  }
  // caixa 3D de um retângulo local de uma peça posicionada por place (para vazios)
  function caixaDe(place, r) {
    const inv = ([ax, s, o], val) => (val - o) / s, b = { x: [], y: [], z: [] };
    b[place.n] = [place.a, place.a + place.t];
    b[place.u[0]] = [inv(place.u, r[0]), inv(place.u, r[2])]; b[place.v[0]] = [inv(place.v, r[1]), inv(place.v, r[3])];
    const mn = ax => Math.min(...b[ax]), mx = ax => Math.max(...b[ax]);
    return [mn('x'), mn('y'), mn('z'), mx('x'), mx('y'), mx('z')];
  }

  // ---------- casa de gato com cantos arredondados (corte flexível nas quinas) ----------
  // Cada andar: 4 paredes em "cata-vento" (cada uma = uma face reta + a curva da quina seguinte), unidas por chave em T;
  // piso/tampo com linguetas que atravessam as faces retas. Local das paredes: u = altura (0 = topo), v = comprimento desenrolado.
  function gatoRedondo(p) {
    const t = p.mdf, W = p.largura, D = p.profundidade, Hm = p.alturaAndar, N = Math.max(1, Math.round(p.andares));
    const Rc = p.raioCanto, rb = p.alturaPiso, tl = p.lingueta, pj = p.saliencia, hk = p.trava, fg = p.folga;
    if (Rc < 2 * t + 5) throw new Error(`Raio do canto pequeno demais para MDF de ${n2(t)} mm (mínimo ${n2(2 * t + 5)} mm).`);
    const Lb = Math.PI / 2 * (Rc - t / 2);              // comprimento desenrolado da curva (linha neutra)
    const kw = 10, kh = 6, kb = 6, nk = [Hm * 0.25, Hm * 0.75]; // chave em T: pescoço kw × kh, cabeça (kw + 2kb) × kh
    const faces = [ // nome, comprimento reto, place da parte reta (função de z0), janela/abertura
      { nome: 'frente', L: W - 2 * Rc, pl: z0 => pl('y', 0, t, ['z', -1, z0 + Hm], ['x', 1, -Rc]), c: [W - Rc, Rc], a0: -90 },
      { nome: 'lado_dir', L: D - 2 * Rc, pl: z0 => pl('x', W - t, t, ['z', -1, z0 + Hm], ['y', 1, -Rc]), c: [W - Rc, D - Rc], a0: 0 },
      { nome: 'tras', L: W - 2 * Rc, pl: z0 => pl('y', D - t, t, ['z', -1, z0 + Hm], ['x', -1, W - Rc]), c: [Rc, D - Rc], a0: 90 },
      { nome: 'lado_esq', L: D - 2 * Rc, pl: z0 => pl('x', 0, t, ['z', -1, z0 + Hm], ['y', -1, D - Rc]), c: [Rc, Rc], a0: 180 }];
    if (faces.some(f => f.L < tl * 2 + 40)) throw new Error('Raio do canto grande demais para essa largura/profundidade.');
    const P = [], posAbas = L => [L * 0.33, L * 0.67], posTrava = L => [L * 0.2, L * 0.8], iw = 40;
    const temFriso = face => ({ 'frente': ['frente'], 'frente e trás': ['frente', 'tras'], 'frente e lados': ['frente', 'lado'], 'todas as faces': ['frente', 'tras', 'lado'] }[p.frisos] || []).includes(face.startsWith('lado') ? 'lado' : face);
    const linhasTxt = p.texto ? String(p.texto).split('|') : [];
    for (let k = 0; k < N; k++) {
      const z0 = k * Hm, topo = k === N - 1, base = k === 0, tampo = topo && p.tampo, pre = `andar${k + 1}_`;
      const temFuro = p.furoDiam > 0 && (p.furoAndares === 'todos os andares' || (p.furoAndares === 'andar de cima' ? topo : base));
      const temJan = p.janela !== 'nenhuma' && (p.janelaAndares === 'todos os andares' || (p.janelaAndares === 'andar de cima' ? topo : base));
      const uPiso = [Hm - rb - t, Hm - rb], uTampo = [rb, rb + t];
      faces.forEach((f, i) => {
        const L = f.L, Lp = L + Lb, adds = [[0, 0, Hm, Lp]], subs = [], furos = [], excl = [], linhas = [];
        // chave em T na ponta (entra na próxima parede) e entalhe no começo (recebe a anterior)
        nk.forEach(u => {
          adds.push([u - kw / 2, Lp, u + kw / 2, Lp + kh], [u - kw / 2 - kb, Lp + kh, u + kw / 2 + kb, Lp + 2 * kh]);
          subs.push([u - kw / 2 - fg, -1, u + kw / 2 + fg, kh + fg], [u - kw / 2 - kb - fg, kh - fg, u + kw / 2 + kb + fg, 2 * kh + fg]);
          excl.push({ r: [u - kw / 2 - kb, 0, u + kw / 2 + kb, 2 * kh] });
        });
        posAbas(L).forEach(v => { const s = [uPiso[0] - fg, v - tl / 2 - fg, uPiso[1] + fg, v + tl / 2 + fg]; subs.push(s); excl.push({ r: s }); });
        if (tampo) posAbas(L).forEach(v => { const s = [uTampo[0] - fg, v - tl / 2 - fg, uTampo[1] + fg, v + tl / 2 + fg]; subs.push(s); excl.push({ r: s }); });
        if (!base) posTrava(L).forEach(v => adds.push([Hm, v - iw / 2, Hm + hk, v + iw / 2]));
        if (!topo) posTrava(L).forEach(v => { const s = [-1, v - iw / 2 - fg, hk + fg, v + iw / 2 + fg]; subs.push(s); excl.push({ r: [0, s[1], s[2], s[3]] }); });
        if (f.nome === 'frente' && temFuro) {
          const R = p.furoDiam / 2, cv = W * p.furoPos / 100 - Rc, cu = Hm - rb - t - p.furoAltura;
          const uMin = (tampo ? rb + t : (topo ? 0 : hk)) + 10, uMax = Hm - rb - t - 10;
          if (cv - R < 10 || cv + R > L - 10 || cu - R < uMin || cu + R > uMax) throw new Error(`A abertura redonda (⌀ ${n2(p.furoDiam)} mm) não cabe na parte reta da frente do andar ${k + 1}: diminua o diâmetro ou o raio dos cantos.`);
          furos.push({ tipo: 'circulo', cx: cu, cy: cv, r: R }); excl.push({ c: [cu, cv, R] });
          if (p.furoBrinquedo && cu - R - 20 > uMin) { furos.push({ tipo: 'circulo', cx: cu - R - 20, cy: cv, r: 2 }); excl.push({ c: [cu - R - 20, cv, 2] }); }
        }
        const lado = f.nome === 'lado_dir' ? 'lado direito' : f.nome === 'lado_esq' ? 'lado esquerdo' : '';
        if (lado && temJan && (p.janela === lado || p.janela === 'os dois lados')) {
          const jw = p.janelaL, ja = p.janelaA, v0 = L / 2 - jw / 2, uB = Hm - rb - t - p.janelaBase, u0 = uB - ja;
          if (v0 < 10 || u0 < (tampo ? rb + t : hk) + 10) throw new Error(`A janela lateral não cabe na parte reta do andar ${k + 1}.`);
          furos.push({ tipo: 'poli', pts: retArredPts(ja, jw, p.janelaRaio, 10).map(q => [q[0] + u0, q[1] + v0]) }); excl.push({ r: [u0, v0, uB, v0 + jw] });
        }
        // corte flexível na curva: linhas ao longo da altura, com pontes, alternadas
        const nLin = Math.max(2, Math.round(Lb / p.passoDobra));
        for (let j = 0; j <= nLin; j++) {
          const v = L + Lb * j / nLin, per = p.corteDobra + p.ponteDobra, desl = j % 2 ? per / 2 : 0;
          for (let u = p.ponteDobra - desl; u < Hm - p.ponteDobra; u += per) { const a = Math.max(u, p.ponteDobra), b = Math.min(u + p.corteDobra, Hm - p.ponteDobra); if (b - a > 1) linhas.push([[a, v], [b, v]]); }
        }
        let grav = [];
        if (f.nome === 'tras' && base && (p.logo || linhasTxt.length)) { // bloco em coordenadas (v, u) girado para ler em pé
          const rg = [L * 0.25, Hm * 0.35, L * 0.75, Hm * 0.6]; blocoGravacao(rg, p.logo, linhasTxt, 14).forEach(g => grav.push({ d: mapearD(g.d, (x, y) => [y, x]) })); excl.push({ r: [rg[1], rg[0], rg[3], rg[2]] });
        }
        if (temFriso(f.nome)) { // frisos verticais = faixas ao longo de u; calculados em (v, u) e trocados
          const ex2 = excl.map(e => e.r ? { r: [e.r[1], e.r[0], e.r[3], e.r[2]] } : { c: [e.c[1], e.c[0], e.c[2]] });
          frisos([0, 0, L, Hm], p.frisoLarg, p.frisoPasso, p.frisoMargem, ex2).forEach(g => grav.push({ d: mapearD(g.d, (x, y) => [y, x]) }));
        }
        const prox = faces[(i + 1) % 4], plp = prox.pl(z0), plc = Object.assign({}, plp, { v: [plp.v[0], plp.v[1], plp.v[2] + Lp] });
        const a0 = f.a0 * Math.PI / 180;
        P.push({ nome: pre + f.nome, adds, subs, furos, grav, linhas, place: null,
          virtuais: [{ vMin: -1e9, vMax: L, place: f.pl(z0) }, { vMin: Lp, vMax: 1e9, place: plc }],
          cil: { c: f.c, R: Rc, t, a0, a1: a0 + Math.PI / 2, z0, z1: z0 + Hm } });
      });
      // piso e tampo: retângulo arredondado com linguetas que atravessam as faces retas
      const chapaH = (nome, z) => {
        const w = W - 2 * t, h = D - 2 * t, r = Rc - t, n = 10, v = retArredPts(w, h, r, n), ent = [];
        const e = (i, L, off) => posAbas(L).forEach(s => ent.push({ i, s1: off + s - tl / 2, s2: off + s + tl / 2, prof: -(t + pj) }));
        // arestas retas de retArredPts: direita (n), baixo (2n+1), esquerda (3n+2), cima (4n+3); s medido do começo da aresta
        e(n, D - 2 * Rc, 0); e(2 * n + 1, W - 2 * Rc, 0); e(3 * n + 2, D - 2 * Rc, 0); e(4 * n + 3, W - 2 * Rc, 0);
        P.push({ nome: pre + nome, contornos: [poligonoComEntalhes(v, ent)], furos: [], grav: [], frame: fr([t, t, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], t) });
      };
      chapaH('piso', z0 + rb);
      if (tampo) chapaH('tampo', z0 + Hm - rb - t);
    }
    const Ht = N * Hm;
    return { pecas: P, semConferencia: 'cantos arredondados: confira na vista 3D (a conferência automática só cobre peças retas)', externo: [W + 2 * pj, D + 2 * pj, Ht],
      resumo: `${N} andar(es) · externo ${n2(W)} × ${n2(D)} × ${n2(Ht)} mm, cantos com raio ${n2(Rc)} mm (corte flexível, ${n2(Lb)} mm de curva) · ${P.length} peças em MDF ${n2(t)} mm` +
        (p.furoDiam > 0 ? ` · abertura ⌀ ${n2(p.furoDiam)} mm` : '') + (p.janela !== 'nenhuma' ? ` · janela ${n2(p.janelaL)} × ${n2(p.janelaA)} mm` : '') };
  }

  // ---------- 10. torre / casa de gato ----------
  TIPOS.gato = {
    passos: ["Andar de baixo: apoie {andar1_piso} e encaixe {andar1_frente} e {andar1_tras} nas linguetas do piso (deslizando na direção da profundidade).",
      "Encaixe {andar1_lado_esq} e {andar1_lado_dir}: as linguetas da frente, de trás e do piso passam pelos rasgos e ficam aparentes do lado de fora.",
      "Andares de cima: monte do mesmo jeito e apoie sobre o andar de baixo; as linguetas da borda de baixo entram nos entalhes da borda de cima do andar de baixo.",
      "No último andar, o tampo entra nos rasgos de cima como o piso. Cola branca nos rasgos deixa a torre rígida (opcional).",
      "Pendure o brinquedo no furo pequeno acima da abertura redonda e coloque uma almofada em cada andar."],
    nome: 'Torre / casa de gato', descricao: 'Torre de 1 a 4 andares empilhados, linguetas aparentes, abertura redonda, janela lateral e frisos gravados.',
    params: [
      { k: 'andares', rot: 'Andares', tipo: 'num', def: 2, min: 1, max: 4, passo: 1, grupo: 'Torre (mm)', perg: 'Quantos andares (módulos empilhados)?' },
      { k: 'largura', rot: 'Largura externa (frente)', tipo: 'num', def: 360, min: 150, max: 580, sup: 'suposição', grupo: 'Torre (mm)', perg: 'Largura externa da frente (mm)? (cada peça precisa caber na chapa)' },
      { k: 'profundidade', rot: 'Profundidade externa', tipo: 'num', def: 360, min: 150, max: 580, sup: 'suposição', grupo: 'Torre (mm)', perg: 'Profundidade externa (mm)?' },
      { k: 'alturaAndar', rot: 'Altura de cada andar', tipo: 'num', def: 360, min: 150, max: 375, sup: 'suposição', grupo: 'Torre (mm)', perg: 'Altura de cada andar (mm)? Máximo 375 para caber na chapa de 400.' },
      { k: 'recuo', rot: 'Recuo da frente/trás (lado sobra para fora)', tipo: 'num', def: 12, min: 4, max: 60, grupo: 'Encaixes (mm)' },
      { k: 'alturaPiso', rot: 'Altura do piso e do tampo em relação à borda', tipo: 'num', def: 15, min: 8, max: 80, grupo: 'Encaixes (mm)' },
      { k: 'lingueta', rot: 'Comprimento das linguetas', tipo: 'num', def: 45, min: 15, max: 120, grupo: 'Encaixes (mm)' },
      { k: 'saliencia', rot: 'Lingueta aparente (quanto sai para fora)', tipo: 'num', def: 4, min: 0, max: 20, passo: 0.5, grupo: 'Encaixes (mm)' },
      { k: 'trava', rot: 'Trava entre andares (altura)', tipo: 'num', def: 10, min: 5, max: 30, grupo: 'Encaixes (mm)' },
      { k: 'folga', rot: 'Folga dos rasgos (cada lado)', tipo: 'num', def: 0.2, min: 0, max: 1.5, passo: 0.05, sup: 'testar', grupo: 'Encaixes (mm)' },
      { k: 'furoDiam', rot: 'Abertura redonda: diâmetro', tipo: 'num', def: 170, min: 0, max: 400, sup: 'suposição', grupo: 'Aberturas (mm)', perg: 'Diâmetro da abertura redonda da frente (mm)? (0 = sem abertura)' },
      { k: 'furoAltura', rot: 'Abertura redonda: centro acima do piso', tipo: 'num', def: 180, min: 30, max: 360, grupo: 'Aberturas (mm)' },
      { k: 'furoPos', rot: 'Abertura redonda: posição na largura (%)', tipo: 'num', def: 50, min: 10, max: 90, grupo: 'Aberturas (mm)' },
      { k: 'furoAndares', rot: 'Abertura redonda em', tipo: 'opc', opcoes: ['andar de cima', 'todos os andares', 'andar de baixo'], def: 'andar de cima', grupo: 'Aberturas (mm)', perg: 'A abertura redonda vai em qual andar?' },
      { k: 'furoBrinquedo', rot: 'Furo de 4 mm para pendurar brinquedo', tipo: 'bool', def: true, grupo: 'Aberturas (mm)' },
      { k: 'janela', rot: 'Janela lateral', tipo: 'opc', opcoes: ['lado direito', 'lado esquerdo', 'os dois lados', 'nenhuma'], def: 'lado direito', grupo: 'Aberturas (mm)', perg: 'Janela lateral de entrada: lado direito, esquerdo, os dois ou nenhuma?' },
      { k: 'janelaAndares', rot: 'Janela lateral em', tipo: 'opc', opcoes: ['andar de baixo', 'todos os andares', 'andar de cima'], def: 'andar de baixo', grupo: 'Aberturas (mm)' },
      { k: 'janelaL', rot: 'Janela: largura', tipo: 'num', def: 140, min: 40, max: 500, sup: 'suposição', grupo: 'Aberturas (mm)' },
      { k: 'janelaA', rot: 'Janela: altura', tipo: 'num', def: 170, min: 40, max: 350, sup: 'suposição', grupo: 'Aberturas (mm)' },
      { k: 'janelaRaio', rot: 'Janela: raio dos cantos', tipo: 'num', def: 35, min: 0, max: 150, grupo: 'Aberturas (mm)' },
      { k: 'janelaBase', rot: 'Janela: base acima do piso', tipo: 'num', def: 30, min: 0, max: 200, grupo: 'Aberturas (mm)' },
      { k: 'frisos', rot: 'Frisos gravados em', tipo: 'opc', opcoes: ['frente', 'frente e trás', 'frente e lados', 'todas as faces', 'nenhuma'], def: 'frente', grupo: 'Frisos', perg: 'Em quais faces gravo os frisos verticais?' },
      { k: 'frisoLarg', rot: 'Largura do friso', tipo: 'num', def: 2, min: 0.5, max: 10, passo: 0.5, sup: 'testar', grupo: 'Frisos' },
      { k: 'frisoPasso', rot: 'Distância entre frisos', tipo: 'num', def: 14, min: 3, max: 80, passo: 0.5, grupo: 'Frisos' },
      { k: 'frisoMargem', rot: 'Margem dos frisos (bordas, furos, rasgos)', tipo: 'num', def: 8, min: 1, max: 40, grupo: 'Frisos' },
      { k: 'tampo', rot: 'Tampo no último andar', tipo: 'bool', def: true, grupo: 'Torre (mm)' },
      { k: 'cantos', rot: 'Cantos', tipo: 'opc', opcoes: ['retos (linguetas nas quinas)', 'arredondados (corte flexível)'], def: 'retos (linguetas nas quinas)', grupo: 'Cantos', perg: 'Cantos retos (linguetas aparentes nas quinas) ou arredondados (o MDF dobra com corte flexível, que parece frisos)?' },
      { k: 'raioCanto', rot: 'Raio dos cantos arredondados', tipo: 'num', def: 50, min: 15, max: 150, sup: 'suposição', grupo: 'Cantos' },
      { k: 'passoDobra', rot: 'Corte flexível: distância entre linhas', tipo: 'num', def: 2, min: 0.8, max: 6, passo: 0.1, sup: 'testar', grupo: 'Cantos' },
      { k: 'corteDobra', rot: 'Corte flexível: comprimento de cada corte', tipo: 'num', def: 30, min: 5, max: 150, grupo: 'Cantos' },
      { k: 'ponteDobra', rot: 'Corte flexível: ponte entre cortes', tipo: 'num', def: 4, min: 1, max: 20, passo: 0.5, grupo: 'Cantos' },
      { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 20, passo: 1, grupo: 'Torre (mm)' },
      { k: 'logo', rot: 'Logo MetaBee (atrás, andar de baixo)', tipo: 'bool', def: false, grupo: 'Gravação', perg: 'Gravar o logo MetaBee atrás?' },
      { k: 'texto', rot: 'Texto gravado (atrás, andar de baixo)', tipo: 'texto', def: '', grupo: 'Gravação', perg: 'Algum texto para gravar atrás (ex.: nome do gato)? Diga "nenhum" para não gravar.' }
    ].concat(COMUNS.map(q => q.k === 'mdf' ? Object.assign({}, q, { def: 6, perg: 'Espessura do MDF, medida com paquímetro (mm)? Para o peso de um gato use 6 mm ou mais.' }) : q)),
    gerar(p) {
      if (String(p.cantos || '').startsWith('arred')) return gatoRedondo(p);
      const t = p.mdf, W = p.largura, D = p.profundidade, Hm = p.alturaAndar, N = Math.max(1, Math.round(p.andares));
      const r = p.recuo, rb = p.alturaPiso, tl = p.lingueta, pj = p.saliencia, hk = p.trava, fg = p.folga;
      if (r < 2) throw new Error('Recuo pequeno demais.');
      if (rb < hk + 4) throw new Error('A altura do piso precisa ser pelo menos a trava entre andares + 4 mm.');
      const vcs = [Hm * 0.3, Hm * 0.7];                 // linguetas das quinas (frente/trás → laterais), em v
      const xs = [W * 0.33, W * 0.67], ys = [D * 0.33, D * 0.67]; // linguetas do piso/tampo
      const xsT = [W * 0.2, W * 0.8], ysT = [D * 0.2, D * 0.8], iw = Math.min(60, W * 0.15); // travas entre andares
      const P = [], casca = [], vazios = [];
      const rasgo = (u, v0, v1, larg) => [u - larg / 2 - fg, v0 - fg, u + larg / 2 + fg, v1 + fg];
      const temFriso = face => ({ 'frente': ['frente'], 'frente e trás': ['frente', 'tras'], 'frente e lados': ['frente', 'lado'], 'todas as faces': ['frente', 'tras', 'lado'] }[p.frisos] || []).includes(face);
      const linhas = p.texto ? String(p.texto).split('|') : [];
      for (let k = 0; k < N; k++) {
        const z0 = k * Hm, topo = k === N - 1, base = k === 0, tampo = topo && p.tampo;
        const pre = `andar${k + 1}_`, vPiso = [Hm - rb - t, Hm - rb], vTampo = [rb, rb + t];
        const temFuro = p.furoDiam > 0 && (p.furoAndares === 'todos os andares' || (p.furoAndares === 'andar de cima' ? topo : base));
        const temJan = p.janela !== 'nenhuma' && (p.janelaAndares === 'todos os andares' || (p.janelaAndares === 'andar de cima' ? topo : base));
        // ---- frente e trás (u ao longo de x; trás espelhada para ler de fora) ----
        ['frente', 'tras'].forEach(face => {
          const adds = [[t, 0, W - t, Hm]], subs = [], furos = [], excl = [];
          vcs.forEach(vc => { adds.push([-pj, vc - tl / 2, t, vc + tl / 2]); adds.push([W - t, vc - tl / 2, W + pj, vc + tl / 2]); });
          xs.forEach(x => { const s = rasgo(x, vPiso[0], vPiso[1], tl); subs.push(s); excl.push({ r: s }); });
          if (tampo) xs.forEach(x => { const s = rasgo(x, vTampo[0], vTampo[1], tl); subs.push(s); excl.push({ r: s }); });
          if (!base) xsT.forEach(x => adds.push([x - iw / 2, Hm, x + iw / 2, Hm + hk]));
          if (!topo) xsT.forEach(x => { const s = [x - iw / 2 - fg, -1, x + iw / 2 + fg, hk + fg]; subs.push(s); excl.push({ r: [s[0], 0, s[2], s[3]] }); });
          let grav = [];
          if (face === 'frente' && temFuro) {
            const R = p.furoDiam / 2, cx = W * p.furoPos / 100, cy = Hm - rb - t - p.furoAltura;
            const vMin = (tampo ? rb + t : (topo ? 0 : hk)) + 10, vMax = Hm - rb - t - 10;
            if (cx - R < t + 10 || cx + R > W - t - 10 || cy - R < vMin || cy + R > vMax) throw new Error(`A abertura redonda (⌀ ${n2(p.furoDiam)} mm) não cabe na frente do andar ${k + 1}: diminua o diâmetro ou ajuste a altura do centro.`);
            furos.push({ tipo: 'circulo', cx, cy, r: R }); excl.push({ c: [cx, cy, R] });
            if (p.furoBrinquedo && cy - R - 20 > vMin) { furos.push({ tipo: 'circulo', cx, cy: cy - R - 20, r: 2 }); excl.push({ c: [cx, cy - R - 20, 2] }); }
          }
          if (face === 'tras' && base && (p.logo || linhas.length)) {
            const rg = [W * 0.3, Hm * 0.35, W * 0.7, Hm * 0.6]; grav = blocoGravacao(rg, p.logo, linhas, 14); excl.push({ r: rg });
          }
          if (temFriso(face)) grav = grav.concat(frisos([t, 0, W - t, Hm], p.frisoLarg, p.frisoPasso, p.frisoMargem, excl));
          const y = face === 'frente' ? r : D - r - t;
          const place = pl('y', y, t, face === 'frente' ? ['x', 1, 0] : ['x', -1, W], ['z', -1, z0 + Hm]);
          P.push({ nome: pre + face, adds, subs, furos, grav, linhas: [], place });
          subs.forEach(s => vazios.push(caixaDe(place, s))); furos.forEach(f => vazios.push(caixaDe(place, furoBB(f))));
          casca.push(caixa3(t, y, z0, W - t, y + t, z0 + Hm));
        });
        // ---- laterais (u ao longo de y) ----
        ['lado_esq', 'lado_dir'].forEach(face => {
          const adds = [[0, 0, D, Hm]], subs = [], furos = [], excl = [];
          vcs.forEach(vc => { [r + t / 2, D - r - t / 2].forEach(u => { const s = rasgo(u, vc - tl / 2, vc + tl / 2, t); subs.push(s); excl.push({ r: s }); }); });
          ys.forEach(y => { const s = rasgo(y, vPiso[0], vPiso[1], tl); subs.push(s); excl.push({ r: s }); });
          if (tampo) ys.forEach(y => { const s = rasgo(y, vTampo[0], vTampo[1], tl); subs.push(s); excl.push({ r: s }); });
          if (!base) ysT.forEach(y => adds.push([y - iw / 2, Hm, y + iw / 2, Hm + hk]));
          if (!topo) ysT.forEach(y => { const s = [y - iw / 2 - fg, -1, y + iw / 2 + fg, hk + fg]; subs.push(s); excl.push({ r: [s[0], 0, s[2], s[3]] }); });
          const lado = face === 'lado_dir' ? 'lado direito' : 'lado esquerdo';
          if (temJan && (p.janela === lado || p.janela === 'os dois lados')) {
            const jw = p.janelaL, ja = p.janelaA, u0 = D / 2 - jw / 2, vB = Hm - rb - t - p.janelaBase, v0 = vB - ja;
            const vMin = (tampo ? rb + t : (topo ? 0 : hk)) + 10;
            if (u0 < r + t + 10 || u0 + jw > D - r - t - 10 || v0 < vMin) throw new Error(`A janela lateral (${n2(jw)} × ${n2(ja)} mm) não cabe no andar ${k + 1}.`);
            const pts = retArredPts(jw, ja, p.janelaRaio, 10).map(q => [q[0] + u0, q[1] + v0]);
            furos.push({ tipo: 'poli', pts }); excl.push({ r: [u0, v0, u0 + jw, vB] });
          }
          const grav = temFriso('lado') ? frisos([0, 0, D, Hm], p.frisoLarg, p.frisoPasso, p.frisoMargem, excl) : [];
          const x = face === 'lado_esq' ? 0 : W - t, place = pl('x', x, t, ['y', 1, 0], ['z', -1, z0 + Hm]);
          P.push({ nome: pre + face, adds, subs, furos, grav, linhas: [], place });
          subs.forEach(s => vazios.push(caixaDe(place, s))); furos.forEach(f => vazios.push(caixaDe(place, furoBB(f))));
          casca.push(caixa3(x, 0, z0, x + t, D, z0 + Hm));
        });
        // ---- piso e tampo (u = x, v = y) ----
        const chapaH = (nome, z) => {
          const adds = [[t, r + t, W - t, D - r - t]];
          ys.forEach(y => { adds.push([-pj, y - tl / 2, t, y + tl / 2]); adds.push([W - t, y - tl / 2, W + pj, y + tl / 2]); });
          xs.forEach(x => { adds.push([x - tl / 2, r - pj, x + tl / 2, r + t]); adds.push([x - tl / 2, D - r - t, x + tl / 2, D - r + pj]); });
          P.push({ nome: pre + nome, adds, subs: [], furos: [], grav: [], linhas: [], place: pl('z', z, t, ['x', 1, 0], ['y', 1, 0]) });
          casca.push(caixa3(t, r + t, z, W - t, D - r - t, z + t));
        };
        chapaH('piso', z0 + rb);
        if (tampo) chapaH('tampo', z0 + Hm - rb - t);
      }
      const Ht = N * Hm, livre = Hm - rb - t - (p.tampo || N > 1 ? rb : 0);
      return { pecas: P, casca, vazios, externo: [W + 2 * pj, D, Ht],
        resumo: `${N} andar(es) · externo ${n2(W + 2 * pj)} × ${n2(D)} × ${n2(Ht)} mm (linguetas aparentes incluídas) · por andar: vão interno ${n2(W - 2 * t)} × ${n2(D - 2 * r - 2 * t)} mm, altura livre ≈ ${n2(livre)} mm · ${P.length} peças em MDF ${n2(t)} mm` +
          (p.furoDiam > 0 ? ` · abertura ⌀ ${n2(p.furoDiam)} mm` : '') + (p.janela !== 'nenhuma' ? ` · janela ${n2(p.janelaL)} × ${n2(p.janelaA)} mm` : '') };
    }
  };

  // ---------- 11. porta-medalhas hexagonal modular ----------
  const RAIZ3 = Math.sqrt(3);
  // hexágono "em pé" (pontas em cima e embaixo, lados verticais): F = distância entre lados; centro (cx, cy); v para baixo
  const hexPts = (cx, cy, F) => { const R = F / RAIZ3; return Array.from({ length: 6 }, (_, i) => { const a = (-90 + 60 * i) * Math.PI / 180; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; }); };
  // hexágono com entalhe rabo-de-andorinha no meio de cada lado (para as gravatas que unem os módulos)
  function hexComRabos(cx, cy, F, n, wE, L, fg) {
    const v = hexPts(cx, cy, F), out = [];
    for (let i = 0; i < 6; i++) {
      const a = v[i], b = v[(i + 1) % 6], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Lr = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / Lr, (b[1] - a[1]) / Lr], nin = [cx - m[0], cy - m[1]], ln = Math.hypot(nin[0], nin[1]); nin[0] /= ln; nin[1] /= ln;
      const P = (s, h) => [m[0] + d[0] * s + nin[0] * h, m[1] + d[1] * s + nin[1] * h];
      out.push(a, P(-(n / 2 + fg), 0), P(-(wE / 2 + fg), L + fg), P(wE / 2 + fg, L + fg), P(n / 2 + fg, 0));
    }
    return out;
  }
  // posições dos módulos (centros, mm; y para baixo) a partir do formato escolhido
  function layoutMedalhas(p, F) {
    const R = F / RAIZ3, dy = 1.5 * R, cel = [];
    if (p.formato === 'linha') for (let j = 0; j < Math.round(p.modulos); j++) cel.push({ x: j * F, y: 0, ch: '1' });
    else if (p.formato === 'pirâmide') for (let i = 0; i < Math.round(p.linhasFavo); i++) for (let j = 0; j <= i; j++) cel.push({ x: (j - i / 2) * F, y: i * dy, ch: '1' });
    else {
      const linhas = p.formato === 'livre (desenho)' ? String(p.desenho || '').split(/[\/\n|]+/).map(s => s.trim()).filter(Boolean)
        : Array.from({ length: Math.round(p.linhasFavo) }, () => '1'.repeat(Math.round(p.colunasFavo)));
      linhas.forEach((l, i) => [...l].forEach((c, j) => { if (/[1xX#tT]/.test(c)) cel.push({ x: j * F + (i % 2 ? F / 2 : 0), y: i * dy, ch: c.toUpperCase() }); }));
    }
    if (p.tema && p.tema !== 'nenhum' && !cel.some(c => c.ch === 'T') && cel.length) {
      const y0 = Math.min(...cel.map(c => c.y)), linha0 = cel.filter(c => Math.abs(c.y - y0) < 0.01);
      cel.push({ x: Math.min(...linha0.map(c => c.x)) - F, y: y0, ch: 'T' });
    }
    if (!cel.length) throw new Error('Nenhum módulo no desenho: use 1 para módulo e 0 para vazio, linhas separadas por / (ex.: 110/111/011).');
    const x0 = Math.min(...cel.map(c => c.x)), y0 = Math.min(...cel.map(c => c.y));
    cel.forEach(c => { c.x -= x0; c.y -= y0; });
    const pares = [];
    for (let a = 0; a < cel.length; a++) for (let b = a + 1; b < cel.length; b++) if (Math.abs(Math.hypot(cel[a].x - cel[b].x, cel[a].y - cel[b].y) - F) < 0.01) pares.push([a, b]);
    return { cel, pares };
  }
  // fechadura: círculo de raio r em (cx, yk) e fenda de largura e descendo l mm a partir do centro (y para baixo)
  function fechadura(cx, yk, r, e, l) {
    const s = Math.sqrt(Math.max(0, r * r - e * e / 4)), a1 = Math.atan2(s, -e / 2), a2 = Math.atan2(s, e / 2) + 2 * Math.PI, pts = [[cx - e / 2, yk + l]];
    for (let i = 0; i <= 32; i++) { const a = a1 + (a2 - a1) * i / 32; pts.push([cx + r * Math.cos(a), yk + r * Math.sin(a)]); }
    pts.push([cx + e / 2, yk + l]);
    return { tipo: 'poli', pts };
  }
  TIPOS.medalhas = {
    passos: ["Para cada módulo, empilhe de trás para frente: espaçador(es), {fundo_1} e moldura. Cole o espaçador no fundo (cola branca).",
      "Sem ímã: cole a moldura no fundo. Passe a fita da medalha pela fresta do fundo e prenda a sobra atrás, no vão do espaçador.",
      "Com ímã: cole os ímãs nos furos do fundo e da moldura, rentes às faces que se encostam, conferindo a polaridade (eles precisam se atrair). A fita fica presa entre a moldura e o fundo e a medalha troca sem ferramenta.",
      "Una os módulos vizinhos encaixando as gravatas nos entalhes dos espaçadores (por trás).",
      "Fixe na parede com um parafuso no furo do centro de cada módulo (fica escondido atrás da medalha). Use bucha se a parede pedir.",
      "Corrente: passe o fecho (ou a ponta da corrente) pelo furo largo da fechadura, desça a corrente para a parte estreita e enrole a sobra no gancho em U atrás (cole as camadas do {gancho_1} no fundo, com a abertura do U para cima). A parede segura a corrente no gancho.",
      "Tema: cole as camadas da base da silhueta, ligue a base ao módulo da direita com a gravata, cole a silhueta sobre a base (as faixas apoiam nela) e prenda com parafusos de cabeça preta nos furos da silhueta."],
    nome: 'Porta-medalhas hexagonal', descricao: 'Módulos hexagonais (colmeia) com moldura, unidos por gravatas de encaixe; versão com ímã (troca rápida) ou sem ímã (fita na fresta).',
    params: [
      { k: 'versao', rot: 'Versão', tipo: 'opc', opcoes: ['sem ímã (fita na fresta)', 'com ímã (moldura removível)', 'corrente (fresta-fechadura + gancho)'], def: 'sem ímã (fita na fresta)', grupo: 'Porta-medalhas (mm)', perg: 'Qual versão? Sem ímã (a fita passa por uma fresta e a moldura é colada), com ímã (a moldura sai e prende a fita; troca a medalha sem ferramenta) ou corrente (a corrente passa por uma fresta-fechadura e enrola num gancho atrás)?' },
      { k: 'medalha', rot: 'Maior medalha (diâmetro ou altura)', tipo: 'num', def: 90, min: 30, max: 250, sup: 'suposição', grupo: 'Porta-medalhas (mm)', perg: 'Tamanho da maior medalha (mm)? A janela do hexágono fica um pouco maior.' },
      { k: 'moldura', rot: 'Largura da moldura', tipo: 'num', def: 12, min: 5, max: 40, passo: 0.5, grupo: 'Porta-medalhas (mm)' },
      { k: 'montagem', rot: 'O que gerar', tipo: 'opc', opcoes: ['conjunto completo', 'só módulos avulsos (ampliar um conjunto)'], def: 'conjunto completo', grupo: 'Formato', perg: 'Gero um conjunto completo ou só módulos avulsos para ampliar um conjunto que você já tem (cada módulo vem com sua(s) gravata(s) de ligação)?' },
      { k: 'avulsos', rot: 'Avulsos: quantas medalhas (módulos)', tipo: 'num', def: 1, min: 1, max: 40, passo: 1, grupo: 'Formato', perg: 'Quantos módulos avulsos (uma medalha por módulo)?' },
      { k: 'conectores', rot: 'Avulsos: gravatas por módulo (lados que encostam no conjunto)', tipo: 'num', def: 1, min: 1, max: 6, passo: 1, grupo: 'Formato', perg: 'Quantos lados de cada módulo novo encostam no conjunto? (1 gravata por lado e por camada de espaçador)' },
      { k: 'formato', rot: 'Formato', tipo: 'opc', opcoes: ['favo', 'linha', 'pirâmide', 'livre (desenho)'], def: 'livre (desenho)', grupo: 'Formato', perg: 'Qual formato? Favo (linhas × colunas), linha, pirâmide ou livre (você desenha com 1 e 0)?' },
      { k: 'desenho', rot: 'Desenho livre (1 = módulo, 0 = vazio, linhas separadas por /)', tipo: 'texto', def: '0110/1111/0110', grupo: 'Formato', perg: 'Desenhe o formato: 1 = módulo, 0 = vazio, linhas separadas por / (as linhas ímpares ficam deslocadas meio módulo). Ex.: 0110/1111/0110' },
      { k: 'linhasFavo', rot: 'Favo/pirâmide: linhas', tipo: 'num', def: 3, min: 1, max: 12, passo: 1, grupo: 'Formato' },
      { k: 'colunasFavo', rot: 'Favo: colunas', tipo: 'num', def: 3, min: 1, max: 12, passo: 1, grupo: 'Formato' },
      { k: 'modulos', rot: 'Linha: módulos', tipo: 'num', def: 4, min: 1, max: 20, passo: 1, grupo: 'Formato' },
      { k: 'tema', rot: 'Tema (placa com nome e silhueta)', tipo: 'opc', opcoes: ['nenhum', 'atletismo / corrida', 'futebol', 'basquete', 'luta'], def: 'nenhum', grupo: 'Tema', perg: 'Quer uma placa temática? Nenhum, atletismo / corrida, futebol, basquete ou luta.' },
      { k: 'titulo', rot: 'Nome na placa (vazio = nome do tema)', tipo: 'texto', def: '', grupo: 'Tema', perg: 'Que nome gravo na placa? (diga "nenhum" para usar o nome do tema)' },
      { k: 'silhuetaGrande', rot: 'Silhueta grande ao lado', tipo: 'bool', def: true, grupo: 'Tema', perg: 'Corto também uma silhueta grande para ficar ao lado das medalhas?' },
      { k: 'silhuetaAltura', rot: 'Altura da silhueta grande', tipo: 'num', def: 220, min: 60, max: 380, grupo: 'Tema' },
      { k: 'silhuetaFuro', rot: 'Furos para parafuso na silhueta', tipo: 'num', def: 3.5, min: 0, max: 8, passo: 0.5, sup: 'suposição', grupo: 'Tema' },
      { k: 'fitaL', rot: 'Fresta da fita: comprimento', tipo: 'num', def: 30, min: 10, max: 60, sup: 'suposição', grupo: 'Fixação (mm)' },
      { k: 'fitaE', rot: 'Fresta da fita: largura', tipo: 'num', def: 3, min: 1.5, max: 8, passo: 0.5, sup: 'testar', grupo: 'Fixação (mm)' },
      { k: 'fechoD', rot: 'Corrente: furo largo da fechadura (passa o fecho)', tipo: 'num', def: 12, min: 5, max: 30, passo: 0.5, sup: 'suposição', grupo: 'Fixação (mm)' },
      { k: 'correnteE', rot: 'Corrente: largura da parte estreita', tipo: 'num', def: 4, min: 1.5, max: 10, passo: 0.5, sup: 'suposição', grupo: 'Fixação (mm)' },
      { k: 'correnteL', rot: 'Corrente: comprimento da parte estreita', tipo: 'num', def: 16, min: 6, max: 40, passo: 0.5, grupo: 'Fixação (mm)' },
      { k: 'ganchoL', rot: 'Corrente: largura do gancho atrás', tipo: 'num', def: 36, min: 16, max: 70, grupo: 'Fixação (mm)' },
      { k: 'imaD', rot: 'Ímã: diâmetro', tipo: 'num', def: 10, min: 3, max: 20, passo: 0.5, sup: 'suposição', grupo: 'Fixação (mm)' },
      { k: 'imaFolga', rot: 'Ímã: folga no diâmetro', tipo: 'num', def: 0.2, min: 0, max: 1, passo: 0.05, sup: 'testar', grupo: 'Fixação (mm)' },
      { k: 'parafusoD', rot: 'Furo do parafuso de parede', tipo: 'num', def: 4.5, min: 0, max: 10, passo: 0.5, sup: 'suposição', grupo: 'Fixação (mm)' },
      { k: 'camadas', rot: 'Camadas de espaçador (atrás)', tipo: 'num', def: 2, min: 1, max: 4, passo: 1, grupo: 'Fixação (mm)' },
      { k: 'aro', rot: 'Largura do aro do espaçador', tipo: 'num', def: 16, min: 10, max: 40, grupo: 'Fixação (mm)' },
      { k: 'gravataPesc', rot: 'Gravata: pescoço', tipo: 'num', def: 8, min: 4, max: 30, grupo: 'Fixação (mm)' },
      { k: 'gravataPonta', rot: 'Gravata: largura das pontas', tipo: 'num', def: 14, min: 6, max: 40, grupo: 'Fixação (mm)' },
      { k: 'gravataMeia', rot: 'Gravata: meio comprimento', tipo: 'num', def: 8, min: 4, max: 30, grupo: 'Fixação (mm)' },
      { k: 'folga', rot: 'Folga das gravatas', tipo: 'num', def: 0.15, min: 0, max: 1, passo: 0.05, sup: 'testar', grupo: 'Fixação (mm)' }
    ].concat(COMUNS),
    gerar(p) {
      const t = p.mdf, fw = p.moldura, Fi = p.medalha + 6, F = Fi + 2 * fw, R = F / RAIZ3, Ri = Fi / RAIZ3, comIma = p.versao.startsWith('com');
      const n = p.gravataPesc, wE = p.gravataPonta, Lh = p.gravataMeia, fg = p.folga, aro = Math.max(p.aro, Lh + fg + 4);
      if (wE <= n) throw new Error('A ponta da gravata precisa ser mais larga que o pescoço.');
      const dIma = p.imaD + p.imaFolga;
      if (comIma && (R - Ri) < dIma + 2) throw new Error(`Moldura estreita demais para ímã de ${n2(p.imaD)} mm: aumente a largura da moldura para pelo menos ${n2((dIma + 2) * RAIZ3 / 2)} mm.`);
      const avulso = String(p.montagem || '').startsWith('só');
      const { cel, pares } = avulso ? { cel: Array.from({ length: Math.max(1, Math.round(p.avulsos)) }, (_, i) => ({ x: i * (F + 2 * Lh + 20), y: 0, ch: '1' })), pares: [] } : layoutMedalhas(p, F);
      const cx = F / 2, cy = R, pecas = [];
      const janela = hexPts(cx, cy, Fi);
      // ímãs: três pontos na moldura, na direção das pontas de cima e de baixo-esquerda/baixo-direita
      const imas = comIma ? [-90, 30, 150].map(a => { const r = (R + Ri) / 2, g = a * Math.PI / 180; return { tipo: 'circulo', cx: cx + r * Math.cos(g), cy: cy + r * Math.sin(g), r: dIma / 2 }; }) : [];
      // fresta da fita: perto do topo da janela, onde ela é larga o bastante
      const Lf = p.fitaL + 4, dyMax = Math.min(Ri / 2, Ri - (Lf + 8) * Ri / (2 * Fi)), fresta = { tipo: 'fresta', cx, cy: cy - dyMax + p.fitaE / 2 + 1, L: Lf, w: p.fitaE };
      // corrente: fechadura (furo largo em cima, parte estreita para baixo) + gancho em U colado atrás do fundo, no vão do espaçador
      const comCorr = p.versao.startsWith('corrente');
      const yk = cy - Ri + p.fechoD / 2 + 6, fech = comCorr ? fechadura(cx, yk, p.fechoD / 2, p.correnteE, p.correnteL) : null;
      const gTop = yk + p.correnteL + 4, gA = 8, gLab = 5, gE = 4, gW = p.ganchoL;
      // parafuso de parede: no centro, ou logo abaixo do gancho quando não sobra espaço (sempre atrás da medalha)
      const yParaf = comCorr ? Math.max(cy, gTop + gA + p.parafusoD / 2 + 6) : cy;
      if (comCorr && yParaf > cy + Ri - p.parafusoD / 2 - 8) throw new Error('A fechadura, o gancho e o parafuso não cabem nesse hexágono: diminua o furo largo ou a parte estreita, ou aumente a medalha.');
      if (comCorr && gW > 2 * (F / 2 - Math.max(p.aro, p.gravataMeia + p.folga + 4)) - 6) throw new Error('O gancho é mais largo que o vão do espaçador: diminua a largura do gancho.');
      const gancho = [[0, -gLab], [gE, -gLab], [gE, 0], [gW - gE, 0], [gW - gE, -gLab], [gW, -gLab], [gW, gA], [0, gA]];
      const furoParede = p.parafusoD > 0 ? [{ tipo: 'circulo', cx, cy: yParaf, r: p.parafusoD / 2 }] : [];
      const camadas = Math.round(p.camadas), ap = F / 2 - aro;
      // referencial: x = largura na parede, z = altura (para cima), y = afastamento da parede (negativo = para frente)
      const frameMod = (c, camada) => fr([c.x - cx, -camada * t, -c.y + cy], [1, 0, 0], [0, 0, -1], [0, -1, 0], t);
      const tema = avulso ? null : POSES[p.tema], titulo = String(p.titulo || '').trim() || (tema ? tema.titulo : '');
      cel.forEach((c, i) => {
        const k = c.ch === 'T' ? 'titulo' : cel.slice(0, i).filter(q => q.ch !== 'T').length + 1;
        for (let L = 0; L < camadas; L++)
          pecas.push({ nome: `espacador_${k}` + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [hexComRabos(cx, cy, F, n, wE, Lh, fg), hexPts(cx, cy, 2 * ap)], furos: [], grav: [], hex: true, frame: frameMod(c, L) });
        pecas.push({ nome: `fundo_${k}`, hex: true, contornos: [hexPts(cx, cy, F)], furos: furoParede.concat(comIma ? imas : comCorr ? [fech] : [fresta]).map(f => Object.assign({}, f)), grav: [], frame: frameMod(c, camadas) });
        if (comCorr && c.ch !== 'T') for (let L = 0; L < camadas; L++)
          pecas.push({ nome: `gancho_${k}` + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [gancho.map(q => [q[0] + cx - gW / 2, q[1] + gTop])], furos: [], grav: [], frame: frameMod(c, L) });
        if (c.ch === 'T') { // placa do tema: hexágono cheio com silhueta e nome gravados (fundo com furo de parafuso atrás)
          const grav = [], ic = tema ? silhueta(p.tema, R * 0.95) : null;
          if (ic) { const s = Math.min(1, F * 0.62 / ic.larg), dx = cx - ic.larg * s / 2, dy = cy - R * 0.78; grav.push({ d: mapearD(dLaços(ic.contornos), (x, y) => [dx + x * s, dy + y * s]) }); }
          if (titulo) blocoGravacao([cx - F * 0.43, cy + R * 0.2, cx + F * 0.43, cy + R * 0.55], false, [titulo], 14).forEach(g => grav.push(g));
          pecas.push({ nome: 'placa_tema', hex: true, contornos: [hexPts(cx, cy, F)], furos: [], grav, frame: frameMod(c, camadas + 1) });
          const fd = pecas.find(q => q.nome === 'fundo_titulo'); fd.furos = furoParede.map(f => Object.assign({}, f));
        } else
        pecas.push({ nome: `moldura_${k}`, hex: true, contornos: [hexPts(cx, cy, F), janela], furos: imas.map(f => Object.assign({}, f)), grav: [], frame: frameMod(c, camadas + 1) });
      });
      // gravatas: uma por par de vizinhos em cada camada de espaçador
      const gravata = [[0, 0], [Lh, (wE - n) / 2], [2 * Lh, 0], [2 * Lh, wE], [Lh, (wE + n) / 2], [0, wE]];
      pares.forEach(([a, b], j) => {
        const A = cel[a], B = cel[b], ux = (B.x - A.x) / F, uy = (B.y - A.y) / F, mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        const eu = [ux, 0, -uy], ev = [uy, 0, ux];      // u na direção A→B; v perpendicular (na parede)
        for (let L = 0; L < camadas; L++) {
          const o = [mx - Lh * eu[0] - wE / 2 * ev[0], -L * t, -my - Lh * eu[2] - wE / 2 * ev[2]];
          pecas.push({ nome: `gravata_${j + 1}` + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [gravata], furos: [], grav: [], frame: fr(o, eu, ev, [0, -1, 0], t) });
        }
      });
      // avulsos: gravatas de ligação com o conjunto existente (meia gravata para fora de cada lado escolhido)
      let nConect = 0;
      if (avulso) cel.forEach((c, i) => [0, 180, 60, 240, 120, 300].slice(0, Math.max(1, Math.min(6, Math.round(p.conectores)))).forEach((ang, q) => {
        const g = ang * Math.PI / 180, ux = Math.cos(g), uy = -Math.sin(g), mx = c.x + ux * F / 2, my = c.y + uy * F / 2, eu = [ux, 0, -uy], ev = [uy, 0, ux];
        for (let L = 0; L < camadas; L++) {
          const o = [mx - Lh * eu[0] - wE / 2 * ev[0], -L * t, -my - Lh * eu[2] - wE / 2 * ev[2]];
          pecas.push({ nome: `gravata_${i + 1}_${q + 1}` + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [gravata], furos: [], grav: [], frame: fr(o, eu, ev, [0, -1, 0], t) }); nConect++;
        }
      }));
      let W = Math.max(...cel.map(c => c.x)) + F, H = Math.max(...cel.map(c => c.y)) + 2 * R;
      if (tema && p.silhuetaGrande) {
        // silhueta grande com faixas de velocidade: as faixas apoiam numa base (camadas do espaçador) presa por gravata
        // ao lado reto direito do módulo mais à direita da linha do meio; a silhueta fica no plano do fundo
        const mods = cel.filter(q => q.ch !== 'T').length ? cel.filter(q => q.ch !== 'T') : cel;
        const ysMed = mods.map(q => q.y).sort((a, b) => a - b)[Math.floor((mods.length - 1) / 2)];
        const linha = mods.filter(q => Math.abs(q.y - ysMed) < 0.01), m = linha.reduce((a, b) => (b.x > a.x ? b : a));
        const sg = silhueta(p.tema, p.silhuetaAltura, true), wb = Math.max(30, Lh + fg + 18);
        const spread = Math.max(...sg.faixasY) - Math.min(...sg.faixasY) + 2 * sg.faixaR;
        if (spread > R - 6) throw new Error(`Silhueta alta demais para a base: as faixas ocupam ${n2(spread)} mm e o lado do hexágono tem ${n2(R)} mm. Diminua a altura da silhueta.`);
        const bx = m.x + F / 2, by = m.y - R / 2, yc = R / 2; // centro do módulo no mundo = (m.x, -m.y)
        const base = [[0, 0], [wb, 0], [wb, R], [0, R], [0, yc + n / 2 + fg], [Lh + fg, yc + wE / 2 + fg], [Lh + fg, yc - wE / 2 - fg], [0, yc - n / 2 - fg]];
        for (let L = 0; L < camadas; L++) {
          pecas.push({ nome: 'base_silhueta' + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [base], furos: [], grav: [], frame: fr([bx, -L * t, -by], [1, 0, 0], [0, 0, -1], [0, -1, 0], t) });
          const o = [bx - Lh, -L * t, -m.y + wE / 2];
          pecas.push({ nome: 'gravata_base' + (camadas > 1 ? '_' + (L + 1) : ''), contornos: [gravata], furos: [], grav: [], frame: fr(o, [1, 0, 0], [0, 0, -1], [0, -1, 0], t) });
        }
        const fy = sg.faixasY.reduce((a, b) => a + b, 0) / sg.faixasY.length, sx = bx + 3, sy = m.y - fy;
        const furos = p.silhuetaFuro > 0 ? sg.apoios.map(a => ({ tipo: 'circulo', cx: a[0], cy: a[1], r: p.silhuetaFuro / 2 })) : [];
        pecas.push({ nome: 'silhueta', contornos: sg.contornos, furos, grav: [], frame: fr([sx, -camadas * t, -sy], [1, 0, 0], [0, 0, -1], [0, -1, 0], t) });
        W = Math.max(W, sx + sg.larg + F / 2); H = Math.max(H, sy + sg.alt + R);
      }
      return { pecas, semConferencia: 'peças em camadas com hexágonos: confira na vista 3D', externo: [W, (camadas + 2) * t, H],
        resumo: (avulso ? `AVULSOS para ampliar: ${cel.length} módulo(s) + ${nConect} gravata(s) de ligação (${Math.round(p.conectores)} lado(s) × ${camadas} camada(s) por módulo) · ` : '') +
          `${cel.filter(c => c.ch !== 'T').length} módulo(s)${cel.some(c => c.ch === 'T') ? ' + placa' : ''}, ${pares.length} junção(ões) com gravata · ${avulso ? 'peças' : 'conjunto'} ${n2(W)} × ${n2(H)} mm, ${n2((camadas + 2) * t)} mm de espessura · hexágono de ${n2(F)} mm entre lados, janela de ${n2(Fi)} mm · ` +
          (tema ? `placa ${p.tema}` + (p.silhuetaGrande ? ` + silhueta de ${n2(p.silhuetaAltura)} mm` : '') + ' · ' : '') + (comCorr ? `corrente: fechadura ⌀ ${n2(p.fechoD)} → ${n2(p.correnteE)} mm e gancho de ${n2(p.ganchoL)} mm atrás (moldura colada)` : comIma ? `com ímã: ${cel.filter(c => c.ch !== 'T').length * 6} ímãs de ⌀ ${n2(p.imaD)} mm (3 no fundo + 3 na moldura por módulo)` : 'sem ímã: fita na fresta e moldura colada') };
    }
  };

  // ---------- silhuetas esportivas (desenho próprio: esqueleto de traços com espessura, contorno por marching squares) ----------
  // cada pose: lista de traços [x1, y1, x2, y2, r1, r2] e círculos [x, y, r], numa caixa de ~100 de altura (y para baixo)
  // juntas de cada pose (perfil, olhando para a direita): cabeça, pescoço, ombro, peito, cintura, pelve; c/p/m = cotovelo/punho/mão,
  // j/t/d/cal = joelho/tornozelo/ponta do pé/calcanhar (A e B = um de cada lado); bola = [x, y, raio]
  const JUNTAS = {
    corrida: { cab: [61, 8], pesc: [58, 16], omb: [56, 21], peito: [55, 27], cint: [51, 40], pelv: [49, 49],
      cA: [63, 33], pA: [71, 26], mA: [74, 24],  cB: [45, 32], pB: [39, 42], mB: [38, 45],
      jA: [65, 58], tA: [61, 75], dA: [68, 77], calA: [58, 76], jB: [40, 67], tB: [27, 79], dB: [24, 86], calB: [25, 77], faixas: [[50, 48], [57, 46], [64, 43]] },
    futebol: { cab: [44, 8], pesc: [45, 16], omb: [45, 21], peito: [46, 27], cint: [48, 40], pelv: [50, 49],
      cA: [55, 30], pA: [63, 34], mA: [66, 35], cB: [37, 25], pB: [30, 18], mB: [28, 15],
      jA: [45, 68], tA: [47, 88], dA: [54, 91], calA: [45, 90], jB: [64, 60], tB: [77, 67], dB: [84, 66], calB: [75, 64],
      bola: [91, 72, 8.5], faixas: [[36, 47], [43, 47], [50, 49]] },
    basquete: { cab: [52, 24], pesc: [51, 32], omb: [52, 36], peito: [50, 42], cint: [48, 54], pelv: [46, 62],
      cA: [58, 24], pA: [62, 12], mA: [63, 9], cB: [41, 42], pB: [36, 52], mB: [35, 55],
      jA: [57, 73], tA: [48, 86], dA: [51, 92], calA: [46, 87], jB: [37, 74], tB: [33, 92], dB: [40, 95], calB: [31, 92],
      bola: [66, 2, 7.5], faixas: [[60, 46], [66, 44], [72, 41]] },
    luta: { cab: [30, 9], pesc: [32, 17], omb: [33, 22], peito: [35, 28], cint: [38, 40], pelv: [41, 49],
      cA: [26, 26], pA: [21, 18], mA: [20, 16], cB: [37, 30], pB: [33, 21], mB: [32, 19],
      jA: [38, 69], tA: [40, 88], dA: [47, 91], calA: [38, 90], jB: [60, 40], tB: [79, 29], dB: [85, 25], calB: [78, 27], faixas: [[36, 37], [43, 39], [50, 41]] }
  };
  function tracos(j) {
    const T = [], s = (a, b, r1, r2) => T.push([...a, ...b, r1, r2]);
    const cab = [j.pesc[0] + (j.cab[0] - j.pesc[0]) * 0.78, j.pesc[1] + (j.cab[1] - j.pesc[1]) * 0.78], fr = j.frente || 1;
    s(cab, j.pesc, 3.4, 3.1); s(j.pesc, j.omb, 3.0, 4.2); s(j.omb, j.peito, 5.8, 7.2); s(j.peito, j.cint, 7.2, 5.4); s(j.cint, j.pelv, 5.4, 6.2);
    for (const L of ['A', 'B']) {
      s(j.omb, j['c' + L], 3.6, 2.6); s(j['c' + L], j['p' + L], 2.7, 1.8); s(j['p' + L], j['m' + L], 2.0, 2.3);
      const meio = [j['j' + L][0] * 0.62 + j['t' + L][0] * 0.38, j['j' + L][1] * 0.62 + j['t' + L][1] * 0.38];
      s(j.pelv, j['j' + L], 6.2, 3.6); s(j['j' + L], meio, 3.6, 3.9); s(meio, j['t' + L], 3.9, 1.9);
      s(j['cal' + L], j['d' + L], 2.3, 1.7); s(j['t' + L], j['cal' + L], 2.0, 2.3);
    }
    const C = [[...cab, 5.2], [cab[0] + fr * 1.6, cab[1] + 1.6, 4.4]]; if (j.bola) C.push(j.bola);
    return { tr: T, ci: C, j };
  }
  
  const POSES = {}; [['atletismo / corrida', 'corrida', 'ATLETISMO'], ['futebol', 'futebol', 'FUTEBOL'], ['basquete', 'basquete', 'BASQUETE'], ['luta', 'luta', 'LUTA']]
    .forEach(([k, j, tit]) => { POSES[k] = Object.assign({ titulo: tit }, tracos(JUNTAS[j])); });
  function sdfPose(pose) {
    const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
    return (x, y) => {
      let d = 1e9;
      pose.tr.forEach(([x1, y1, x2, y2, r1, r2]) => {
        const bx = x2 - x1, by = y2 - y1, h = Math.max(0, Math.min(1, ((x - x1) * bx + (y - y1) * by) / (bx * bx + by * by)));
        d = sm(d, Math.hypot(x - x1 - bx * h, y - y1 - by * h) - (r1 + (r2 - r1) * h), 2.4);
      });
      pose.ci.forEach(([cx, cy, r]) => { d = sm(d, Math.hypot(x - cx, y - cy) - r, 1.5); });
      return d;
    };
  }
  // contorno de f(x,y) = 0 (dentro: f < 0) por marching squares; devolve laços fechados
  function marchingSquares(f, x0, y0, x1, y1, h) {
    const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, V = [];
    for (let j = 0; j < ny; j++) { const lin = []; for (let i = 0; i < nx; i++) lin.push(i === 0 || j === 0 || i === nx - 1 || j === ny - 1 ? 1 : f(x0 + i * h, y0 + j * h)); V.push(lin); }
    const pt = (k) => { // ponto na aresta k = 'h,i,j' (de (i,j) a (i+1,j)) ou 'v,i,j' (de (i,j) a (i,j+1))
      const [tp, i, j] = k.split(','), a = V[+j][+i], b = tp === 'h' ? V[+j][+i + 1] : V[+j + 1][+i], s = a / (a - b);
      return tp === 'h' ? [x0 + (+i + s) * h, y0 + +j * h] : [x0 + +i * h, y0 + (+j + s) * h];
    };
    const prox = new Map();
    const seg = (a, b) => prox.set(a, b); // orientado: material à esquerda
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = (V[j][i] < 0 ? 1 : 0) | (V[j][i + 1] < 0 ? 2 : 0) | (V[j + 1][i + 1] < 0 ? 4 : 0) | (V[j + 1][i] < 0 ? 8 : 0);
      if (!c || c === 15) continue;
      const T = `h,${i},${j}`, R = `v,${i + 1},${j}`, B = `h,${i},${j + 1}`, L = `v,${i},${j}`;
      const centro = (V[j][i] + V[j][i + 1] + V[j + 1][i] + V[j + 1][i + 1]) / 4 < 0;
      switch (c) {
        case 1: seg(T, L); break; case 2: seg(R, T); break; case 3: seg(R, L); break; case 4: seg(B, R); break;
        case 5: if (centro) { seg(T, R); seg(B, L); } else { seg(T, L); seg(B, R); } break;
        case 6: seg(B, T); break; case 7: seg(B, L); break; case 8: seg(L, B); break; case 9: seg(T, B); break;
        case 10: if (centro) { seg(R, B); seg(L, T); } else { seg(R, T); seg(L, B); } break;
        case 11: seg(R, B); break; case 12: seg(L, R); break; case 13: seg(T, R); break; case 14: seg(L, T); break;
      }
    }
    const laços = [], usado = new Set();
    for (const k0 of prox.keys()) {
      if (usado.has(k0)) continue; const l = []; let k = k0;
      while (k && !usado.has(k)) { usado.add(k); l.push(pt(k)); k = prox.get(k); }
      if (l.length > 4) laços.push(l);
    }
    return laços;
  }
  function simplificar(pts, tol) { // Ramer–Douglas–Peucker num laço fechado
    if (pts.length < 8) return pts;
    const rdp = (a, b) => {
      const A = pts[a], B = pts[b], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9; let m = -1, im = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - A[0]) * dy - (pts[i][1] - A[1]) * dx) / L; if (d > m) { m = d; im = i; } }
      return m > tol ? rdp(a, im).concat(rdp(im, b).slice(1)) : [A, B];
    };
    const meio = Math.floor(pts.length / 2); return rdp(0, meio).concat(rdp(meio, pts.length - 1).slice(1, -1));
  }
  // silhueta com altura alt (mm), canto superior esquerdo em (0,0): {contornos: [externo, furos...], larg, alt, pontos de apoio}
  // faixas = true: três faixas de velocidade atrás do atleta, que terminam alinhadas à esquerda (apoiam na base presa ao favo)
  function silhueta(tema, alt, faixas) {
    let pose = POSES[tema]; if (!pose) return null;
    let ys = [];
    if (faixas) {
      const j = pose.j, xMin = Math.min(...pose.tr.map(q => Math.min(q[0] - q[4], q[2] - q[5]))), x0 = xMin - 24;
      pose = Object.assign({}, pose, { tr: pose.tr.concat(j.faixas.map(([y, xf], i) => [x0 + i * 5, y, xf, y, 1.8, 2.1])) });
      ys = j.faixas.map(q => q[0]);
    }
    const f = sdfPose(pose), ls = marchingSquares(f, -40, -15, 105, 110, 0.3);
    const area = l => Math.abs(areaSinal(l)); ls.sort((a, b) => area(b) - area(a));
    const ext = ls[0], furos = ls.slice(1).filter(l => dentroPoli(ext, l[0][0], l[0][1]) && area(l) > 4);
    const todos = [ext].concat(furos), xs = ext.map(q => q[0]), yy = ext.map(q => q[1]);
    const bx = Math.min(...xs), by = Math.min(...yy), s = alt / (Math.max(...yy) - by);
    const T = q => [(q[0] - bx) * s, (q[1] - by) * s];
    const j = pose.j;
    return { contornos: todos.map(l => simplificar(l, 0.03).map(T)), larg: (Math.max(...xs) - bx) * s, alt,
      faixasY: ys.map(y => (y - by) * s), faixaR: 1.9 * s,
      apoios: [T([(j.omb[0] + j.peito[0]) / 2, (j.omb[1] + j.peito[1]) / 2 + 2]), T([j.pelv[0], j.pelv[1] - 1])] };
  }
  const dLaços = ls => ls.map(l => 'M' + l.map(q => f3(q[0]) + ',' + f3(q[1])).join(' L') + ' Z').join(' ');

  // MARCA_TIPOS_NOVOS

  // ---------- montagem 3D (para a vista 3D e o manual) ----------
  function frameDePlace(pl) {
    const E = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, o = [0, 0, 0];
    const soma = (v, k) => { for (let i = 0; i < 3; i++) o[i] += v[i] * k; };
    soma(E[pl.u[0]], -pl.u[2] / pl.u[1]); soma(E[pl.v[0]], -pl.v[2] / pl.v[1]); soma(E[pl.n], pl.a);
    return fr(o, E[pl.u[0]].map(c => c / pl.u[1]), E[pl.v[0]].map(c => c / pl.v[1]), E[pl.n], pl.t);
  }
  function cortarV(l, vMin, vMax) { // Sutherland–Hodgman contra vMin <= v <= vMax
    const corta = (pts, dentro, inter) => { const out = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], ia = dentro(a), ib = dentro(b); if (ia) out.push(a); if (ia !== ib) out.push(inter(a, b)); }); return out; };
    const iv = (lim) => (a, b) => { const k = (lim - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k, lim]; };
    let r = isFinite(vMin) ? corta(l, q => q[1] >= vMin, iv(vMin)) : l; if (r.length < 3) return [];
    r = isFinite(vMax) ? corta(r, q => q[1] <= vMax, iv(vMax)) : r; return r.length < 3 ? [] : r;
  }
  function montagem3D(modelo) {
    const pcs = pecasPlanas(modelo, 0), out = [];
    pcs.forEach((pc, idx) => {
      const laços = pc.laços.concat(pc.furos.map(f => f.tipo === 'poli' ? f.pts : poligono(subcaminhos(f.tipo === 'circulo' ? caminhoCirculo(f.cx, f.cy, f.r) : caminhoFresta(f.cx, f.cy, f.L, f.w))[0], 6)));
      const partes = pc.frame ? [{ f: pc.frame }] : pc.place ? [{ f: frameDePlace(pc.place) }] : (pc.virtuais || []).map(v => ({ f: frameDePlace(v.place), vMin: v.vMin, vMax: v.vMax }));
      partes.forEach(pt => {
        const ls = pt.vMin === undefined ? laços : laços.map(l => cortarV(l, pt.vMin, pt.vMax)).filter(l => l.length >= 3);
        const P = (u, v, w) => [0, 1, 2].map(i => pt.f.o[i] + u * pt.f.eu[i] + v * pt.f.ev[i] + w * pt.f.en[i]);
        out.push({ nome: pc.nome, num: idx + 1, t: pt.f.t, frente: ls.map(l => l.map(q => P(q[0], q[1], 0))), tras: ls.map(l => l.map(q => P(q[0], q[1], pt.f.t))) });
      });
      if (pc.cil) { // quina arredondada (cilindro vertical) da casa de gato
        const a = pc.cil, n = 10, faixa = [], pe = (k, r, z) => { const g = a.a0 + (a.a1 - a.a0) * k / n; return [a.c[0] + r * Math.cos(g), a.c[1] + r * Math.sin(g), z]; };
        for (let i = 0; i < n; i++) [a.R, a.R - a.t].forEach(r => faixa.push([pe(i, r, a.z0), pe(i, r, a.z1), pe(i + 1, r, a.z1), pe(i + 1, r, a.z0)]));
        faixa.push([pe(0, a.R, a.z1), pe(0, a.R - a.t, a.z1), pe(n, a.R - a.t, a.z1), pe(n, a.R, a.z1)]);
        out.push({ nome: pc.nome, num: idx + 1, t: a.t, quads: faixa, frente: [], tras: [] });
      }
      if (pc.arco3d) { // faixa curva da dobradiça
        const a = pc.arco3d, n = 12, faixa = [];
        for (let i = 0; i < n; i++) {
          const ang = k => Math.PI / 2 * (1 - k / n), pe = (k, r, x) => [x, a.yc + r * Math.cos(ang(k)), a.zc + r * Math.sin(ang(k))];
          faixa.push([pe(i, a.R, a.x0), pe(i, a.R, a.x1), pe(i + 1, a.R, a.x1), pe(i + 1, a.R, a.x0)]);
          faixa.push([pe(i, a.R - a.t, a.x0), pe(i, a.R - a.t, a.x1), pe(i + 1, a.R - a.t, a.x1), pe(i + 1, a.R - a.t, a.x0)]);
        }
        out.push({ nome: pc.nome, num: idx + 1, t: a.t, quads: faixa, frente: [], tras: [] });
      }
    });
    return out;
  }
  function padrao(tipo) { const o = {}; TIPOS[tipo].params.forEach(q => o[q.k] = q.def); return o; }

  // ---------- peças planas a partir do modelo ----------
  function pecasPlanas(modelo, kerf) { return modelo.pecas.map((pc, i) => { const r = finalizar(Object.assign({}, pc), kerf); r.num = i + 1; return r; }); }
  const areaSinal = l => l.reduce((s, q, i) => { const r = l[(i + 1) % l.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
  function finalizar(pc, kerf) {
    if (pc.contornos) { // peça de forma livre: 1º laço = contorno externo, demais = furos
      pc.geral = true;
      pc.laços = pc.contornos.map((l, i) => { const a = areaSinal(l); return (i === 0 ? a < 0 : a > 0) ? l.slice().reverse() : l.slice(); });
    } else {
      pc.subs = pc.subs || []; pc.laços = contorno(pc.adds, pc.subs);
      pc.laços.sort((a, b) => Math.abs(areaSinal(b)) - Math.abs(areaSinal(a)));
      if (pc.entalhe) { pc.laços = pc.laços.map(l => l.slice()); aplicarEntalhe(pc); }
    }
    const xs = [].concat(...pc.laços.map(l => l.map(q => q[0]))), ys = [].concat(...pc.laços.map(l => l.map(q => q[1])));
    pc.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    pc.w = pc.bb[2] - pc.bb[0] + kerf; pc.h = pc.bb[3] - pc.bb[1] + kerf;
    pc.furos = pc.furos || []; pc.grav = pc.grav || []; pc.linhas = pc.linhas || [];
    return pc;
  }
  // deslocamento de polígono qualquer (material à esquerda): cada aresta vai d para a direita; cantos em esquadria (limitada)
  function deslocarGeral(v, d) {
    if (!d) return v.map(p => p.slice());
    const n = v.length, lin = [];
    for (let i = 0; i < n; i++) {
      const a = v[i], b = v[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const nx = dy / L, ny = -dx / L; lin.push({ p: [a[0] + nx * d, a[1] + ny * d], dir: [dx / L, dy / L], nrm: [nx, ny] });
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const A = lin[(i - 1 + n) % n], B = lin[i], cr = A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0];
      if (Math.abs(cr) < 1e-9) { out.push([v[i][0] + B.nrm[0] * d, v[i][1] + B.nrm[1] * d]); continue; }
      const t = ((B.p[0] - A.p[0]) * B.dir[1] - (B.p[1] - A.p[1]) * B.dir[0]) / cr;
      let q = [A.p[0] + A.dir[0] * t, A.p[1] + A.dir[1] * t];
      const m = Math.hypot(q[0] - v[i][0], q[1] - v[i][1]);
      if (m > 4 * Math.abs(d)) { const f = 4 * Math.abs(d) / m; q = [v[i][0] + (q[0] - v[i][0]) * f, v[i][1] + (q[1] - v[i][1]) * f]; }
      out.push(q);
    }
    return out;
  }
  // aplica uma função de ponto a um caminho (M L H V Q C Z) e devolve só M L C Z
  function mapearD(d, T) {
    return subcaminhos(d).map(s => dSub({ ini: T(s.ini[0], s.ini[1]), seg: s.seg.map(g => g[0] === 'L' ? ['L', ...T(g[1], g[2])] : ['C', ...T(g[1], g[2]), ...T(g[3], g[4]), ...T(g[5], g[6])]) })).join(' ');
  }

  // ---------- peça de teste ----------
  function pecasTeste(p, tipo) {
    const t = p.mdf, L = 50, A = 30, s = segs(0, L, p.dedo);
    const a = { nome: 'teste_A', adds: [[0, 0, L, A - t]], subs: [] }; pares(s).forEach(q => a.adds.push([q[0], A - t, q[1], A]));
    const b = { nome: 'teste_B', adds: [[0, t, L, A]], subs: [] }; impares(s).forEach(q => b.adds.push([q[0], 0, q[1], t]));
    a.grav = [{ d: textoCentro('A  kerf ' + numBR(p.kerf), L / 2, (A - t) / 2 + 2, 4) }];
    b.grav = [{ d: textoCentro('B  MDF ' + numBR(t), L / 2, (A + t) / 2 + 2, 4) }];
    const out = [a, b];
    if (tipo === 'resistores') {
      const larg = [p.frestaLarg - 2, p.frestaLarg, p.frestaLarg + 2].filter(v => v >= 3);
      const FL = p.fitaLargura + 2 * p.frestaFolga, TW = FL + 22, passo = Math.max(...larg) + 6, TH = passo * larg.length + 4;
      const f = { nome: 'teste_frestas', adds: [[0, 0, TW, TH]], subs: [], furos: [], grav: [] };
      larg.forEach((w, i) => { const cy = 2 + passo * (i + 0.5); f.furos.push({ tipo: 'fresta', cx: 18 + FL / 2, cy, L: FL, w }); f.grav.push({ d: texto(numBR(w), 3, cy + 2, 4) }); });
      out.push(f);
    } else if (tipo === 'medalhas') {
      // duas meias-placas com rabo-de-andorinha + gravata; furos de ímã com folgas diferentes; fresta da fita
      const n = p.gravataPesc, wE = p.gravataPonta, Lh = p.gravataMeia, fg = p.folga, Wt = 40, Ht = 30;
      const meia = (nome, letra) => ({ nome, contornos: [[[0, 0], [Wt - fg, 0], [Wt - fg, Ht / 2 - n / 2 - fg], [Wt - fg - Lh - fg, Ht / 2 - wE / 2 - fg], [Wt - fg - Lh - fg, Ht / 2 + wE / 2 + fg], [Wt - fg, Ht / 2 + n / 2 + fg], [Wt - fg, Ht], [0, Ht]]],
        furos: [], grav: [{ d: textoCentro(letra, 10, Ht / 2 + 2, 4) }] });
      const gv = { nome: 'teste_gravata', contornos: [[[0, 0], [Lh, (wE - n) / 2], [2 * Lh, 0], [2 * Lh, wE], [Lh, (wE + n) / 2], [0, wE]]], furos: [], grav: [] };
      const ds = [-0.2, 0, 0.2, 0.4].map(x => p.imaD + p.imaFolga + x), im = { nome: 'teste_imas_fresta', contornos: [[[0, 0], [ds.length * 16 + 6, 0], [ds.length * 16 + 6, 34], [0, 34]]], furos: [], grav: [] };
      ds.forEach((d, i) => { im.furos.push({ tipo: 'circulo', cx: 11 + i * 16, cy: 9, r: d / 2 }); im.grav.push({ d: textoCentro(numBR(Math.round(d * 100) / 100), 11 + i * 16, 22, 2.6) }); });
      im.furos.push({ tipo: 'fresta', cx: (ds.length * 16 + 6) / 2, cy: 29, L: Math.min(p.fitaL + 4, ds.length * 16 - 4), w: p.fitaE });
      const ch = { nome: 'teste_fechaduras', contornos: [[[0, 0], [72, 0], [72, 60], [0, 60]]], furos: [], grav: [] };
      [-1, 0, 1].forEach((d, i) => { const e = p.correnteE + d, x = 12 + i * 24; if (e >= 1.5) { ch.furos.push(fechadura(x, 12, p.fechoD / 2, e, p.correnteL)); ch.grav.push({ d: textoCentro(numBR(e), x, 12 + p.correnteL + 12, 3) }); } });
      const gt = { nome: 'teste_gancho', contornos: [[[0, 0], [4, 0], [4, 5], [p.ganchoL - 4, 5], [p.ganchoL - 4, 0], [p.ganchoL, 0], [p.ganchoL, 13], [0, 13]]], furos: [], grav: [] };
      out.push(meia('teste_F1', 'F1'), meia('teste_F2', 'F2'), gv, im);
      if (String(p.versao).startsWith('corrente')) out.push(ch, gt);
    } else if (tipo === 'gato') {
      // rasgos com folgas diferentes para a lingueta + amostras de friso (larguras diferentes)
      const tl = 30, fs = [0, 0.1, 0.2, 0.3], W = fs.length * 18 + 6, r = { nome: 'teste_rasgos', adds: [[0, 0, W, 50]], subs: [], grav: [] };
      fs.forEach((f, i) => { const cxr = 12 + i * 18; r.subs.push([cxr - t / 2 - f, 4 - f, cxr + t / 2 + f, 4 + tl + f]); r.grav.push({ d: textoCentro(numBR(f), cxr, 45, 3) }); });
      const lg = { nome: 'teste_lingueta', adds: [[0, 0, 40, 20], [5, 20, 35, 20 + t]], subs: [], grav: [{ d: textoCentro('lingueta', 20, 12, 3.5) }] };
      const fr2 = { nome: 'teste_frisos', adds: [[0, 0, 60, 40]], subs: [], grav: [] };
      [1, 1.5, 2, 3].forEach((w, i) => { fr2.grav.push({ d: ret(6 + i * 14, 4, w, 26) }); fr2.grav.push({ d: textoCentro(numBR(w), 6 + i * 14 + w / 2, 37, 3) }); });
      const fx = { nome: 'teste_flexivel', adds: [[0, 0, 100, 60]], subs: [], linhas: [], grav: [{ d: textoCentro('flex ' + numBR(p.passoDobra), 12, 33, 3) }] };
      for (let x = 25, j = 0; x <= 75; x += p.passoDobra, j++) { const per = p.corteDobra + p.ponteDobra, desl = j % 2 ? per / 2 : 0;
        for (let u = p.ponteDobra - desl; u < 60 - p.ponteDobra; u += per) { const a = Math.max(u, p.ponteDobra), b = Math.min(u + p.corteDobra, 60 - p.ponteDobra); if (b - a > 1) fx.linhas.push([[x, a], [x, b]]); } }
      out.push(r, lg, fr2, fx);
    } else {
      // furo + aba (prateleira do gaveteiro, abas de tampa) e rasgo meia-madeira (divisórias)
      const tw = 12, cF = { nome: 'teste_C_furo', adds: [[0, 0, 40, 30]], subs: [[14, 12, 26, 12 + t]], grav: [{ d: textoCentro('C', 20, 8, 4) }] };
      const dA = { nome: 'teste_D_aba', adds: [[0, t, 40, 25], [14, 0, 26, t]], subs: [], grav: [{ d: textoCentro('D', 20, 18, 4) }] };
      const e1 = { nome: 'teste_E1', adds: [[0, 0, 40, 20]], subs: [[20 - t / 2 - 0.1, 10, 20 + t / 2 + 0.1, 21]], grav: [{ d: texto('E', 3, 8, 4) }] };
      const e2 = { nome: 'teste_E2', adds: [[0, 0, 40, 20]], subs: [[20 - t / 2 - 0.1, -1, 20 + t / 2 + 0.1, 10]], grav: [{ d: texto('E', 3, 18, 4) }] };
      out.push(cF, dA, e1, e2);
    }
    return out.map(pc => finalizar(pc, p.kerf));
  }

  // ---------- conferência 3D: sobreposição entre peças e buracos na casca ----------
  function conferir(modelo) {
    if (modelo.semConferencia) return { ok: null, msg: modelo.semConferencia, sobreposicao_mm3: 0, vazioInesperado_mm3: 0, exemplos: [] };
    const P = []; // entradas {nome, pc, place, vMin, vMax}
    modelo.pecas.forEach(pc => {
      if (pc.virtuais) pc.virtuais.forEach(v => P.push({ nome: pc.nome, pc, place: v.place, vMin: v.vMin, vMax: v.vMax }));
      else if (pc.place) P.push({ nome: pc.nome, pc, place: pc.place, vMin: -Infinity, vMax: Infinity });
    });
    const dentro = (r, u, v) => u > r[0] && u < r[2] && v > r[1] && v < r[3];
    const furoTem = (f, u, v) => f.tipo === 'circulo' ? Math.hypot(u - f.cx, v - f.cy) < f.r : f.tipo === 'poli' ? dentroPoli(f.pts, u, v) : Math.abs(u - f.cx) < f.L / 2 && Math.abs(v - f.cy) < f.w / 2;
    const tem = (e, X) => {
      const pl = e.place, Pp = { x: X[0], y: X[1], z: X[2] };
      if (!(Pp[pl.n] > pl.a && Pp[pl.n] < pl.a + pl.t)) return false;
      const u = pl.u[1] * Pp[pl.u[0]] + pl.u[2], v = pl.v[1] * Pp[pl.v[0]] + pl.v[2];
      if (v < e.vMin || v > e.vMax) return false;
      return e.pc.adds.some(r => dentro(r, u, v)) && !(e.pc.subs || []).some(r => dentro(r, u, v)) && !(e.pc.furos || []).some(f => furoTem(f, u, v));
    };
    // caixa 3D e pontos de quebra de cada entrada
    P.forEach(e => {
      const pl = e.place, br = { x: [], y: [], z: [] }; br[pl.n].push(pl.a, pl.a + pl.t);
      const rs = e.pc.adds.concat(e.pc.subs || []);
      const inv = ([ax, s, o], val) => (val - o) / s;
      rs.forEach(r => { [r[0], r[2]].forEach(u => br[pl.u[0]].push(inv(pl.u, u))); [r[1], r[3]].forEach(v => { if (v >= e.vMin - 1e-9 && v <= e.vMax + 1e-9) br[pl.v[0]].push(inv(pl.v, v)); }); });
      if (isFinite(e.vMin)) br[pl.v[0]].push(inv(pl.v, e.vMin), inv(pl.v, e.vMax));
      (e.pc.furos || []).forEach(f => { const b = furoBB(f); br[pl.u[0]].push(inv(pl.u, b[0]), inv(pl.u, b[2])); br[pl.v[0]].push(inv(pl.v, b[1]), inv(pl.v, b[3])); });
      e.br = br; e.bb = ['x', 'y', 'z'].map(ax => [Math.min(...br[ax]), Math.max(...br[ax])]);
    });
    const amostrar = (box, lista, fn) => {
      const eixos = ['x', 'y', 'z'].map((ax, i) => { const s = new Set([box[i], box[i + 3]]); lista.forEach(e => e.br[ax].forEach(v => { if (v > box[i] && v < box[i + 3]) s.add(Math.round(v * 1e6) / 1e6); })); return [...s].sort((a, b) => a - b); });
      for (let i = 0; i < eixos[0].length - 1; i++) for (let j = 0; j < eixos[1].length - 1; j++) for (let k = 0; k < eixos[2].length - 1; k++) {
        const X = [(eixos[0][i] + eixos[0][i + 1]) / 2, (eixos[1][j] + eixos[1][j + 1]) / 2, (eixos[2][k] + eixos[2][k + 1]) / 2];
        fn(X, (eixos[0][i + 1] - eixos[0][i]) * (eixos[1][j + 1] - eixos[1][j]) * (eixos[2][k + 1] - eixos[2][k]));
      }
    };
    let sobre = 0, vazio = 0; const ex = [];
    for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
      const A = P[a], B = P[b]; if (A.pc === B.pc) continue;
      const box = [0, 1, 2].map(i => Math.max(A.bb[i][0], B.bb[i][0])).concat([0, 1, 2].map(i => Math.min(A.bb[i][1], B.bb[i][1])));
      if (box[0] >= box[3] || box[1] >= box[4] || box[2] >= box[5]) continue;
      amostrar(box, [A, B], (X, vol) => { if (tem(A, X) && tem(B, X)) { sobre += vol; if (ex.length < 6) ex.push(`${A.nome} invade ${B.nome} perto de (${X.map(v => n2(v)).join('; ')})`); } });
    }
    const vaz = modelo.vazios || [];
    (modelo.casca || []).forEach(box => {
      const lista = P.filter(e => [0, 1, 2].every(i => e.bb[i][0] < box[i + 3] && e.bb[i][1] > box[i]));
      amostrar(box, lista, (X, vol) => {
        if (lista.some(e => tem(e, X))) return;
        if (vaz.some(b => X[0] > b[0] && X[0] < b[3] && X[1] > b[1] && X[1] < b[4] && X[2] > b[2] && X[2] < b[5])) return;
        vazio += vol; if (ex.length < 6) ex.push(`buraco perto de (${X.map(v => n2(v)).join('; ')})`);
      });
    });
    return { sobreposicao_mm3: sobre, vazioInesperado_mm3: vazio, exemplos: ex, ok: sobre < 0.01 && vazio < 0.01 };
  }
  const dAberta = l => 'M' + l.map(q => f3(q[0]) + ',' + f3(q[1])).join(' L');
  function coletar(pecas, kerf) {
    const k = kerf / 2, corte = [], interno = [], grav = [], abertas = [];
    pecas.forEach(pc => {
      const lx = -pc.bb[0] + k, ly = -pc.bb[1] + k, px = pc.x || 0, py = pc.y || 0;
      const T = pc.rot ? (x, y) => [px + (y + ly), py + (pc.w - (x + lx))] : (x, y) => [px + x + lx, py + y + ly];
      const poli = l => 'M' + l.map(q => { const r = T(q[0], q[1]); return f3(r[0]) + ',' + f3(r[1]); }).join(' L') + ' Z';
      pc.laços.forEach((l, i) => (i === 0 ? corte : interno).push(poli(pc.geral ? deslocarGeral(l, k) : deslocar(l, k))));
      pc.furos.forEach(f => interno.push(f.tipo === 'poli' ? poli(deslocarGeral(furoOrientado(f.pts), k)) : mapearD(f.tipo === 'circulo' ? caminhoCirculo(f.cx, f.cy, f.r - k) : caminhoFresta(f.cx, f.cy, f.L - kerf, f.w - kerf), T)));
      pc.grav.forEach(g => grav.push({ d: mapearD(g.d, T), cor: g.cor }));
      (pc.linhas || []).forEach(l => abertas.push(l.map(q => T(q[0], q[1]))));
    });
    return { corte, interno, grav, abertas };
  }
  function caminhoCirculo(cx, cy, r) {
    const k = 0.5523 * r, P = (x, y) => f3(x) + ',' + f3(y);
    return `M${P(cx + r, cy)} C${P(cx + r, cy + k)} ${P(cx + k, cy + r)} ${P(cx, cy + r)} C${P(cx - k, cy + r)} ${P(cx - r, cy + k)} ${P(cx - r, cy)} ` +
      `C${P(cx - r, cy - k)} ${P(cx - k, cy - r)} ${P(cx, cy - r)} C${P(cx + k, cy - r)} ${P(cx + r, cy - k)} ${P(cx + r, cy)} Z`;
  }
  const cab = (W, H) => `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${f3(W)}mm" height="${f3(H)}mm" viewBox="0 0 ${f3(W)} ${f3(H)}">\n`;
  // formato: 'plano' (padrão: sem grupos, só M/L/C/Z, um objeto por letra/forma, estilo explícito em cada caminho),
  //          'poligonos' (igual, mas curvas viram retas), 'grupos' (formato antigo com <g>)
  function svgPecas(pecas, W, H, kerf, opc) {
    opc = opc || {}; const c = coletar(pecas, kerf), fmt = opc.formato || 'plano', corGrav = opc.corGrav || '#000000';
    if (fmt === 'grupos') {
      const cores = opc.colorido ? c.grav.filter(g => g.cor).map(g => `<path d="${g.d}" fill="${g.cor}"/>`) : [];
      return cab(W, H) + (opc.fundo ? `<rect width="${f3(W)}" height="${f3(H)}" fill="${opc.fundo}"/>\n` : '') +
        `<g id="gravar" fill="${corGrav}" stroke="none" fill-rule="evenodd">${c.grav.map(g => `<path d="${g.d}"/>`).join('')}</g>\n` +
        (cores.length ? `<g id="previa_cores">${cores.join('')}</g>\n` : '') +
        `<g id="cortar_interno" fill="none" stroke="#ff0000" stroke-width="0.1">${c.interno.map(d => `<path d="${d}"/>`).join('')}${c.abertas.map(l => `<path d="${dAberta(l)}"/>`).join('')}</g>\n` +
        `<g id="cortar_externo" fill="none" stroke="#ff0000" stroke-width="0.1">${c.corte.map(d => `<path d="${d}"/>`).join('')}</g>\n</svg>\n`;
    }
    const poli = fmt === 'poligonos';
    const dObj = subs => subs.map(s => poli ? 'M' + poligono(s, 12).map(q => f3(q[0]) + ',' + f3(q[1])).join(' L') + ' Z' : dSub(s)).join(' ');
    const pg = (d, cor) => `<path style="fill:${cor};fill-rule:evenodd;stroke:none" fill="${cor}" fill-rule="evenodd" stroke="none" d="${d}"/>\n`;
    const pc = d => `<path style="fill:none;stroke:#ff0000;stroke-width:0.1" fill="none" stroke="#ff0000" stroke-width="0.1" d="${d}"/>\n`;
    let out = cab(W, H);
    c.grav.forEach(g => objetos(g.d).forEach(o => { out += pg(dObj(o), opc.colorido && g.cor ? g.cor : corGrav); }));
    c.abertas.forEach(l => { out += pc(dAberta(l)); });
    c.interno.concat(c.corte).forEach(d => subcaminhos(d).forEach(s => { out += pc(dObj([s])); }));
    if (opc.numeros) pecas.forEach(pc => { const [w, h] = pc.rot ? [pc.h, pc.w] : [pc.w, pc.h], r = Math.min(7, Math.max(3.5, Math.min(w, h) * 0.18));
      out += `<g class="numero"><circle cx="${f3(pc.x + w / 2)}" cy="${f3(pc.y + h / 2)}" r="${f3(r)}" fill="#1c6dd0" opacity="0.85"/><text x="${f3(pc.x + w / 2)}" y="${f3(pc.y + h / 2 + r * 0.38)}" font-size="${f3(r * 1.1)}" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="700">${pc.num}</text></g>\n`; });
    return out + '</svg>\n';
  }
  // DXF R12 (camadas GRAVAR e CORTAR, polilinhas fechadas, mm, Y para cima)
  function dxfPecas(pecas, W, H, kerf) {
    const c = coletar(pecas, kerf); const L = [];
    const e = (...kv) => { for (let i = 0; i < kv.length; i += 2) L.push(String(kv[i]), String(kv[i + 1])); };
    e(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC');
    e(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 2);
    e(0, 'LAYER', 2, 'GRAVAR', 70, 0, 62, 7, 6, 'CONTINUOUS'); e(0, 'LAYER', 2, 'CORTAR', 70, 0, 62, 1, 6, 'CONTINUOUS');
    e(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    const poly = (pts, cam, cor, aberta) => { e(0, 'POLYLINE', 8, cam, 62, cor, 66, 1, 70, aberta ? 0 : 1, 10, 0, 20, 0, 30, 0);
      pts.forEach(q => e(0, 'VERTEX', 8, cam, 10, f3(q[0]), 20, f3(H - q[1]), 30, 0)); e(0, 'SEQEND', 8, cam); };
    c.grav.forEach(g => subcaminhos(g.d).forEach(s => poly(poligono(s, 12), 'GRAVAR', 7)));
    c.abertas.forEach(l => poly(l, 'CORTAR', 1, true));
    c.interno.concat(c.corte).forEach(d => subcaminhos(d).forEach(s => poly(poligono(s, 12), 'CORTAR', 1)));
    e(0, 'ENDSEC', 0, 'EOF'); return L.join('\r\n') + '\r\n';
  }
  // arrumação MaxRects (melhor encaixe pelo lado curto), com giro de 90° opcional; várias chapas se precisar
  function arrumar(pecas, p) {
    const e = p.espaco, W = p.chapaL - 2 * p.margem + e, H = p.chapaA - 2 * p.margem + e, girar = p.girar !== false;
    const chapas = [];
    const novaChapa = () => { const c = { livres: [[0, 0, W, H]], pecas: [] }; chapas.push(c); return c; };
    pecas = colmeia(pecas, p, W, H, e, chapas);
    const ord = pecas.slice().sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
    for (const pc of ord) {
      const opcoes = [[pc.w + e, pc.h + e, false]]; if (girar && Math.abs(pc.w - pc.h) > 1e-6) opcoes.push([pc.h + e, pc.w + e, true]);
      if (!opcoes.some(([w, h]) => w <= W + 1e-9 && h <= H + 1e-9)) throw new Error(`Peça "${pc.nome}" (${f3(pc.w)} × ${f3(pc.h)} mm) não cabe na chapa.`);
      let melhor = null;
      for (const c of chapas.concat([null])) {
        const ch = c || { livres: [[0, 0, W, H]] };
        for (const r of ch.livres) for (const [w, h, rot] of opcoes) {
          if (w <= r[2] - r[0] + 1e-9 && h <= r[3] - r[1] + 1e-9) {
            const nota = Math.min(r[2] - r[0] - w, r[3] - r[1] - h) + (c ? 0 : 1e6) + r[1] * 1e-3;
            if (!melhor || nota < melhor.nota) melhor = { nota, c, x: r[0], y: r[1], w, h, rot };
          }
        }
        if (melhor && c) break; // prefere a primeira chapa onde cabe
      }
      const c = melhor.c || novaChapa(), usado = [melhor.x, melhor.y, melhor.x + melhor.w, melhor.y + melhor.h];
      const novas = [];
      c.livres.forEach(r => {
        if (usado[0] >= r[2] || usado[2] <= r[0] || usado[1] >= r[3] || usado[3] <= r[1]) { novas.push(r); return; }
        if (usado[0] > r[0]) novas.push([r[0], r[1], usado[0], r[3]]);
        if (usado[2] < r[2]) novas.push([usado[2], r[1], r[2], r[3]]);
        if (usado[1] > r[1]) novas.push([r[0], r[1], r[2], usado[1]]);
        if (usado[3] < r[3]) novas.push([r[0], usado[3], r[2], r[3]]);
      });
      c.livres = novas.filter((a, i) => !novas.some((b, j) => j !== i && b[0] <= a[0] && b[1] <= a[1] && b[2] >= a[2] && b[3] >= a[3] && (j < i || !(a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]))));
      const cp = Object.assign({}, pc); cp.x = melhor.x + p.margem; cp.y = melhor.y + p.margem; cp.rot = melhor.rot; c.pecas.push(cp);
    }
    return chapas.map(c => c.pecas);
  }
  const pegada = pc => pc.rot ? [pc.h, pc.w] : [pc.w, pc.h];
  // hexágonos iguais (pc.hex) arrumados em colmeia (bem mais por chapa que pela caixa envolvente); devolve as outras peças.
  // Cria chapas já ocupadas em `chapas`, com as sobras (faixa da direita e de baixo) livres para as outras peças.
  function colmeia(pecas, p, W, H, e, chapas) {
    const hx = pecas.filter(pc => pc.hex); if (hx.length < 4) return pecas;
    const w = hx[0].w, h = hx[0].h; if (hx.some(pc => Math.abs(pc.w - w) > 0.01 || Math.abs(pc.h - h) > 0.01)) return pecas;
    const s = w + e, sv = s * Math.sqrt(3) / 2;
    // posições (canto superior esquerdo, no espaço com espaçamento) em pé e deitado
    const grade = rot => {
      const pos = []; const A = rot ? h : w, B = rot ? w : h; // pegada
      for (let i = 0; ; i++) {
        const lin = []; const prim = rot ? i * sv : i * sv; if (prim + (rot ? A : B) + e > (rot ? W : H) + 1e-9) break;
        for (let j = 0; ; j++) {
          const desl = i % 2 ? s / 2 : 0, seg = j * s + desl; if (seg + (rot ? B : A) + e > (rot ? H : W) + 1e-9) break;
          lin.push(rot ? [prim, seg] : [seg, prim]);
        }
        if (!lin.length) break; pos.push(...lin);
      }
      return pos;
    };
    const g0 = grade(false), g1 = grade(true), rot = g1.length > g0.length, g = (rot ? g1 : g0).sort((a, b) => a[1] - b[1] || a[0] - b[0]); // enche linha por linha
    if (g.length < 2) return pecas;
    const [fw, fh] = rot ? [h, w] : [w, h];
    for (let k = 0; k < hx.length; k += g.length) {
      const parte = hx.slice(k, k + g.length), c = { pecas: [], livres: [] };
      parte.forEach((pc, i) => { const cp = Object.assign({}, pc); cp.x = g[i][0] + p.margem; cp.y = g[i][1] + p.margem; cp.rot = rot; c.pecas.push(cp); });
      const us = g.slice(0, parte.length), xMax = Math.max(...us.map(q => q[0])) + fw + e, yMax = Math.max(...us.map(q => q[1])) + fh + e;
      if (xMax < W) c.livres.push([xMax, 0, W, H]);
      if (yMax < H) c.livres.push([0, yMax, W, H]);
      chapas.push(c);
    }
    return pecas.filter(pc => !pc.hex);
  }

  // ---------- estimativa de tempo e material ----------
  // mat: {vCorte mm/s, vGrav mm/s, intervalo mm, preco R$ por chapa}
  function estimar(chapas, p, mat) {
    let corte = 0, gravArea = 0, pecasArea = 0;
    const per = pts => pts.reduce((s, q, i) => i ? s + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0, 0);
    chapas.forEach(ch => {
      const c = coletar(ch, 0);
      c.corte.concat(c.interno).forEach(d => subcaminhos(d).forEach(sb => { const pg = poligono(sb, 8); corte += per(pg.concat([pg[0]])); }));
      c.abertas.forEach(l => corte += per(l));
      c.grav.forEach(g => { // área com regra par-ímpar: sinal pela profundidade de aninhamento (caixa envolvente)
        const sp = subcaminhos(g.d).map(sb => { const pg = poligono(sb, 6), xs = pg.map(q => q[0]), ys = pg.map(q => q[1]); return { a: Math.abs(areaSinal(pg)), bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
        sp.forEach((x, i) => { const prof = sp.filter((y, j) => j !== i && y.a > x.a && y.bb[0] <= x.bb[0] && y.bb[1] <= x.bb[1] && y.bb[2] >= x.bb[2] && y.bb[3] >= x.bb[3]).length; gravArea += (prof % 2 ? -1 : 1) * x.a; });
      });
      ch.forEach(pc => pecasArea += Math.abs(areaSinal(pc.laços[0])) - pc.laços.slice(1).reduce((a, l) => a + Math.abs(areaSinal(l)), 0));
    });
    const tCorte = corte / mat.vCorte, tGrav = gravArea / (mat.vGrav * mat.intervalo);
    const areaChapa = p.chapaL * p.chapaA;
    return { corte_mm: corte, grav_mm2: gravArea, tempo_s: tCorte + tGrav, tCorte_s: tCorte, tGrav_s: tGrav, chapas: chapas.length,
      aproveitamento: pecasArea / (areaChapa * chapas.length), custo: mat.preco ? mat.preco * pecasArea / areaChapa : null, custoChapasInteiras: mat.preco ? mat.preco * chapas.length : null };
  }

  // ---------- saídas ----------
  const saida = (ch, W, H, p, opc) => opc && opc.formato === 'dxf' ? dxfPecas(ch, W, H, p.kerf) : svgPecas(ch, W, H, p.kerf, opc);
  function tamanho(ch, p) { return [Math.max(...ch.map(c => c.x + pegada(c)[0])) + p.margem, Math.max(...ch.map(c => c.y + pegada(c)[1])) + p.margem]; }
  function modelo(tipo, p) { const m = TIPOS[tipo].gerar(p); if (p.gravExtras && p.gravExtras.length) aplicarExtras(m, p.gravExtras); return m; }

  // ---------- gravações extras (texto, QR code, imagem pontilhada) em qualquer peça ----------
  // bits: string '0'/'1' com nx*ny caracteres (linha por linha); devolve caminho (laços ortogonais unidos) de largura nx*px
  function gravBitmap(bits, nx, ny, x0, y0, px) {
    const X = [], Y = []; for (let i = 0; i <= nx; i++) X.push(x0 + i * px); for (let j = 0; j <= ny; j++) Y.push(y0 + j * px);
    const C = []; for (let i = 0; i < nx; i++) { C.push([]); for (let j = 0; j < ny; j++) C[i].push(bits[j * nx + i] === '1'); }
    return tracar(C, X, Y).map(l => 'M' + l.map(q => f3(q[0]) + ',' + f3(q[1])).join(' L') + ' Z').join(' ');
  }
  let QR_LIB = null; function usarQR(lib) { QR_LIB = lib; }
  function qrBits(txt) {
    const lib = QR_LIB || root.qrcode; if (!lib) throw new Error('biblioteca de QR code não carregada');
    if (lib.stringToBytesFuncs && lib.stringToBytesFuncs['UTF-8']) lib.stringToBytes = lib.stringToBytesFuncs['UTF-8'];
    const q = lib(0, 'M'); q.addData(String(txt)); q.make(); const n = q.getModuleCount(); let b = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) b += q.isDark(r, c) ? '1' : '0';
    return { n, bits: b };
  }
  // e = {peca: nº da peça (1, 2...), tipo: 'texto'|'qr'|'imagem', conteudo, x, y (% da largura/altura da peça), tamanho (mm), rot (graus), espelhar}
  function desenhoExtra(e) {
    const tam = Math.max(1, +e.tamanho || 10);
    if (e.tipo === 'qr') { const q = qrBits(e.conteudo || ' '), px = tam / q.n; return gravBitmap(q.bits, q.n, q.n, -tam / 2, -tam / 2, px); }
    if (e.tipo === 'imagem') { const im = e.conteudo; if (!im || !im.bits) return ''; const px = tam / im.w; return gravBitmap(im.bits, im.w, im.h, -tam / 2, -im.h * px / 2, px); }
    const linhas = String(e.conteudo || '').split('\n'), passo = tam * 1.45, y0 = -(linhas.length - 1) * passo / 2 + tam / 2;
    return linhas.map((l, i) => textoCentro(l, 0, y0 + i * passo, tam)).join(' ');
  }
  function aplicarExtras(m, lista) {
    lista.forEach(e => {
      const pc = m.pecas[(Math.round(+e.peca) || 1) - 1]; if (!pc) return;
      const bb = finalizar(Object.assign({}, pc), 0).bb, d = desenhoExtra(e); if (!d.trim()) return;
      const cx = bb[0] + (bb[2] - bb[0]) * (+e.x || 0) / 100, cy = bb[1] + (bb[3] - bb[1]) * (+e.y || 0) / 100;
      const g = (+e.rot || 0) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g), sx = e.espelhar ? -1 : 1;
      pc.grav = (pc.grav || []).concat([{ d: mapearD(d, (x, y) => [cx + sx * x * c - y * s, cy + sx * x * s + y * c]) }]);
    });
  }
  function nomesPecas(tipo, p) { return TIPOS[tipo].gerar(p).pecas.map((pc, i) => (i + 1) + ' · ' + pc.nome); }
  // uma unidade, arrumada na largura da chapa (altura livre)
  function arquivoUm(tipo, p, opc) {
    const pc = pecasPlanas(modelo(tipo, p), p.kerf); const ch = arrumar(pc, Object.assign({}, p, { chapaA: 5000 }))[0];
    const [W, H] = tamanho(ch, p); return saida(ch, W, H, p, opc);
  }
  // lote: resistores = lista de valores; demais = quantidade de cópias
  function arquivosLote(tipo, p, valores, opc) {
    let todas = [];
    if (TIPOS[tipo].lotePorValor) valores.forEach(v => { todas = todas.concat(pecasPlanas(modelo(tipo, Object.assign({}, p, { valor: v })), p.kerf).map(pc => (pc.nome += '_' + v, pc))); });
    else if (TIPOS[tipo].loteInterno) todas = pecasPlanas(modelo(tipo, p), p.kerf);
    else for (let i = 0; i < Math.max(1, Math.round(p.quantidade || 1)); i++) todas = todas.concat(pecasPlanas(modelo(tipo, p), p.kerf).map(pc => (pc.nome += '_' + (i + 1), pc)));
    return arrumar(todas, p).map(ch => saida(ch, p.chapaL, p.chapaA, p, opc));
  }
  function arquivoTeste(tipo, p, opc) {
    const ch = arrumar(pecasTeste(p, tipo), Object.assign({}, p, { chapaA: 5000 }))[0];
    const [W, H] = tamanho(ch, p); return saida(ch, W, H, p, opc);
  }

  // chapas reais (tamanho da chapa do material) para estimativa e manual; modo = caixa | lote | teste
  function chapasDe(tipo, p, modo, valores) {
    if (modo === 'teste') return arrumar(pecasTeste(p, tipo), p);
    if (modo === 'lote') {
      let todas = [];
      if (TIPOS[tipo].lotePorValor) valores.forEach(v => { todas = todas.concat(pecasPlanas(modelo(tipo, Object.assign({}, p, { valor: v })), p.kerf)); });
      else if (TIPOS[tipo].loteInterno) todas = pecasPlanas(modelo(tipo, p), p.kerf);
      else for (let i = 0; i < Math.max(1, Math.round(p.quantidade || 1)); i++) todas = todas.concat(pecasPlanas(modelo(tipo, p), p.kerf));
      return arrumar(todas, p);
    }
    return arrumar(pecasPlanas(modelo(tipo, p), p.kerf), p);
  }
  const svgChapas = (chapas, p, opc) => chapas.map(ch => svgPecas(ch, p.chapaL, p.chapaA, p.kerf, opc));

  // compatibilidade com a v0.2 (caixa de resistores)
  const PADRAO = padrao('resistores');
  const svgUmaCaixa = (p, opc) => arquivoUm('resistores', p, opc);
  const svgLote = (p, valores, opc) => arquivosLote('resistores', p, valores, opc);
  const svgTeste = (p, opc) => arquivoTeste('resistores', p, opc);

  const API = { silhueta, POSES, VERSAO, TIPOS, padrao, modelo, pecasPlanas, conferir, arquivoUm, arquivosLote, arquivoTeste, PADRAO, svgUmaCaixa, svgLote, svgTeste,
    lerValor, rotulo, faixas, usarFonte, usarLogo, usarFonteExtra, estimar, coletar, mapearD, montagem3D, frameDePlace, arrumar, usarQR, chapasDe, svgChapas, gravBitmap, qrBits, nomesPecas, aplicarExtras, subcaminhos, objetos, contorno, deslocar };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Caixa = API;
})(typeof window !== 'undefined' ? window : globalThis);
