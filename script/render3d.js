/* Laser Studio MetaBee — vista 3D simples em <canvas> (sem bibliotecas).
   Desenha as peças de Caixa.montagem3D(): faces da frente/trás + bordas, ordenadas por profundidade (pintor).
   Arrastar = girar, roda do mouse = zoom, "explodir" afasta as peças do centro. */
(function (root) {
  'use strict';
  function Vista3D(canvas) {
    const ctx = canvas.getContext('2d');
    let pecas = [], yaw = -0.6, pitch = 0.55, zoom = 1, explodir = 0, numeros = true, centro = [0, 0, 0], raio = 100, destaque = 0;
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const media = pts => { const m = [0, 0, 0]; pts.forEach(p => { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; }); return m.map(v => v / (pts.length || 1)); };
    function definir(lista) {
      pecas = lista.map(p => {
        const todos = [].concat(...p.frente, ...p.tras, ...(p.quads || []));
        return Object.assign({}, p, { c: media(todos) });
      });
      const todos = [].concat(...pecas.map(p => [].concat(...p.frente, ...p.tras, ...(p.quads || []))));
      if (!todos.length) { desenhar(); return; }
      const mn = [0, 1, 2].map(i => Math.min(...todos.map(q => q[i]))), mx = [0, 1, 2].map(i => Math.max(...todos.map(q => q[i])));
      centro = mn.map((v, i) => (v + mx[i]) / 2); raio = Math.max(10, Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2);
      desenhar();
    }
    // câmera: z para cima; yaw gira em torno de z, pitch inclina
    function proj(p) {
      const x = p[0] - centro[0], y = p[1] - centro[1], z = p[2] - centro[2];
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;            // gira em z
      const yv = y1 * cp - z * sp, zv = y1 * sp + z * cp;          // inclina
      const s = Math.min(canvas.width, canvas.height) / (2.6 * raio * (1 + explodir * 0.9)) * zoom;
      return [canvas.width / 2 + x1 * s, canvas.height / 2 - zv * s, yv]; // yv = profundidade (maior = mais longe)
    }
    function desenhar() {
      const W = canvas.width, H = canvas.height; ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#f3efe8'; ctx.fillRect(0, 0, W, H);
      const faces = [], luz = norm([-0.4, -0.6, 0.9]);
      pecas.forEach((p, ip) => {
        const desl = sub(p.c, centro).map(v => v * explodir * 1.2), mv = q => [q[0] + desl[0], q[1] + desl[1], q[2] + desl[2]];
        const base = ip + 1 === destaque ? [242, 169, 0] : [214, 178, 128];
        const add = (loops3, tipo) => {
          const pr = loops3.map(l => l.map(q => proj(mv(q)))); if (!pr.length || pr[0].length < 3) return;
          const l0 = loops3[0], n = norm(cruz(sub(l0[1], l0[0]), sub(l0[2], l0[0])));
          const prof = pr[0].reduce((s, q) => s + q[2], 0) / pr[0].length;
          faces.push({ pr, n, prof, base, tipo });
        };
        if (p.frente.length) { add(p.frente, 'face'); add(p.tras, 'face');
          p.frente.forEach((l, k) => { const t = p.tras[k]; for (let i = 0; i < l.length; i++) { const j = (i + 1) % l.length; add([[l[i], l[j], t[j], t[i]]], 'borda'); } }); }
        (p.quads || []).forEach(q => add([q], 'face'));
        p._lbl = proj(mv(p.c));
      });
      faces.sort((a, b) => b.prof - a.prof);
      faces.forEach(f => {
        const d = Math.abs(f.n[0] * luz[0] + f.n[1] * luz[1] + f.n[2] * luz[2]), k = 0.55 + 0.45 * d, esc = f.tipo === 'borda' ? 0.78 : 1;
        ctx.beginPath(); f.pr.forEach(l => { l.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); });
        ctx.fillStyle = `rgb(${f.base.map(c => Math.round(c * k * esc)).join(',')})`; ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = f.tipo === 'borda' ? 0.4 : 0.8; ctx.stroke();
      });
      if (numeros) pecas.forEach((p, i) => {
        if (!p._lbl) return; const [x, y] = p._lbl; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fillStyle = 'rgba(28,109,208,.9)'; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(p.num), x, y + 0.5);
      });
    }
    // interação
    let arrasto = null;
    canvas.addEventListener('pointerdown', e => { arrasto = [e.clientX, e.clientY, yaw, pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!arrasto) return; yaw = arrasto[2] + (e.clientX - arrasto[0]) * 0.01; pitch = Math.max(-1.5, Math.min(1.5, arrasto[3] + (e.clientY - arrasto[1]) * 0.01)); desenhar(); });
    canvas.addEventListener('pointerup', () => { arrasto = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.3, Math.min(6, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); desenhar(); }, { passive: false });
    return {
      definir, desenhar,
      explodir: v => { explodir = v; desenhar(); }, numeros: v => { numeros = v; desenhar(); }, destacar: n => { destaque = n; desenhar(); },
      vista: (y, p) => { yaw = y; pitch = p; zoom = 1; desenhar(); },
      foto: () => canvas.toDataURL('image/png')
    };
  }
  root.Vista3D = Vista3D;
})(typeof window !== 'undefined' ? window : globalThis);
