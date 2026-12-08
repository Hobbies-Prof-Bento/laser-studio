(function () {
  const C = window.Caixa; C.usarFonte(window.FONTE); C.usarLogo(window.LOGO);
  const $ = id => document.getElementById(id);
  $('versao').textContent = C.VERSAO;
  const CH = 'laserstudio.v07'; // chave mantida para não perder o que já foi digitado
  const fmt = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
  let tipo = localStorage.getItem(CH + '.tipo') || 'resistores'; if (!C.TIPOS[tipo]) tipo = 'resistores';
  let modo = 'caixa';
  // parâmetros por tipo (lembra o que foi digitado em cada um); migra a v0.2
  const antigo = JSON.parse(localStorage.getItem('laserstudio.caixa.v1') || 'null');
  const PS = JSON.parse(localStorage.getItem(CH + '.params') || '{}');
  Object.keys(C.TIPOS).forEach(k => { PS[k] = Object.assign(C.padrao(k), k === 'resistores' && antigo ? antigo : {}, PS[k] || {}); });
  let LOTE = localStorage.getItem(CH + '.lote') || localStorage.getItem('laserstudio.caixa.v1.lote') || '10k';
  const P = () => PS[tipo];
  const T = () => C.TIPOS[tipo];
  function salvar() { localStorage.setItem(CH + '.params', JSON.stringify(PS)); localStorage.setItem(CH + '.tipo', tipo); localStorage.setItem(CH + '.lote', LOTE); }
  const listaLote = () => LOTE.split(/[;,\n]+/).map(s => s.trim()).filter(Boolean);

  // ---------- formulário gerado a partir dos parâmetros do tipo ----------
  Object.entries(C.TIPOS).forEach(([k, t]) => { const o = document.createElement('option'); o.value = k; o.textContent = t.nome; $('tipo').appendChild(o); });
  function montarCampos() {
    $('tipo').value = tipo; $('descTipo').textContent = T().descricao;
    const grupos = {}; T().params.forEach(q => (grupos[q.grupo] = grupos[q.grupo] || []).push(q));
    const box = $('campos'); box.innerHTML = '';
    Object.entries(grupos).forEach(([g, qs]) => {
      const fs = document.createElement('fieldset'); fs.innerHTML = `<legend>${g}</legend>`;
      qs.forEach(q => {
        const lab = document.createElement('label'); let inp;
        if (q.tipo === 'bool') { lab.className = 'marca'; inp = document.createElement('input'); inp.type = 'checkbox'; lab.appendChild(inp); lab.append(' ' + q.rot); }
        else {
          lab.className = 'campo'; lab.append(q.rot + ' ');
          if (q.sup) { const s = document.createElement('span'); s.className = 'sup'; s.textContent = q.sup; lab.appendChild(s); }
          if (q.tipo === 'opc') { inp = document.createElement('select'); q.opcoes.forEach(o => { const op = document.createElement('option'); op.value = op.textContent = o; inp.appendChild(op); }); }
          else { inp = document.createElement('input'); inp.type = q.tipo === 'num' ? 'number' : 'text'; if (q.passo) inp.step = q.passo; }
          lab.appendChild(inp);
        }
        inp.id = 'p_' + q.k;
        inp.addEventListener(q.tipo === 'bool' || q.tipo === 'opc' ? 'change' : 'input', () => {
          if (q.tipo === 'bool') P()[q.k] = inp.checked;
          else if (q.tipo === 'num') { const v = parseFloat(inp.value); if (!isFinite(v)) return; P()[q.k] = v; }
          else P()[q.k] = inp.value;
          desenharLogo();
        });
        fs.appendChild(lab);
      });
      box.appendChild(fs);
    });
    $('campoLote').style.display = T().lotePorValor ? '' : 'none';
    preencher();
  }
  function preencher() {
    T().params.forEach(q => { const el = $('p_' + q.k); if (!el) return; if (q.tipo === 'bool') el.checked = !!P()[q.k]; else el.value = P()[q.k]; });
    $('lote').value = LOTE;
  }

  // ---------- desenho ----------
  let espera = null;
  function desenharLogo() { clearTimeout(espera); espera = setTimeout(desenhar, 120); }
  const MAT = () => materialAtual();
  function desenhar() {
    salvar();
    const em3d = modo === '3d';
    $('palco').style.display = em3d ? 'none' : ''; $('palco3d').style.display = em3d ? 'flex' : 'none';
    const opc = { colorido: $('colorido').checked, corGrav: '#5a3a1a', formato: 'plano', numeros: $('numeros').checked };
    let html = '', svgs = [];
    try {
      const m = C.modelo(tipo, P()), conf = C.conferir(m);
      if (modo === 'caixa') svgs = [C.arquivoUm(tipo, P(), opc)];
      else if (modo === 'lote') svgs = C.arquivosLote(tipo, P(), listaLote(), opc);
      else if (modo === 'teste') svgs = [C.arquivoTeste(tipo, P(), opc)];
      else { if (!vista) vista = Vista3D($('tela3d')); ajustarTela(); vista.definir(C.montagem3D(m)); }
      html = `<b>${T().nome}</b> · ${m.resumo}`;
      if (modo === 'lote') html += ` · ${T().lotePorValor ? listaLote().length : T().loteInterno ? (m.unidades || 1) : Math.round(P().quantidade || 1)} unidade(s) em ${svgs.length} chapa(s) de ${P().chapaL} × ${P().chapaA} mm`;
      if (modo === 'teste') html += ' · peça de teste: A+B = encaixe de dentes' + (tipo === 'resistores' ? ', tira = frestas' : tipo === 'gato' ? ', rasgos com folgas 0 a 0,3 + lingueta, amostras de friso' : tipo === 'medalhas' ? ', F1+F2+gravata = união dos módulos, furos de ímã com folgas, fresta da fita' : ', C+D = aba no furo, E1+E2 = meia-madeira');
      if (conf.ok === null) html += ` · <span class="sup">sem conferência 3D automática (${conf.msg})</span>`;
      else html += conf.ok ? ' · <span class="ok">encaixes conferidos em 3D</span>' : ` · <span class="erro">problema na montagem: ${conf.exemplos.join('; ')}</span>`;
      const e = estimativa(em3d ? 'caixa' : modo);
      if (e) html += `<br><span class="estim">Estimativa (${MAT().nome}, suposição): ${e.chapas} chapa(s), aproveitamento ${Math.round(e.aproveitamento * 100)}%, corte ${fmt(e.corte_mm / 1000)} m, tempo ≈ ${minutos(e.tempo_s)}` +
        (e.custo != null ? `, material ≈ R$ ${fmt(Math.round(e.custo * 100) / 100)} (proporcional à área) ou R$ ${fmt(e.custoChapasInteiras)} em chapas inteiras` : ', preço da chapa não informado') + '</span>';
    } catch (e) { html = '<span class="erro">' + e.message + '</span>'; }
    $('info').innerHTML = html;
    $('palco').innerHTML = svgs.map(s => s.replace(/^<\?xml[^>]*>\s*/, '')).join('');
  }
  const minutos = s => s < 90 ? Math.round(s) + ' s' : Math.round(s / 60) + ' min';
  function estimativa(m) { const mt = MAT(); return C.estimar(C.chapasDe(tipo, P(), m, listaLote()), P(), { vCorte: mt.vCorte, vGrav: mt.vGrav, intervalo: mt.intervalo, preco: mt.preco || 0 }); }
  let vista = null;
  function ajustarTela() { const cv = $('tela3d'), r = cv.parentElement.getBoundingClientRect(); cv.width = Math.max(300, Math.floor(r.width)); cv.height = Math.max(250, Math.floor(r.height - 40)); }
  window.addEventListener('resize', () => { if (modo === '3d' && vista) { ajustarTela(); vista.desenhar(); } });
  function baixar() {
    const formato = $('formato').value, ext = formato === 'dxf' ? 'dxf' : 'svg', p = P();
    const base = modo === 'teste' ? `teste_encaixe_${tipo}_mdf${p.mdf}_kerf${p.kerf}` : (tipo === 'resistores' ? (modo === 'lote' ? 'lote_caixas_resistores' : 'caixa_resistor_' + String(p.valor).replace(/[^\w,.-]/g, '')) : (modo === 'lote' ? 'lote_' : '') + tipo);
    const opc = { colorido: false, formato }; const md = modo === '3d' ? 'caixa' : modo;
    let arqs;
    try { arqs = md === 'caixa' ? [C.arquivoUm(tipo, p, opc)] : md === 'lote' ? C.arquivosLote(tipo, p, listaLote(), opc) : [C.arquivoTeste(tipo, p, opc)]; }
    catch (e) { alertaChat('Não consegui gerar: ' + e.message); return; }
    arqs.forEach((s, i) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([s], { type: ext === 'dxf' ? 'application/dxf' : 'image/svg+xml' }));
      a.download = `${base}${arqs.length > 1 ? '_chapa' + (i + 1) : ''}_${C.VERSAO}${formato === 'poligonos' ? '_so_retas' : formato === 'grupos' ? '_grupos' : ''}.${ext}`;
      document.body.appendChild(a); a.click(); a.remove();
    });
  }
  $('formato').value = localStorage.getItem(CH + '.formato') || 'plano';
  $('formato').addEventListener('change', () => localStorage.setItem(CH + '.formato', $('formato').value));
  $('tipo').addEventListener('change', () => { tipo = $('tipo').value; montarCampos(); listarGrav(); desenhar(); });
  $('lote').addEventListener('input', () => { LOTE = $('lote').value; desenharLogo(); });
  $('colorido').addEventListener('change', desenhar); $('numeros').addEventListener('change', desenhar);
  $('explodir').addEventListener('input', () => vista && vista.explodir(+$('explodir').value));
  $('v3frente').onclick = () => vista && vista.vista(0, 0.05); $('v3iso').onclick = () => vista && vista.vista(-0.6, 0.55); $('v3cima').onclick = () => vista && vista.vista(0, 1.5);
  $('baixar').addEventListener('click', baixar);
  $('restaurar').addEventListener('click', () => { PS[tipo] = C.padrao(tipo); preencher(); desenhar(); });
  document.querySelectorAll('#modos button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#modos button').forEach(x => x.classList.toggle('ativa', x === b)); modo = b.dataset.modo; desenhar();
  }));
  document.querySelectorAll('.abas button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.abas button').forEach(x => x.classList.toggle('ativa', x === b));
    document.querySelectorAll('.painel').forEach(p => p.classList.toggle('ativo', p.id === 'aba-' + b.dataset.aba));
  }));
  const modoPara = m => document.querySelector(`#modos button[data-modo="${m}"]`).click();

  // ---------- conversa guiada (sem IA: roteiro de perguntas, "ifs e elses") ----------
  const conv = $('conversa');
  function diz(txt, opcoes) {
    const d = document.createElement('div'); d.className = 'msg bot'; d.textContent = txt; conv.appendChild(d);
    if (opcoes && opcoes.length) {
      const o = document.createElement('div'); o.className = 'opcoes';
      opcoes.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => responder(t); o.appendChild(b); });
      conv.appendChild(o);
    }
    conv.scrollTop = conv.scrollHeight;
  }
  const alertaChat = t => { document.querySelector('.abas button[data-aba=chat]').click(); diz(t); };
  function eu(t) { const d = document.createElement('div'); d.className = 'msg eu'; d.textContent = t; conv.appendChild(d); conv.scrollTop = conv.scrollHeight; }
  const num = t => { const m = String(t).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const sim = t => /^(s|sim|ok|isso|pode|claro|quero|yes)\b/i.test(t.trim());
  const nao = t => /^(n|não|nao|no|nenhum|nada)\b/i.test(t.trim());

  // aceita a resposta para um parâmetro; devolve true se entendeu
  function aceitar(q, t) {
    const p = P();
    if (q.tipo === 'valor') {
      const o = C.lerValor(t); if (!(o > 0)) { diz('Não entendi esse valor. Tente algo como 10k, 4k7, 220 ou 1M.'); return false; }
      const fx = C.faixas(o); p[q.k] = t.trim();
      diz(`${C.rotulo(o)}: ${fx ? fx.cores.map(c => c[0]).join(', ') : 'sem código de cores'}.` + (fx && !fx.exato ? '\nAtenção: esse valor precisa de 3 dígitos (1%); a gravação mostra o código de 4 faixas mais próximo.' : ''));
      return true;
    }
    if (q.tipo === 'num') {
      const v = num(t); if (!(v >= q.min && v <= q.max)) { diz(`Preciso de um número entre ${fmt(q.min)} e ${fmt(q.max)}.`); return false; }
      p[q.k] = q.passo === 1 ? Math.round(v) : v; return true;
    }
    if (q.tipo === 'bool') { if (sim(t)) { p[q.k] = true; return true; } if (nao(t)) { p[q.k] = false; return true; } diz('Responda sim ou não.'); return false; }
    if (q.tipo === 'opc') {
      const o = q.opcoes.find(o => o.toLowerCase().startsWith(t.trim().toLowerCase().slice(0, 4))) || q.opcoes.find(o => t.toLowerCase().includes(o.split(' ')[0].toLowerCase()));
      if (!o) { diz('Escolha uma das opções.', q.opcoes); return false; } p[q.k] = o; return true;
    }
    if (q.tipo === 'texto') { p[q.k] = nao(t) ? '' : t.trim(); return true; }
    return false;
  }
  function perguntar(q) {
    const atual = P()[q.k], dica = q.tipo === 'bool' ? '' : `\nAgora está: ${atual === '' ? '(vazio)' : atual}`;
    const ops = q.tipo === 'bool' ? ['Sim', 'Não'] : q.tipo === 'opc' ? q.opcoes : q.tipo === 'texto' ? ['Nenhum'] : [String(atual)];
    diz(q.perg + dica + (q.sup === 'suposição' ? '\n(se não souber, aceite o valor atual: é uma suposição a confirmar)' : ''), ops);
  }
  // roteiro: tipo -> perguntas do tipo (as que têm "perg") -> kerf -> lote -> fim
  let roteiro = [], passo = 0;
  const passoTipo = {
    perg: () => diz('Que tipo de caixa vamos fazer?\n' + Object.values(C.TIPOS).map(t => `• ${t.nome}: ${t.descricao}`).join('\n'), Object.values(C.TIPOS).map(t => t.nome)),
    resp: t => {
      const k = Object.keys(C.TIPOS).find(k => C.TIPOS[k].nome.toLowerCase() === t.toLowerCase()) ||
        Object.keys(C.TIPOS).find(k => (C.TIPOS[k].nome + ' ' + k).toLowerCase().includes(t.toLowerCase().split(' ')[0]));
      if (!k) { diz('Não entendi. Escolha uma das opções.', Object.values(C.TIPOS).map(t => t.nome)); return false; }
      tipo = k; montarCampos(); modoPara('caixa'); montarRoteiro(); return true;
    }
  };
  const passoKerf = {
    perg: () => diz(`Já cortou a peça de teste de encaixe? Como ficou?\nKerf atual: ${P().kerf} mm`, ['Ainda não cortei', 'Ficou justo, bom', 'Ficou frouxo', 'Não entrou']),
    resp: t => {
      const p = P();
      if (/ainda|não cortei|nao cortei/i.test(t)) { diz('Então corte primeiro a "Peça de teste" (botão em cima da prévia) e depois me conte como ficou.'); return true; }
      if (/frouxo|folgad|solto/i.test(t)) { p.kerf = Math.round((p.kerf + 0.05) * 100) / 100; diz(`Aumentei o kerf para ${p.kerf} mm (dentes mais largos). Corte o teste de novo para conferir.`); return true; }
      if (/não entrou|nao entrou|apertad|duro/i.test(t)) { p.kerf = Math.max(0, Math.round((p.kerf - 0.05) * 100) / 100); diz(`Diminuí o kerf para ${p.kerf} mm (dentes mais estreitos). Corte o teste de novo para conferir.`); return true; }
      if (/justo|bom|ok|certo/i.test(t)) { diz('Ótimo, mantenho o kerf.'); return true; }
      const v = num(t); if (v >= 0 && v <= 1) { p.kerf = v; diz(`Kerf = ${v} mm.`); return true; }
      diz('Responda com uma das opções, ou digite o kerf em mm.'); return false;
    }
  };
  const passoLote = {
    pular: () => T().loteInterno,
    perg: () => T().lotePorValor
      ? diz('Quer só esta caixa ou um lote de vários valores na chapa? Para lote, digite os valores separados por vírgula (ex.: 10k, 1k, 220).', ['Só esta caixa'])
      : diz('Quantas unidades? (1 = só esta; mais de 1 = lote arrumado nas chapas)', ['1', '2', '4']),
    resp: t => {
      if (T().lotePorValor) {
        if (/só|so esta|uma/i.test(t)) { modoPara('caixa'); return true; }
        const l = t.split(/[;,\n]+/).map(s => s.trim()).filter(Boolean), ruins = l.filter(v => !(C.lerValor(v) > 0));
        if (!l.length || ruins.length) { diz('Não entendi: ' + ruins.join(', ') + '. Separe os valores por vírgula.'); return false; }
        LOTE = l.join(', '); modoPara('lote'); return true;
      }
      const v = Math.round(num(t)); if (!(v >= 1 && v <= 100)) { diz('Diga um número de 1 a 100.'); return false; }
      P().quantidade = v; modoPara(v > 1 ? 'lote' : 'caixa'); return true;
    }
  };
  function montarRoteiro() {
    const qs = T().params.filter(q => q.perg).map(q => ({ q, perg: () => perguntar(q), resp: t => aceitar(q, t) }));
    roteiro = [passoTipo].concat(qs, [passoKerf, passoLote]);
  }
  function fim() {
    let r = ''; try { r = C.modelo(tipo, P()).resumo; } catch (e) { r = e.message; }
    diz(`Pronto! ${T().nome}: ${r}.\nClique em "Baixar arquivo de corte" (padrão: SVG plano, abre no AutoLaser). Preto = gravar, vermelho = cortar; corte os furos antes do contorno. Monte com a face gravada para fora.\nPara mudar algo, digite por exemplo "altura 80", "mdf 2,8", "kerf 0,2", "tipo gaveteiro", ou "recomeçar".`, ['Recomeçar']);
  }
  function proximo() { preencher(); desenhar(); while (passo < roteiro.length && roteiro[passo].pular && roteiro[passo].pular()) passo++; if (passo < roteiro.length) roteiro[passo].perg(); else fim(); }
  // atalhos: "<parâmetro> <valor>" (pelo nome interno ou pelo começo do rótulo) e "tipo <nome>"
  function atalho(t) {
    const m = t.match(/^(\S+)\s+(.+)$/); if (!m) return false;
    const w = m[1].toLowerCase();
    if (w === 'tipo') { if (passoTipo.resp(m[2])) { passo = 1; diz('Trocado para ' + T().nome + '.'); proximo(); } return true; }
    if (w === 'lote' && T().lotePorValor) { if (passoLote.resp(m[2])) { diz('Feito.'); preencher(); desenhar(); } return true; }
    if (w === 'material') { const mm = MATS.find(x => x.nome.toLowerCase().includes(m[2].toLowerCase().split(' ')[0])); if (mm) usarMaterial(mm), diz('Material: ' + mm.nome + '.'); else diz('Materiais: ' + MATS.map(x => x.nome).join(', ') + '.'); return true; }
    if (w === 'kerf') { if (passoKerf.resp(m[2])) { preencher(); desenhar(); } return true; }
    const q = T().params.find(q => q.k.toLowerCase() === w) || T().params.find(q => q.k.toLowerCase().startsWith(w)) || T().params.find(q => q.rot.toLowerCase().startsWith(w));
    if (!q || w.length < 3) return false;
    if (aceitar(q, m[2])) { diz(`Feito: ${q.rot} = ${P()[q.k]}.`); preencher(); desenhar(); }
    return true;
  }
  function responder(t) {
    t = String(t).trim(); if (!t) return; eu(t);
    if (/^(recome[cç]ar|reiniciar|do zero)/i.test(t)) { passo = 0; montarRoteiro(); proximo(); return; }
    if (/^(3d|vista 3d|ver 3d)$/i.test(t)) { modoPara('3d'); diz('Vista 3D aberta: arraste para girar, use "Explodir" para separar as peças.'); return; }
    if (/^manual/i.test(t)) { gerarManual(); diz('Manual aberto em outra aba (se o navegador bloquear, ele é baixado).'); return; }
    if (/^(estimativa|tempo|custo)/i.test(t)) { const e = estimativa('caixa'); diz(`${e.chapas} chapa(s), tempo ≈ ${minutos(e.tempo_s)}, corte ${fmt(e.corte_mm / 1000)} m (velocidades do material ${MAT().nome}: suposição).`); return; }
    if (/^(ajuda|help|\?)$/i.test(t)) { diz('Responda as perguntas, ou use atalhos a qualquer momento: "tipo gaveteiro", "altura 80", "largura 120", "mdf 2,8", "kerf 0,2", "gavetas 4", "lote 10k, 1k" (resistores), "material acrílico", "3d", "manual", "estimativa", "recomeçar". Tudo também pode ser mudado na aba Medidas.'); return; }
    const livre = passo < roteiro.length && roteiro[passo].q && (roteiro[passo].q.tipo === 'texto' || roteiro[passo].q.tipo === 'valor');
    if (!livre && atalho(t)) return;
    if (passo < roteiro.length) { if (roteiro[passo].resp(t)) passo++; else return; }
    else { diz('Não entendi. Digite "ajuda" para ver os atalhos.'); return; }
    proximo();
  }
  $('formChat').addEventListener('submit', e => { e.preventDefault(); responder($('entrada').value); $('entrada').value = ''; });


  // ---------- materiais (biblioteca guardada no navegador; valores iniciais são suposições) ----------
  const MAT_PADRAO = [
    { id: 'mdf3', nome: 'MDF 3 mm', mdf: 3.0, kerf: 0.15, vCorte: 10, vGrav: 300, intervalo: 0.1, preco: 0, chapaL: 600, chapaA: 400, sup: true },
    { id: 'acr2', nome: 'Acrílico preto 2 mm', mdf: 2.0, kerf: 0.1, vCorte: 15, vGrav: 300, intervalo: 0.1, preco: 0, chapaL: 600, chapaA: 400, sup: true },
    { id: 'mad2', nome: 'Lâmina de madeira 2 mm', mdf: 2.0, kerf: 0.1, vCorte: 15, vGrav: 300, intervalo: 0.1, preco: 0, chapaL: 600, chapaA: 400, sup: true }];
  const CAMPOS_MAT = [['nome', 'Nome', 'text'], ['mdf', 'Espessura (mm)', 'number'], ['kerf', 'Kerf (mm)', 'number'], ['vCorte', 'Velocidade de corte (mm/s)', 'number'],
    ['vGrav', 'Velocidade de gravação (mm/s)', 'number'], ['intervalo', 'Intervalo de linhas da gravação (mm)', 'number'], ['preco', 'Preço da chapa inteira (R$)', 'number'],
    ['chapaL', 'Chapa: largura (mm)', 'number'], ['chapaA', 'Chapa: altura (mm)', 'number']];
  let MATS = JSON.parse(localStorage.getItem('laserstudio.materiais') || 'null') || MAT_PADRAO.map(m => Object.assign({}, m));
  let matId = localStorage.getItem('laserstudio.material') || 'mdf3';
  function materialAtual() { return MATS.find(m => m.id === matId) || MATS[0] || MAT_PADRAO[0]; }
  const salvarMats = () => { localStorage.setItem('laserstudio.materiais', JSON.stringify(MATS)); localStorage.setItem('laserstudio.material', matId); };
  function montarMat() {
    $('mSel').innerHTML = MATS.map(m => `<option value="${m.id}">${m.nome}</option>`).join(''); $('mSel').value = materialAtual().id;
    const m = materialAtual();
    $('mCampos').innerHTML = CAMPOS_MAT.map(([k, r, t]) => `<label class="campo">${r}${m.sup && k !== 'nome' && k !== 'chapaL' && k !== 'chapaA' ? ' <span class="sup">suposição</span>' : ''} <input type="${t}" id="m_${k}" step="any" value="${m[k]}"></label>`).join('');
  }
  function lerMat() { const m = materialAtual(); CAMPOS_MAT.forEach(([k, , t]) => { const v = $('m_' + k).value; m[k] = t === 'number' ? (parseFloat(String(v).replace(',', '.')) || 0) : v; }); m.sup = false; }
  function usarMaterial(m) {
    matId = m.id; salvarMats();
    Object.keys(PS).forEach(k => { PS[k].mdf = m.mdf; PS[k].kerf = m.kerf; PS[k].chapaL = m.chapaL; PS[k].chapaA = m.chapaA; });
    montarMat(); preencher(); desenhar();
  }
  $('mSel').onchange = () => { matId = $('mSel').value; salvarMats(); montarMat(); desenhar(); };
  $('mUsar').onclick = () => { lerMat(); salvarMats(); usarMaterial(materialAtual()); diz(`Material: ${materialAtual().nome} (espessura ${materialAtual().mdf} mm, kerf ${materialAtual().kerf} mm) aplicado a todos os tipos.`); };
  $('mSalvar').onclick = () => { lerMat(); salvarMats(); montarMat(); desenhar(); };
  $('mNovo').onclick = () => { const m = Object.assign({}, materialAtual(), { id: 'm' + Date.now(), nome: 'Novo material', sup: false }); MATS.push(m); matId = m.id; salvarMats(); montarMat(); };
  $('mApagar').onclick = () => { if (MATS.length < 2) return; MATS = MATS.filter(m => m.id !== matId); matId = MATS[0].id; salvarMats(); montarMat(); desenhar(); };

  // ---------- projetos salvos ----------
  let PROJ = JSON.parse(localStorage.getItem('laserstudio.projetos') || '[]');
  const salvarProj = () => localStorage.setItem('laserstudio.projetos', JSON.stringify(PROJ));
  function listarProj() {
    $('pjLista').innerHTML = ''; PROJ.forEach((pj, i) => {
      const li = document.createElement('li'); li.innerHTML = `<span title="${pj.data}">${pj.nome} <small class="nota">(${C.TIPOS[pj.tipo] ? C.TIPOS[pj.tipo].nome : pj.tipo})</small></span>`;
      const ab = document.createElement('button'); ab.textContent = 'Abrir'; ab.onclick = () => abrirProj(pj);
      const ap = document.createElement('button'); ap.textContent = '×'; ap.title = 'Apagar'; ap.onclick = () => { PROJ.splice(i, 1); salvarProj(); listarProj(); };
      li.append(ab, ap); $('pjLista').appendChild(li);
    });
    if (!PROJ.length) $('pjLista').innerHTML = '<li><span class="nota">Nenhum projeto salvo ainda.</span></li>';
  }
  function abrirProj(pj) {
    if (!C.TIPOS[pj.tipo]) return; tipo = pj.tipo; PS[tipo] = Object.assign(C.padrao(tipo), pj.params); if (pj.lote) LOTE = pj.lote;
    if (pj.material && MATS.find(m => m.id === pj.material)) matId = pj.material; salvarMats(); montarMat();
    montarCampos(); listarGrav(); desenhar(); diz(`Projeto "${pj.nome}" aberto.`);
  }
  $('pjSalvar').onclick = () => {
    const nome = $('pjNome').value.trim() || `${T().nome} ${new Date().toLocaleDateString('pt-BR')}`;
    const pj = { nome, tipo, params: JSON.parse(JSON.stringify(P())), lote: LOTE, material: matId, versao: C.VERSAO, data: new Date().toISOString() };
    const i = PROJ.findIndex(x => x.nome === nome); if (i >= 0) PROJ[i] = pj; else PROJ.push(pj);
    try { salvarProj(); } catch (e) { alertaChat('Não coube no armazenamento do navegador (imagens grandes ocupam muito). Exporte em JSON.'); }
    $('pjNome').value = ''; listarProj();
  };
  const baixarTexto = (nome, txt, tipoMime) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipoMime })); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); };
  $('pjExportar').onclick = () => baixarTexto(`laser-studio-projetos_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ projetos: PROJ, materiais: MATS }, null, 1), 'application/json');
  $('pjImportar').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { const o = JSON.parse(await f.text()); (o.projetos || []).forEach(pj => { const i = PROJ.findIndex(x => x.nome === pj.nome); if (i >= 0) PROJ[i] = pj; else PROJ.push(pj); });
      (o.materiais || []).forEach(m => { if (!MATS.find(x => x.id === m.id)) MATS.push(m); }); salvarProj(); salvarMats(); listarProj(); montarMat(); diz(`Importado: ${(o.projetos || []).length} projeto(s).`); }
    catch (e) { alertaChat('Arquivo JSON inválido: ' + e.message); }
    ev.target.value = '';
  };

  // ---------- gravações extras ----------
  let imgAtual = null; // {w, h, bits}
  function listarGrav() {
    let nomes = []; try { nomes = C.nomesPecas(tipo, P()); } catch (e) {}
    $('gPeca').innerHTML = nomes.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
    const l = P().gravExtras || []; $('gLista').innerHTML = '';
    l.forEach((e, i) => {
      const li = document.createElement('li');
      const desc = e.tipo === 'imagem' ? `imagem ${e.conteudo.w}×${e.conteudo.h} pontos` : (e.tipo === 'qr' ? 'QR: ' : '') + String(e.conteudo).replace(/\n/g, ' / ');
      li.innerHTML = `<span>peça ${e.peca} · ${desc} · ${e.tamanho} mm em (${e.x}%, ${e.y}%)${e.rot ? ' · ' + e.rot + '°' : ''}</span>`;
      const ap = document.createElement('button'); ap.textContent = '×'; ap.onclick = () => { l.splice(i, 1); listarGrav(); desenhar(); }; li.appendChild(ap); $('gLista').appendChild(li);
    });
    if (!l.length) $('gLista').innerHTML = '<li><span class="nota">Nenhuma gravação extra.</span></li>';
  }
  $('gTipo').onchange = () => { const im = $('gTipo').value === 'imagem'; $('gImagemBox').style.display = im ? '' : 'none'; $('gTextoBox').style.display = im ? 'none' : ''; if ($('gTipo').value === 'qr') $('gTam').value = 25; };
  let imgFonte = null;
  $('gArquivo').onchange = ev => { const f = ev.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { imgFonte = im; pontilhar(); }; im.src = URL.createObjectURL(f); };
  ['gPontos', 'gBrilho', 'gInverter'].forEach(id => $(id).addEventListener('input', () => imgFonte && pontilhar()));
  // Floyd–Steinberg: 1 = ponto gravado (escuro)
  function pontilhar() {
    const w = Math.max(10, Math.min(300, Math.round(+$('gPontos').value || 120))), h = Math.max(1, Math.round(w * imgFonte.height / imgFonte.width));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(imgFonte, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h), br = (+$('gBrilho').value || 0) * 1.28, inv = $('gInverter').checked;
    for (let i = 0; i < w * h; i++) { let v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; v = v * d[i * 4 + 3] / 255 + 255 * (1 - d[i * 4 + 3] / 255); v += br; g[i] = inv ? 255 - v : v; }
    let bits = '';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, old = g[i], nv = old < 128 ? 0 : 255, err = old - nv; bits += nv === 0 ? '1' : '0';
      if (x + 1 < w) g[i + 1] += err * 7 / 16; if (y + 1 < h) { if (x > 0) g[i + w - 1] += err * 3 / 16; g[i + w] += err * 5 / 16; if (x + 1 < w) g[i + w + 1] += err / 16; }
    }
    imgAtual = { w, h, bits };
    const pv = $('gPrevia'); pv.width = w; pv.height = h; const pc = pv.getContext('2d'), id = pc.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const c = bits[i] === '1' ? 0 : 255; id.data.set([c, c, c, 255], i * 4); }
    pc.putImageData(id, 0, 0); pv.style.display = 'block'; pv.style.width = '100%'; $('gPng').style.display = '';
  }
  $('gPng').onclick = () => { const a = document.createElement('a'); a.href = $('gPrevia').toDataURL('image/png'); a.download = 'imagem_pontilhada.png'; a.click(); };
  $('gAdd').onclick = () => {
    const tp = $('gTipo').value, e = { peca: +$('gPeca').value || 1, tipo: tp, x: +$('gX').value, y: +$('gY').value, tamanho: +$('gTam').value, rot: +$('gRot').value || 0, espelhar: $('gEspelhar').checked };
    if (tp === 'imagem') { if (!imgAtual) { alertaChat('Escolha uma imagem primeiro (aba Gravar).'); return; } e.conteudo = imgAtual; }
    else { e.conteudo = $('gConteudo').value; if (!e.conteudo.trim()) { alertaChat('Digite o texto ou o endereço do QR code.'); return; } }
    (P().gravExtras = P().gravExtras || []).push(e); listarGrav(); desenhar();
  };
  // fonte do usuário (opentype.js); guardada em base64 no navegador
  function carregarFonte(buf, nome) {
    try { const f = opentype.parse(buf); C.usarFonteExtra(f); $('fonteAtual').textContent = 'Fonte atual: ' + nome; return true; }
    catch (e) { alertaChat('Não consegui ler a fonte: ' + e.message); return false; }
  }
  const b64 = buf => { let s = '', b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
  $('fonteArq').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return; const buf = await f.arrayBuffer();
    if (carregarFonte(buf, f.name)) { try { localStorage.setItem('laserstudio.fonte', JSON.stringify({ nome: f.name, dados: b64(buf) })); } catch (e) { alertaChat('Fonte carregada, mas é grande demais para ficar guardada: vai precisar escolher de novo ao reabrir.'); } desenhar(); }
  };
  $('fontePadrao').onclick = () => { C.usarFonteExtra(null); localStorage.removeItem('laserstudio.fonte'); $('fonteAtual').textContent = 'Fonte atual: DejaVu Sans Bold (embutida)'; desenhar(); };
  (() => { const fo = JSON.parse(localStorage.getItem('laserstudio.fonte') || 'null'); if (fo) carregarFonte(deB64(fo.dados), fo.nome); else $('fonteAtual').textContent = 'Fonte atual: DejaVu Sans Bold (embutida)'; })();

  // ---------- conversor de SVG ----------
  $('cvArq').onchange = async ev => {
    for (const f of ev.target.files) {
      const li = document.createElement('li');
      try {
        const r = Conversor.converter(await f.text()), nome = f.name.replace(/\.svg$/i, '') + '_autolaser.svg';
        const ex = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
        li.innerHTML = `<span title="${ex(r.avisos.join('\n'))}">${ex(nome)}: ${r.contagem.gravar} gravação, ${r.contagem.cortar + r.contagem.abertos} corte${r.avisos.length ? ' · <b class="sup">' + ex(r.avisos.join('; ')) + '</b>' : ''}</span>`;
        const b = document.createElement('button'); b.textContent = 'Baixar'; b.onclick = () => baixarTexto(nome, r.svg, 'image/svg+xml');
        const v = document.createElement('button'); v.textContent = 'Ver'; v.onclick = () => { if (modo === '3d') modoPara('caixa'); $('palco').innerHTML = r.svg.replace(/^<\?xml[^>]*>\s*/, ''); $('info').textContent = 'Prévia do arquivo convertido: ' + nome; };
        li.append(v, b);
      } catch (e) { li.innerHTML = `<span class="sup">${f.name}: ${e.message}</span>`; }
      $('cvLista').appendChild(li);
    }
    ev.target.value = '';
  };

  // ---------- manual de montagem (página para imprimir) ----------
  function gerarManual() {
    let m, conf, chapas, e;
    try { m = C.modelo(tipo, P()); conf = C.conferir(m); const md = modo === 'lote' ? 'lote' : 'caixa'; chapas = C.chapasDe(tipo, P(), md, listaLote()); e = estimativa(md); }
    catch (er) { alertaChat('Não consegui gerar o manual: ' + er.message); return; }
    const pecas = C.pecasPlanas(m, P().kerf), mapas = C.svgChapas(chapas, P(), { colorido: true, corGrav: '#5a3a1a', numeros: true }).map(s => s.replace(/^<\?xml[^>]*>\s*/, ''));
    const v = vista || Vista3D($('tela3d')); vista = v; const cv = $('tela3d'), wv = cv.width, hv = cv.height; cv.width = 800; cv.height = 560;
    v.definir(C.montagem3D(m)); v.vista(-0.6, 0.55); v.explodir(0); const f1 = v.foto(); v.explodir(0.6); const f2 = v.foto(); v.explodir(+$('explodir').value || 0);
    cv.width = wv; cv.height = hv; if (modo === '3d') v.desenhar();
    const idx = {}; pecas.forEach(pc => { if (!(pc.nome in idx)) idx[pc.nome] = pc.num; });
    const passo = t => t.replace(/\{([^}]+)\}/g, (_, n) => idx[n] ? `<b>nº ${idx[n]}</b> (${n.replace(/_/g, ' ')})` : n.replace(/_/g, ' '));
    const mt = MAT(), p = P(), esc = s => String(s).replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Manual · ${esc(T().nome)}</title><style>
      body{font:13px/1.5 system-ui,Segoe UI,sans-serif;color:#222;max-width:900px;margin:20px auto;padding:0 16px} h1{margin:0 0 4px} h2{border-bottom:2px solid #f2a900;padding-bottom:2px;margin-top:22px}
      table{border-collapse:collapse;width:100%} td,th{border:1px solid #ddd;padding:3px 6px;text-align:left} th{background:#f6f3ee}
      .fotos{display:flex;gap:10px} .fotos img{width:50%;border:1px solid #ddd} svg{width:100%;height:auto;background:#e8cfa4;margin-bottom:10px} svg path[stroke]{stroke-width:.35}
      .sup{color:#b35c00} ol li{margin:4px 0} @media print{button{display:none} h2{break-after:avoid} svg,.fotos{break-inside:avoid}}</style></head><body>
      <button onclick="print()" style="float:right;padding:8px 14px">Imprimir / salvar PDF</button>
      <h1>${esc(T().nome)}</h1><div>Laser Studio MetaBee ${C.VERSAO} · ${new Date().toLocaleString('pt-BR')}</div>
      <h2>Resumo</h2><p>${esc(m.resumo)}.<br>Material: ${esc(mt.nome)} · espessura ${p.mdf} mm · kerf ${p.kerf} mm · chapa ${p.chapaL} × ${p.chapaA} mm.<br>
      ${conf.ok === null ? 'Conferência 3D: não automática (' + esc(conf.msg) + ').' : conf.ok ? 'Encaixes conferidos em 3D (sem sobreposição nem buracos).' : '<b class="sup">Atenção: problema de montagem: ' + esc(conf.exemplos.join('; ')) + '</b>'}</p>
      <p><b>Estimativa</b> <span class="sup">(velocidades e preço são suposições a confirmar)</span>: ${e.chapas} chapa(s), aproveitamento ${Math.round(e.aproveitamento * 100)}%, corte ${fmt(e.corte_mm / 1000)} m, gravação ${fmt(Math.round(e.grav_mm2 / 100) / 100)} cm², tempo ≈ ${minutos(e.tempo_s)} (corte ${minutos(e.tCorte_s)}, gravação ${minutos(e.tGrav_s)})${e.custo != null && mt.preco ? `, material ≈ R$ ${fmt(Math.round(e.custo * 100) / 100)}` : ''}.</p>
      <h2>Vista 3D</h2><div class="fotos"><img src="${f1}" alt="montada"><img src="${f2}" alt="explodida"></div>
      <h2>Peças</h2><table><tr><th>Nº</th><th>Peça</th><th>Tamanho (mm)</th></tr>${pecas.map(pc => `<tr><td>${pc.num}</td><td>${esc(pc.nome.replace(/_/g, ' '))}</td><td>${fmt(pc.w)} × ${fmt(pc.h)}</td></tr>`).join('')}</table>
      <h2>Mapa da chapa</h2><p>Vermelho = cortar (furos antes do contorno), marrom = gravar. Os números azuis só aparecem aqui, não no arquivo de corte.</p>${mapas.join('')}
      <h2>Montagem</h2><ol>${(T().passos || []).map(t => `<li>${passo(esc(t))}</li>`).join('')}<li>Monte com a face gravada para fora.</li></ol>
      </body></html>`;
    const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); } else baixarTexto(`manual_${tipo}_${C.VERSAO}.html`, html, 'text/html');
    return html;
  }
  $('manual').onclick = gerarManual;
  window.LaserStudio = { gerarManual, desenhar };

  montarMat(); listarProj(); listarGrav();
  montarCampos(); montarRoteiro(); desenhar();
  diz('Olá! Eu monto peças para cortar no laser: caixas (resistores, simples, divisórias, gaveteiro, dobradiça, hexagonal), expositor de balcão, engrenagens e polias, etiquetas e chaveiros. Vou te fazendo perguntas; a prévia ao lado muda na hora. Digite "ajuda" para ver os atalhos.');
  proximo();
})();
