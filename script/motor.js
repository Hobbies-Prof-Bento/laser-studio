/* Laser Studio MetaBee — motor de caixas (sem dependências).
   Funciona no navegador (window.Caixa) e no Node (module.exports).
   Tipos: dispensador de resistores, caixa simples, divisórias, gaveteiro, caixa com dobradiça flexível.
   Saídas: SVG plano (padrão, compatível com AutoLaser), SVG só com retas, DXF R12, SVG com grupos.
   Unidades: milímetros. */
(function (root) {
  'use strict';
  const VERSAO = 'v1.4';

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
    o = o || {}; const topo = o.topo || 'liso', ex = o.extras || {}, aw = o.abaLarg || 16;
    const sv = segs(0, Ho, dedo), sw = segs(0, Wo, dedo), sd = segs(t, Do - t, dedo);
    const vTopo = topo === 'dentes' ? t : 0;
    const parede = () => {
      const adds = [[t, vTopo, Wo - t, Ho - t]];
      pares(sv).forEach(s => { adds.push([0, s[0], t, s[1]]); adds.push([Wo - t, s[0], Wo, s[1]]); });
      pares(sw).forEach(s => adds.push([s[0], Ho - t, s[1], Ho]));
      if (topo === 'dentes') pares(sw).forEach(s => adds.push([s[0], 0, s[1], t]));
      if (topo === 'abas') adds.push([Wo / 2 - aw / 2, -t, Wo / 2 + aw / 2, 0]);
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
    P.forEach(p => { const e = ex[p.nome] || {}; p.subs = (e.subs || []).slice(); p.adds = p.adds.concat(e.adds || []); p.furos = e.furos || []; p.grav = e.grav || []; p.linhas = e.linhas || []; });
    const casca = [caixa3(0, 0, 0, Wo, Do, t), caixa3(0, 0, 0, Wo, t, Ho), caixa3(0, Do - t, 0, Wo, Do, Ho), caixa3(0, 0, 0, t, Do, Ho), caixa3(Wo - t, 0, 0, Wo, Do, Ho)];
    if (topo === 'dentes') casca.push(caixa3(0, 0, Ho - t, Wo, Do, Ho));
    return { pecas: P, casca, vazios: [] };
  }
  // tampa solta que encaixa nas abas da frente e de trás
  function tampaAbas(Wo, Do, Ho, t, aw, c, furos, grav) {
    return { nome: 'tampa', adds: [[0, 0, Wo, Do]],
      subs: [[Wo / 2 - aw / 2 - c, -1, Wo / 2 + aw / 2 + c, t + c], [Wo / 2 - aw / 2 - c, Do - t - c, Wo / 2 + aw / 2 + c, Do + 1]],
      furos: furos || [], grav: grav || [], linhas: [], place: pl('z', Ho, t, ['x', 1, 0], ['y', 1, 0]),
      vazios: [caixa3(Wo / 2 - aw / 2 - c, 0, Ho, Wo / 2 + aw / 2 + c, t + c, Ho + t), caixa3(Wo / 2 - aw / 2 - c, Do - t - c, Ho, Wo / 2 + aw / 2 + c, Do, Ho + t)] };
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
        { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Caixa' }], GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, tp = p.tampa.startsWith('solta') ? 'abas' : p.tampa.startsWith('fechada') ? 'dentes' : 'liso';
      const int = p.medidas === 'internas';
      const Wo = int ? p.largura + 2 * t : p.largura, Do = int ? p.profundidade + 2 * t : p.profundidade;
      // altura: com tampa solta a tampa fica por cima das paredes
      const Ho = int ? p.altura + t + (tp === 'dentes' ? t : 0) : p.altura - (tp === 'abas' ? t : 0);
      const cx = caixaAberta(Wo, Do, Ho, t, p.dedo, { topo: tp, abaLarg: p.abaLarg });
      const linhas = p.texto ? String(p.texto).split('|') : [];
      if (tp === 'abas') {
        const tampa = tampaAbas(Wo, Do, Ho, t, p.abaLarg, p.abaFolga, [], blocoGravacao([t + 3, t + p.abaFolga + 3, Wo - t - 3, Do - t - p.abaFolga - 3], p.logo, linhas));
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
    passos: ["Monte a caixa: laterais nas paredes de frente e trás, depois o fundo.", "Cruze as divisórias: as que têm rasgo embaixo entram por cima das que têm rasgo em cima.", "Desça a grade inteira dentro da caixa (fica solta, sem cola)."],
    nome: 'Caixa com divisórias', descricao: 'Grade de divisórias soltas com encaixe meia-madeira, com ou sem a caixa.',
    params: [{ k: 'comCaixa', rot: 'Gerar a caixa junto', tipo: 'bool', def: true, grupo: 'Divisórias', perg: 'Gero a caixa junto com as divisórias? (não = só divisórias para uma caixa que você já tem)' }]
      .concat(MEDIDAS(150, 100, 40), [
        { k: 'colunas', rot: 'Compartimentos na largura', tipo: 'num', def: 3, min: 1, max: 20, passo: 1, grupo: 'Divisórias', perg: 'Quantos compartimentos na largura?' },
        { k: 'linhas', rot: 'Compartimentos na profundidade', tipo: 'num', def: 2, min: 1, max: 20, passo: 1, grupo: 'Divisórias', perg: 'Quantos compartimentos na profundidade?' },
        { k: 'tamCols', rot: 'Larguras das colunas (mm, ex.: 30, 50, 40; vazio = iguais)', tipo: 'texto', def: '', grupo: 'Divisórias', perg: 'Quer compartimentos de larguras diferentes? Digite as larguras em mm separadas por vírgula (ex.: 30, 50, 40) ou "nenhum" para todos iguais.' },
        { k: 'tamLins', rot: 'Profundidades das linhas (mm, vazio = iguais)', tipo: 'texto', def: '', grupo: 'Divisórias', perg: 'E profundidades diferentes? (mm separados por vírgula, ou "nenhum")' },
        { k: 'alturaDiv', rot: 'Altura das divisórias (% da altura interna)', tipo: 'num', def: 100, min: 30, max: 100, passo: 5, grupo: 'Divisórias' },
        { k: 'folgaDiv', rot: 'Folga das divisórias', tipo: 'num', def: 0.5, min: 0, max: 3, passo: 0.1, sup: 'suposição', grupo: 'Divisórias' },
        { k: 'quantidade', rot: 'Quantidade (lote)', tipo: 'num', def: 1, min: 1, max: 100, passo: 1, grupo: 'Divisórias' }], GRAV, COMUNS),
    gerar(p) {
      const t = p.mdf, int = p.medidas === 'internas', c = p.folgaDiv;
      const W = int ? p.largura : p.largura - 2 * t, D = int ? p.profundidade : p.profundidade - 2 * t, H = int ? p.altura : p.altura - t;
      const Wo = W + 2 * t, Do = D + 2 * t, Ho = H + t;
      const cx = p.comCaixa ? caixaAberta(Wo, Do, Ho, t, p.dedo, { topo: 'liso' }) : { pecas: [], casca: [], vazios: [] };
      if (p.comCaixa) cx.pecas.find(q => q.nome === 'frente').grav = blocoGravacao([t + 3, 3, Wo - t - 3, Ho - t - 3], p.logo, p.texto ? String(p.texto).split('|') : []);
      const hd = H * p.alturaDiv / 100;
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
      const cw = cx_.tam[0], cd = cy_.tam[0];
      const fs = 0.1; // folga do rasgo meia-madeira por lado
      // divisória ao longo de y (plano x = xi): rasgos de baixo para cima nos cruzamentos
      const Ly0 = t + c, Ly1 = Do - t - c, Lx0 = t + c, Lx1 = Wo - t - c;
      xs.forEach((x, i) => {
        const subs = ys.map(y => [y - Ly0 - fs, hd / 2, y + t - Ly0 + fs, hd + 1]);
        cx.pecas.push({ nome: 'divisoria_y' + (i + 1), adds: [[0, 0, Ly1 - Ly0, hd]], subs, furos: [], grav: [], linhas: [],
          place: pl('x', x, t, ['y', 1, -Ly0], ['z', -1, t + hd]) });
      });
      ys.forEach((y, j) => {
        const subs = xs.map(x => [x - Lx0 - fs, -1, x + t - Lx0 + fs, hd / 2]);
        cx.pecas.push({ nome: 'divisoria_x' + (j + 1), adds: [[0, 0, Lx1 - Lx0, hd]], subs, furos: [], grav: [], linhas: [],
          place: pl('y', y, t, ['x', 1, -Lx0], ['z', -1, t + hd]) });
      });
      cx.resumo = `externo ${n2(Wo)} × ${n2(Do)} × ${n2(Ho)} mm · ${nx} × ${ny} compartimentos (larguras ${cx_.tam.map(n2).join(' / ')}; profundidades ${cy_.tam.map(n2).join(' / ')} mm) · divisórias com ${n2(hd)} mm de altura` + (p.comCaixa ? '' : ' (só divisórias)');
      cx.externo = [Wo, Do, Ho];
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
      const laços = pc.laços.concat(pc.furos.map(f => poligono(subcaminhos(f.tipo === 'circulo' ? caminhoCirculo(f.cx, f.cy, f.r) : caminhoFresta(f.cx, f.cy, f.L, f.w))[0], 6)));
      const partes = pc.frame ? [{ f: pc.frame }] : pc.place ? [{ f: frameDePlace(pc.place) }] : (pc.virtuais || []).map(v => ({ f: frameDePlace(v.place), vMin: v.vMin, vMax: v.vMax }));
      partes.forEach(pt => {
        const ls = pt.vMin === undefined ? laços : laços.map(l => cortarV(l, pt.vMin, pt.vMax)).filter(l => l.length >= 3);
        const P = (u, v, w) => [0, 1, 2].map(i => pt.f.o[i] + u * pt.f.eu[i] + v * pt.f.ev[i] + w * pt.f.en[i]);
        out.push({ nome: pc.nome, num: idx + 1, t: pt.f.t, frente: ls.map(l => l.map(q => P(q[0], q[1], 0))), tras: ls.map(l => l.map(q => P(q[0], q[1], pt.f.t))) });
      });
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
    const furoTem = (f, u, v) => Math.abs(u - f.cx) < f.L / 2 && Math.abs(v - f.cy) < f.w / 2;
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
      (e.pc.furos || []).forEach(f => { br[pl.u[0]].push(inv(pl.u, f.cx - f.L / 2), inv(pl.u, f.cx + f.L / 2)); br[pl.v[0]].push(inv(pl.v, f.cy - f.w / 2), inv(pl.v, f.cy + f.w / 2)); });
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
      pc.furos.forEach(f => interno.push(mapearD(f.tipo === 'circulo' ? caminhoCirculo(f.cx, f.cy, f.r - k) : caminhoFresta(f.cx, f.cy, f.L - kerf, f.w - kerf), T)));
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

  const API = { VERSAO, TIPOS, padrao, modelo, pecasPlanas, conferir, arquivoUm, arquivosLote, arquivoTeste, PADRAO, svgUmaCaixa, svgLote, svgTeste,
    lerValor, rotulo, faixas, usarFonte, usarLogo, usarFonteExtra, estimar, coletar, mapearD, montagem3D, frameDePlace, arrumar, usarQR, chapasDe, svgChapas, gravBitmap, qrBits, nomesPecas, aplicarExtras, subcaminhos, objetos, contorno, deslocar };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Caixa = API;
})(typeof window !== 'undefined' ? window : globalThis);
