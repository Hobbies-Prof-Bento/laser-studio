/* Laser Studio MetaBee — conversor de SVG qualquer para "SVG plano" (regra do AutoLaser).
   Achata grupos e transformações, converte rect/circle/ellipse/line/polyline/polygon/path
   (comandos relativos, H V S T Q A) em caminhos absolutos só com M L C Z, em milímetros,
   com estilo explícito em cada caminho e um objeto por forma (cada letra com seus furos).
   Precisa de DOMParser (navegador). Usa Caixa.subcaminhos/objetos do motor.js. */
(function (root) {
  'use strict';
  const f3 = x => (Math.round(x * 1000) / 1000).toString();
  const UN = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, px: 25.4 / 96, '': 25.4 / 96 };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const ID = [1, 0, 0, 1, 0, 0];
  const nums = s => (String(s || '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
  function lerTransform(s) {
    let m = ID; if (!s) return m;
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let r;
    while ((r = re.exec(s))) {
      const a = nums(r[2]); let t;
      if (r[1] === 'matrix') t = a.slice(0, 6);
      else if (r[1] === 'translate') t = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
      else if (r[1] === 'scale') t = [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0];
      else if (r[1] === 'rotate') {
        const g = a[0] * Math.PI / 180, c = Math.cos(g), sn = Math.sin(g), R = [c, sn, -sn, c, 0, 0];
        t = a.length > 2 ? mul(mul([1, 0, 0, 1, a[1], a[2]], R), [1, 0, 0, 1, -a[1], -a[2]]) : R;
      } else if (r[1] === 'skewX') t = [1, 0, Math.tan(a[0] * Math.PI / 180), 1, 0, 0];
      else t = [1, Math.tan(a[0] * Math.PI / 180), 0, 1, 0, 0];
      m = mul(m, t);
    }
    return m;
  }
  // ---- caminho SVG completo -> lista de subcaminhos {ini, seg:[['L',x,y]|['C',x1,y1,x2,y2,x,y]], fechado}
  function arcoParaCurvas(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
    if (!rx || !ry) return [['L', x2, y2]];
    rx = Math.abs(rx); ry = Math.abs(ry); const ph = phi * Math.PI / 180, c = Math.cos(ph), s = Math.sin(ph);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = c * dx + s * dy, yp = -s * dx + c * dy;
    let l = xp * xp / (rx * rx) + yp * yp / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    let k = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp) / (rx * rx * yp * yp + ry * ry * xp * xp)));
    if (fa === fs) k = -k;
    const cxp = k * rx * yp / ry, cyp = -k * ry * xp / rx, cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    let t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry), dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; if (fs && dt < 0) dt += 2 * Math.PI;
    const n = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9), d = dt / n, a = 4 / 3 * Math.tan(d / 4), out = [];
    const P = t => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c];
    const D = t => [-rx * Math.sin(t) * c - ry * Math.cos(t) * s, -rx * Math.sin(t) * s + ry * Math.cos(t) * c];
    for (let i = 0; i < n; i++) {
      const ta = t1 + i * d, tb = ta + d, pa = P(ta), pb = P(tb), da = D(ta), db = D(tb);
      out.push(['C', pa[0] + a * da[0], pa[1] + a * da[1], pb[0] - a * db[0], pb[1] - a * db[1], pb[0], pb[1]]);
    }
    return out;
  }
  function lerCaminho(d) {
    const tk = String(d).match(/[a-df-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
    const subs = []; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cur = null, lc = null, lq = null;
    const n = () => parseFloat(tk[i++]);
    const novo = () => { cur = { ini: [x, y], seg: [], fechado: false }; subs.push(cur); };
    while (i < tk.length) {
      if (/^[a-z]$/i.test(tk[i])) cmd = tk[i++];
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === 'Z') { if (cur) { cur.fechado = true; x = sx; y = sy; } cur = null; lc = lq = null; continue; }
      if (i >= tk.length) break;
      if (C === 'M') { x = ox + n(); y = oy + n(); sx = x; sy = y; novo(); cmd = rel ? 'l' : 'L'; lc = lq = null; continue; }
      if (!cur) novo();
      if (C === 'L') { x = ox + n(); y = oy + n(); cur.seg.push(['L', x, y]); lc = lq = null; }
      else if (C === 'H') { x = ox + n(); cur.seg.push(['L', x, y]); lc = lq = null; }
      else if (C === 'V') { y = oy + n(); cur.seg.push(['L', x, y]); lc = lq = null; }
      else if (C === 'C' || C === 'S') {
        let x1, y1; if (C === 'C') { x1 = ox + n(); y1 = oy + n(); } else { x1 = lc ? 2 * x - lc[0] : x; y1 = lc ? 2 * y - lc[1] : y; }
        const x2 = ox + n(), y2 = oy + n(), xe = ox + n(), ye = oy + n();
        cur.seg.push(['C', x1, y1, x2, y2, xe, ye]); lc = [x2, y2]; lq = null; x = xe; y = ye;
      } else if (C === 'Q' || C === 'T') {
        let qx, qy; if (C === 'Q') { qx = ox + n(); qy = oy + n(); } else { qx = lq ? 2 * x - lq[0] : x; qy = lq ? 2 * y - lq[1] : y; }
        const xe = ox + n(), ye = oy + n();
        cur.seg.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), xe + 2 / 3 * (qx - xe), ye + 2 / 3 * (qy - ye), xe, ye]); lq = [qx, qy]; lc = null; x = xe; y = ye;
      } else if (C === 'A') {
        const rx = n(), ry = n(), ph = n(), fa = n(), fs = n(), xe = ox + n(), ye = oy + n();
        arcoParaCurvas(x, y, rx, ry, ph, !!fa, !!fs, xe, ye).forEach(s => cur.seg.push(s)); x = xe; y = ye; lc = lq = null;
      } else { i++; }
    }
    return subs.filter(s => s.seg.length);
  }
  const elipse = (cx, cy, rx, ry) => { const k = 0.5523, a = rx * k, b = ry * k;
    return [{ ini: [cx + rx, cy], fechado: true, seg: [['C', cx + rx, cy + b, cx + a, cy + ry, cx, cy + ry], ['C', cx - a, cy + ry, cx - rx, cy + b, cx - rx, cy],
      ['C', cx - rx, cy - b, cx - a, cy - ry, cx, cy - ry], ['C', cx + a, cy - ry, cx + rx, cy - b, cx + rx, cy]] }]; };
  function formaDe(el) {
    const A = k => parseFloat(el.getAttribute(k)) || 0, tag = el.localName;
    if (tag === 'path') return lerCaminho(el.getAttribute('d') || '');
    if (tag === 'rect') {
      const x = A('x'), y = A('y'), w = A('width'), h = A('height'); if (!(w > 0 && h > 0)) return [];
      let rx = el.hasAttribute('rx') ? A('rx') : A('ry'), ry = el.hasAttribute('ry') ? A('ry') : rx; rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return [{ ini: [x, y], fechado: true, seg: [['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h]] }];
      const k = 0.5523;
      return [{ ini: [x + rx, y], fechado: true, seg: [['L', x + w - rx, y], ['C', x + w - rx + rx * k, y, x + w, y + ry - ry * k, x + w, y + ry], ['L', x + w, y + h - ry],
        ['C', x + w, y + h - ry + ry * k, x + w - rx + rx * k, y + h, x + w - rx, y + h], ['L', x + rx, y + h], ['C', x + rx - rx * k, y + h, x, y + h - ry + ry * k, x, y + h - ry],
        ['L', x, y + ry], ['C', x, y + ry - ry * k, x + rx - rx * k, y, x + rx, y]] }];
    }
    if (tag === 'circle') return A('r') > 0 ? elipse(A('cx'), A('cy'), A('r'), A('r')) : [];
    if (tag === 'ellipse') return A('rx') > 0 && A('ry') > 0 ? elipse(A('cx'), A('cy'), A('rx'), A('ry')) : [];
    if (tag === 'line') return [{ ini: [A('x1'), A('y1')], fechado: false, seg: [['L', A('x2'), A('y2')]] }];
    if (tag === 'polyline' || tag === 'polygon') {
      const v = nums(el.getAttribute('points')); if (v.length < 4) return [];
      const s = { ini: [v[0], v[1]], fechado: tag === 'polygon', seg: [] }; for (let i = 2; i + 1 < v.length; i += 2) s.seg.push(['L', v[i], v[i + 1]]); return [s];
    }
    return [];
  }
  // ---- estilo: atributos de apresentação, style="", e regras simples de <style> (.classe, tag, #id)
  const HERDA = ['fill', 'stroke', 'fill-rule', 'stroke-width', 'display', 'visibility', 'fill-opacity', 'stroke-opacity', 'opacity'];
  function lerCSS(doc) {
    const regras = [];
    doc.querySelectorAll('style').forEach(st => {
      const txt = st.textContent.replace(/\/\*[\s\S]*?\*\//g, ''); let r; const re = /([^{}]+)\{([^}]*)\}/g;
      while ((r = re.exec(txt))) r[1].split(',').forEach(sel => regras.push({ sel: sel.trim(), decl: lerDecl(r[2]) }));
    });
    return regras;
  }
  function lerDecl(s) { const o = {}; String(s || '').split(';').forEach(kv => { const i = kv.indexOf(':'); if (i > 0) o[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); }); return o; }
  function estiloDe(el, pai, css) {
    const e = Object.assign({}, pai); e.opacity = 1; // opacity não herda
    HERDA.forEach(k => { if (el.hasAttribute(k)) e[k] = el.getAttribute(k); });
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
    css.forEach(r => { if ((r.sel[0] === '.' && cls.includes(r.sel.slice(1))) || r.sel === el.localName || (r.sel[0] === '#' && el.id === r.sel.slice(1))) Object.assign(e, r.decl); });
    Object.assign(e, lerDecl(el.getAttribute('style')));
    return e;
  }
  const NOMES = { black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000', white: '#ffffff', lime: '#00ff00', yellow: '#ffff00', magenta: '#ff00ff', cyan: '#00ffff', gray: '#808080', grey: '#808080', orange: '#ffa500' };
  function cor(v) {
    if (!v || v === 'none' || v === 'transparent' || /^url\(/.test(v)) return null;
    v = v.trim().toLowerCase(); if (NOMES[v]) return NOMES[v];
    let m = v.match(/^#([0-9a-f]{3})$/); if (m) return '#' + m[1].split('').map(c => c + c).join('');
    if (/^#[0-9a-f]{6}$/.test(v)) return v;
    m = v.match(/^rgb\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/); if (m) return '#' + [m[1], m[2], m[3]].map(c => (+c).toString(16).padStart(2, '0')).join('');
    return '#000000';
  }
  // ---- conversão principal
  function converter(texto, opc) {
    opc = opc || {}; const Cx = opc.Caixa || root.Caixa;
    const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
    const svg = doc.documentElement; if (!svg || svg.localName !== 'svg') throw new Error('não é um SVG válido');
    const aviso = {}, av = k => { aviso[k] = (aviso[k] || 0) + 1; };
    // unidades: largura/altura + viewBox -> mm
    const med = s => { const m = String(s || '').trim().match(/^(-?[\d.]+(?:e[-+]?\d+)?)\s*([a-z%]*)$/i); return m ? { v: parseFloat(m[1]), u: m[2].toLowerCase() } : null; };
    const vb = nums(svg.getAttribute('viewBox')); const W = med(svg.getAttribute('width')), H = med(svg.getAttribute('height'));
    let base = ID, Wmm, Hmm;
    if (vb.length === 4 && W && H && W.u !== '%') {
      Wmm = W.v * UN[W.u]; Hmm = H.v * UN[H.u];
      base = mul([Wmm / vb[2], 0, 0, Hmm / vb[3], 0, 0], [1, 0, 0, 1, -vb[0], -vb[1]]);
    } else if (vb.length === 4) { const s = UN.px; Wmm = vb[2] * s; Hmm = vb[3] * s; base = mul([s, 0, 0, s, 0, 0], [1, 0, 0, 1, -vb[0], -vb[1]]); av('sem largura/altura: considerei 96 px por polegada'); }
    else { const s = W ? UN[W.u] : UN.px; Wmm = (W ? W.v : 100) * s; Hmm = (H ? H.v : 100) * s; base = [s, 0, 0, s, 0, 0]; }
    const css = lerCSS(doc), itens = [];
    const IGNORA = { defs: 1, metadata: 1, title: 1, desc: 1, style: 1, script: 1, namedview: 1, clipPath: 1, mask: 1, marker: 1, symbol: 1, pattern: 1, linearGradient: 1, radialGradient: 1, filter: 1 };
    function andar(el, M, est, pilha) {
      if (el.nodeType !== 1) return;
      const tag = el.localName; if (el.namespaceURI && el.namespaceURI !== 'http://www.w3.org/2000/svg') return;
      if (IGNORA[tag]) return;
      const e = estiloDe(el, est, css); if (e.display === 'none' || e.visibility === 'hidden') { av('elementos ocultos ignorados'); return; }
      let m = mul(M, lerTransform(el.getAttribute('transform')));
      if (el.hasAttribute('clip-path') || el.hasAttribute('mask')) av('recorte (clip-path/mask) ignorado: a forma inteira foi mantida');
      if (tag === 'svg' && el !== svg) { m = mul(m, [1, 0, 0, 1, parseFloat(el.getAttribute('x')) || 0, parseFloat(el.getAttribute('y')) || 0]); }
      if (tag === 'use') {
        const href = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), alvo = href && doc.getElementById(href.replace(/^#/, ''));
        if (!alvo || pilha.includes(alvo)) { av('<use> sem destino'); return; }
        const mm = mul(m, [1, 0, 0, 1, parseFloat(el.getAttribute('x')) || 0, parseFloat(el.getAttribute('y')) || 0]);
        if (alvo.localName === 'symbol') Array.from(alvo.childNodes).forEach(c => andar(c, mm, e, pilha.concat([alvo])));
        else andar(alvo, mm, e, pilha.concat([alvo])); return;
      }
      if (tag === 'text' || tag === 'tspan') { av('texto (<text>) não convertido: transforme em caminho no Inkscape (Caminho > Objeto para caminho)'); return; }
      if (tag === 'image') { av('imagem (<image>) não convertida'); return; }
      if (tag === 'g' || tag === 'svg' || tag === 'a' || tag === 'switch') { Array.from(el.childNodes).forEach(c => andar(c, m, e, pilha)); return; }
      const subs = formaDe(el); if (!subs.length) return;
      const T = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
      const tsub = subs.map(s => ({ ini: T(s.ini[0], s.ini[1]), fechado: s.fechado, seg: s.seg.map(g => g[0] === 'L' ? ['L', ...T(g[1], g[2])] : ['C', ...T(g[1], g[2]), ...T(g[3], g[4]), ...T(g[5], g[6])]) }));
      const preench = cor(e.fill === undefined ? 'black' : e.fill), traco = cor(e.stroke);
      const esc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1, sw = parseFloat(e['stroke-width'] === undefined ? 1 : e['stroke-width']) * esc;
      itens.push({ subs: tsub, fill: preench, stroke: traco, regra: e['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero', sw });
    }
    Array.from(svg.childNodes).forEach(c => andar(c, base, {}, []));
    // ---- saída
    const dSub = s => 'M' + f3(s.ini[0]) + ',' + f3(s.ini[1]) + s.seg.map(g => g[0] === 'L' ? ` L${f3(g[1])},${f3(g[2])}` : ` C${f3(g[1])},${f3(g[2])} ${f3(g[3])},${f3(g[4])} ${f3(g[5])},${f3(g[6])}`).join('') + (s.fechado ? ' Z' : '');
    const larg = opc.larguraTraco || 0.1, saida = [], cont = { gravar: 0, cortar: 0, abertos: 0 };
    const pg = (d, c, regra) => `<path style="fill:${c};fill-rule:${regra};stroke:none" fill="${c}" fill-rule="${regra}" stroke="none" d="${d}"/>\n`;
    const pc = (d, c) => `<path style="fill:none;stroke:${c};stroke-width:${larg}" fill="none" stroke="${c}" stroke-width="${larg}" d="${d}"/>\n`;
    // traços abertos: emenda segmentos que continuam um do outro (mesma cor), p.ex. centenas de <line>
    const abertos = {};
    itens.forEach(it => {
      if (it.fill) {
        const fech = it.subs.map(s => Object.assign({}, s, { fechado: true }));
        const d = fech.map(dSub).join(' ');
        (Cx && Cx.objetos ? Cx.objetos(d) : [Cx ? Cx.subcaminhos(d) : fech]).forEach(o => {
          saida.push(pg(o.map(s => s.ini ? dSub(Object.assign({}, s, { fechado: true })) : s).join(' '), it.fill, it.regra === 'evenodd' || o.length > 1 ? 'evenodd' : 'nonzero')); cont.gravar++; });
        if (it.stroke && it.stroke !== it.fill) it.subs.forEach(s => { saida.push(pc(dSub(Object.assign({}, s, { fechado: true })), it.stroke)); cont.cortar++; });
      } else if (it.stroke) {
        it.subs.forEach(s => { if (s.fechado) { saida.push(pc(dSub(s), it.stroke)); cont.cortar++; } else (abertos[it.stroke] = abertos[it.stroke] || []).push(s); });
      } else av('formas sem preenchimento e sem traço ignoradas');
    });
    const perto = (a, b) => Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3, fimDe = s => s.seg[s.seg.length - 1].slice(-2);
    Object.entries(abertos).forEach(([c, lista]) => {
      const usado = new Array(lista.length).fill(false);
      for (let i = 0; i < lista.length; i++) {
        if (usado[i]) continue; usado[i] = true; const s = { ini: lista[i].ini, seg: lista[i].seg.slice(), fechado: false };
        let achou = true;
        while (achou) { achou = false; const f = fimDe(s);
          for (let j = 0; j < lista.length; j++) if (!usado[j] && perto(lista[j].ini, f)) { usado[j] = true; s.seg = s.seg.concat(lista[j].seg); achou = true; break; } }
        if (perto(s.ini, fimDe(s))) { s.fechado = true; s.seg[s.seg.length - 1] = s.seg[s.seg.length - 1].slice(0, -2).concat(s.ini); }
        saida.push(pc(dSub(s), c)); if (s.fechado) cont.cortar++; else cont.abertos++;
      }
    });
    // gravações primeiro, cortes depois (ordem que o AutoLaser executa por camada de cor)
    const grav = saida.filter(s => s.includes('stroke="none"')), cort = saida.filter(s => !s.includes('stroke="none"'));
    const out = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${f3(Wmm)}mm" height="${f3(Hmm)}mm" viewBox="0 0 ${f3(Wmm)} ${f3(Hmm)}">\n` + grav.join('') + cort.join('') + '</svg>\n';
    return { svg: out, contagem: cont, avisos: Object.entries(aviso).map(([k, n]) => n > 1 ? `${k} (${n}×)` : k), larguraMm: Wmm, alturaMm: Hmm };
  }
  const API = { converter, lerCaminho, lerTransform };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Conversor = API;
})(typeof window !== 'undefined' ? window : globalThis);
