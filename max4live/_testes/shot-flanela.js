// Renderiza (mgraphics -> Canvas2D) a faixa e a janela da FLANELA a partir dos arquivos do BUILD.
// node shot-flanela.js <pasta do build Flanela-x.y.z> <saida>   (PUPPETEER=<caminho do puppeteer>, CHROME opcional)
const fs = require('fs'), path = require('path');
const puppeteer = require(process.env.PUPPETEER || 'puppeteer');
const B = process.argv[2] + '/';
const out = process.argv[3] || require('os').tmpdir() + '/shots-flanela'; fs.mkdirSync(out, { recursive: true });
const mask = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0];
let id = 500;
const cl = (o) => Object.assign({ id: id++, name: 'clip', sessao: 0, tipo: 'audio', st: 'ok', tst: 'ok', sc0: 0.95, clar: 0.9, quadros: 20, sug: 0, forte: 'C' }, o);
const tracks = [
  { id: 1, name: '01 KICK', color: 0xff8a3d, excl: 'nome (kick)', clips: [cl({}), cl({})] },
  { id: 2, name: 'DRUMS', color: 0xf5c451, excl: 'Drum Rack', clips: [cl({ tipo: 'midi' })] },
  { id: 3, name: '03 HATS', color: 0xe6e1f5, excl: 'nome (hat)', clips: [cl({})] },
  { id: 4, name: '04 BASS 808', color: 0x45a6ff, excl: '', clips: [cl({ name: 'bass verso', tipo: 'midi', nTot: 64, nFora: 0 }), cl({ name: 'bass refrão', tipo: 'midi', st: 'fora', nTot: 48, nFora: 4, foraNotas: 'E B' })] },
  { id: 5, name: '05 LEAD ACID', color: 0xc9b0ff, excl: '', clips: [cl({ name: 'acid A', tipo: 'midi', st: 'fora', nTot: 120, nFora: 3, foraNotas: 'F#' }), cl({ name: 'acid B', tipo: 'midi', nTot: 96, nFora: 0, sessao: 2 })] },
  { id: 6, name: '06 PAD', color: 0x4fd1c5, excl: '', clips: [cl({ name: 'pad Dm 120bpm.wav', st: 'fora', sc0: 0.59, sug: -2, scB: 0.97, forte: 'A' }), cl({ name: 'pad final', sc0: 0.93 })] },
  { id: 7, name: '07 CHORDS', color: 0xc9b0ff, excl: '', clips: [cl({ name: 'chords loop.wav', tst: 'off', sc0: 0.98 })] },
  { id: 8, name: '08 VOX LEAD', color: 0xff7fb5, excl: '', clips: [cl({ name: 'vox verso 1', sc0: 0.96, forte: 'G' }), cl({ name: 'vox refrão', sc0: 0.91, forte: 'C' }), cl({ name: 'vox ad lib', st: 'incerto', sc0: 0.76, sug: 0, clar: 0.31, forte: 'F' })] },
  { id: 9, name: '09 VOX CHOP', color: 0xff7fb5, excl: '', clips: [cl({ name: 'chop 2x', tst: 'x2', bpmArq: 256, sc0: 0.94 }), cl({ name: 'chop up', st: 'fora', sc0: 0.62, sug: 3, scB: 0.93, tst: 'off', forte: 'E' })] },
  { id: 10, name: '10 ARP', color: 0xc9b0ff, excl: '', clips: [cl({ name: 'arp', tipo: 'midi', nTot: 256, nFora: 0 })] },
  { id: 11, name: '11 FX RISER', color: 0xc4e86b, excl: 'nome (riser)', clips: [cl({}), cl({})] },
  { id: 12, name: '12 GTR LIMPA', color: 0x7aa7ff, excl: '', clips: [cl({ name: 'gtr dedilhado', sc0: 0.9 }), cl({ name: 'gtr ruído', st: 'semtom', clar: 0.12 })] },
];
const data = { versao: '0.1.0', escala: { root: 0, nome: 'Minor', iv: [0, 2, 3, 5, 7, 8, 10], on: 1, tempo: 128, lido: 1, mask, texto: 'C Minor' }, tracks, cfg: { tempo: 1 } };
const LIC_OK = JSON.stringify({ ok: 1, ocupado: 0, email: 'teste', token: '', msg: '', ate: 0 });

(async () => {
  const br = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'], executablePath: process.env.CHROME });
  const p = await br.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  async function tela(arq, W, H, store, passos, escala = 1) {
    await p.setViewport({ width: W, height: H, deviceScaleFactor: escala });
    await p.setContent(`<body style="margin:0;background:#000"><canvas id=c width=${W} height=${H}></canvas></body>`);
    await p.evaluate((src, W, H, store) => {
      const ctx = document.getElementById('c').getContext('2d');
      let font = { f: 'Arial', s: 10 };
      const mg = { init() {}, redraw() {}, relative_coords: 0, autofill: 0,
        set_source_rgba(r, g, b, a) { ctx.fillStyle = ctx.strokeStyle = `rgba(${r * 255},${g * 255},${b * 255},${a})`; },
        rectangle(x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); },
        rectangle_rounded(x, y, w, h, rx) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(rx, w / 2, h / 2))); },
        ellipse(x, y, w, h) { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, 7); },
        fill() { ctx.fill(); ctx.beginPath(); ctx._open = 0; }, stroke() { ctx.stroke(); ctx.beginPath(); ctx._open = 0; },
        move_to(x, y) { if (!ctx._open) { ctx.beginPath(); ctx._open = 1; } ctx.moveTo(x, y); this._x = x; this._y = y; }, line_to(x, y) { ctx.lineTo(x, y); },
        set_line_width(w) { ctx.lineWidth = w; }, set_line_cap(c) { ctx.lineCap = c; }, select_font_face(f) { font.f = f; }, set_font_size(s) { font.s = s; },
        save() { ctx.save(); }, restore() { ctx.restore(); }, translate(x, y) { ctx.translate(x, y); }, rotate(a) { ctx.rotate(a); },
        show_text(s) { ctx.font = (font.f.includes('Bold') ? 'bold ' : '') + font.s + 'px Arial'; ctx.fillText(s, this._x, this._y); ctx.beginPath(); ctx._open = 0; },
        text_measure(s) { ctx.font = (font.f.includes('Bold') ? 'bold ' : '') + font.s + 'px Arial'; return [ctx.measureText(s).width, font.s]; } };
      function Dict(n) { this.stringify = () => store[n] || '{}'; this.parse = (s) => (store[n] = s); }
      function Task(fn) { this.fn = fn; this.repeat = () => {}; this.cancel = () => {}; this.schedule = () => {}; }
      const box = { rect: [0, 0, W, H] };
      window.ev = new Function('mgraphics', 'Dict', 'box', 'Task', 'arrayfromargs', 'outlet', src + ';return function(c){return eval(c)}')(mg, Dict, box, Task, (a) => Array.from(a), () => {});
      window.pinta = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); window.ev('paint()'); };
    }, fs.readFileSync(B + arq, 'utf8'), W, H, store);
    for (const [cmd, png] of passos) {
      await p.evaluate((c) => { window.ev(c); window.pinta(); }, cmd);
      if (png) await p.screenshot({ path: path.join(out, png) });
    }
  }
  await tela('flanela_strip.js', 420, 166, {}, [['lic(1); status("PRONTO · clique OPEN e depois SCAN")', 'flanela-device.png']], 2);
  await tela('flanela_view.js', 1360, 840, { flanela_data: JSON.stringify(data) }, [
    [`lic(${JSON.stringify(LIC_OK)}); loadbang(); status("19 clips em 8 faixas · 4 fora do tom · 2 fora do tempo · 1 incertos · 4 faixas de bateria/ruído fora · nada muda até o FIX")`, 'flanela-janela.png'],
    [`hover = 9; 0`, 'flanela-hover.png'],
    [`hover = -1; varre(5); progresso(1,5,${tracks[3].clips[1].id}); progresso(2,5,${tracks[4].clips[0].id}); progresso(3,5,${tracks[5].clips[0].id}); for (var i=0;i<45;i++) passoAnim()`, 'flanela-fix.png']]);
  console.log('ok', out, 'erros:', errs);
  await br.close();
})();
