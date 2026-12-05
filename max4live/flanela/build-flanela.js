// Gera Flanela.amxd (Max for Live Audio Effect, não congelado) + Flanela.maxpat + flanela.js / flanela_view.js /
// flanela_strip.js (com o código comum de max4live/_comum: licença, tela de ativação, faixa do device).
// node build-flanela.js <pasta-saida>
const fs = require('fs');
const path = require('path');

const out = process.argv[2] || path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });

let n = 0;
const boxes = [];
const lines = [];
function box(o) {
  const id = 'obj-' + (++n);
  boxes.push({ box: Object.assign({ id }, o) });
  return id;
}
function line(a, ao, b, bi) { lines.push({ patchline: { source: [a, ao], destination: [b, bi] } }); }
const obj = (text, ni, no, rect, extra) =>
  box(Object.assign({ maxclass: 'newobj', text, numinlets: ni, numoutlets: no,
    outlettype: Array(no).fill(''), patching_rect: rect }, extra || {}));
const msg = (text, rect, extra) =>
  box(Object.assign({ maxclass: 'message', text, numinlets: 2, numoutlets: 1,
    outlettype: [''], patching_rect: rect }, extra || {}));

// áudio passa direto (sem argumento = estéreo)
const pin = obj('plugin~', 2, 2, [20, 20, 70, 22], { outlettype: ['signal', 'signal'] });
const pout = obj('plugout~', 2, 0, [20, 400, 70, 22]);
line(pin, 0, pout, 0);
line(pin, 1, pout, 1);

// motor
const v8 = obj('v8 flanela.js', 1, 4, [200, 260, 160, 22]);
const dev = box({ maxclass: 'newobj', text: 'live.thisdevice', numinlets: 1, numoutlets: 3,
  outlettype: ['bang', 'int', 'int'], patching_rect: [200, 20, 90, 22] });
const tDev = obj('t b b', 1, 2, [200, 50, 40, 22], { outlettype: ['bang', 'bang'] });
const mInit = msg('init', [200, 80, 35, 22]);
line(dev, 0, tDev, 0);
line(tDev, 0, mInit, 0);
line(mInit, 0, v8, 0);
const rCmd = obj('r ---flanela_cmd', 0, 1, [60, 230, 120, 22]);
line(rCmd, 0, v8, 0);

// leitura do áudio dos clips (cromagrama)
const buf = obj('buffer~ flanela_scan', 1, 2, [200, 320, 140, 22], { outlettype: ['float', 'bang'] });
const mLoaded = msg('loaded', [360, 350, 50, 22]);
line(v8, 0, buf, 0);
line(buf, 1, mLoaded, 0);
line(mLoaded, 0, v8, 0);

// eco da janela para o controle escondido (só guarda o valor no set)
const rEco = obj('route tempo', 1, 2, [200, 300, 120, 22]);
line(v8, 3, rEco, 0);
const t = box({ maxclass: 'live.tab', varname: 'tempo', num_lines_patching: 1, num_lines_presentation: 1,
  numinlets: 1, numoutlets: 3, outlettype: ['', '', 'float'], parameter_enable: 1,
  patching_rect: [500, 100, 140, 20],
  saved_attribute_attributes: { valueof: { parameter_longname: 'Tempo Fix', parameter_shortname: 'Tempo Fix',
    parameter_type: 2, parameter_enum: ['OFF', 'ON'], parameter_mmax: 1,
    parameter_initial_enable: 1, parameter_initial: [1] } } });
const pT = obj('prepend tempo', 1, 1, [500, 160, 110, 22]);
line(t, 0, pT, 0);
line(pT, 0, v8, 0);
line(tDev, 1, t, 0);
const sT = obj('prepend set', 1, 1, [650, 130, 80, 22]);
line(rEco, 0, sT, 0);
line(sT, 0, t, 0);

const send = obj('s ---flanela_ref', 1, 0, [370, 290, 130, 22]);
line(v8, 2, send, 0);

const comum = require('../_comum/m4l_comum.js');
comum.faixaEJanela({ box, obj, msg, line, v8, dev: 'flanela', NOME: 'FLANELA', boxes });

const patcher = {
  patcher: {
    fileversion: 1,
    appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 },
    classnamespace: 'box',
    rect: [80, 80, 1200, 800],
    openinpresentation: 1,
    devicewidth: 420.0,
    default_fontsize: 10,
    default_fontname: 'Arial Bold',
    gridsize: [8, 8],
    boxes,
    lines,
    dependency_cache: comum.dependencias('flanela'),
    latency: 0,
    is_mpe: 0,
    minimum_live_version: '',
    minimum_max_version: '',
    platform_compatibility: 0,
    autosave: 0,
  },
};

const r = comum.escrever(out, __dirname, 'flanela', 'Flanela', patcher,
  { nome: 'FLANELA', tipo: 'flanela', cor: [0.98, 0.76, 0.18], frase: 'tom e tempo do set no lugar' });
console.log('ok', out, r.bytes, 'bytes', 'v' + r.versao);
