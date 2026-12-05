// Simula o Live para testar a FLANELA (SCAN + FIX ALL + FIX de um clip + UNDO) no Node.
// set MOTOR=<build>/flanela.js & node sim-flanela.js [formato de notas aceito pelo Live falso: 0 objeto | 1 JSON]
// Escala do projeto: C Minor, 128 BPM. Áudio sintético (notas com harmônicos) gerado na hora.
const fs = require('fs'), vm = require('vm'), path = require('path'), os = require('os');
const FMT = +(process.argv[2] || 0);
const SR = 44100, TEMPO = 128;
const MINOR = [0, 2, 3, 5, 7, 8, 10];

// ---------------------------------------------------------------- áudio falso
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tons(notas, durNota, seg) {
  const n = Math.round(seg * SR), a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, k = Math.floor(t / durNota) % notas.length, ch = notas[k];
    let v = 0;
    for (const m of ch) { const f = 440 * Math.pow(2, (m - 69) / 12); for (let h = 1; h <= 5; h++) v += Math.sin(2 * Math.PI * f * h * t) / (h * h) * 0.15; }
    a[i] = v + (rnd() - 0.5) * 0.01;
  }
  return a;
}
function ruido(seg) { const n = Math.round(seg * SR), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = (rnd() - 0.5) * 0.5; return a; }
const esc = (root, iv, oit) => iv.map((x) => oit * 12 + 12 + root + x);
const cMin = esc(0, MINOR, 4), dMin = esc(2, MINOR, 4);
const ARQS = {
  '/s/vox.wav': tons([[cMin[0]], [cMin[2]], [cMin[4]], [cMin[3]], [cMin[6]], [cMin[1]], [cMin[5]], [cMin[0] + 12]], 0.4, 4),
  '/s/pad.wav': tons([[dMin[0], dMin[2], dMin[4]], [dMin[3], dMin[5], dMin[0] + 12], [dMin[6] - 12, dMin[1], dMin[4]], [dMin[4], dMin[6], dMin[1] + 12]], 1.0, 4),
  '/s/chords.wav': tons([[cMin[0], cMin[2], cMin[4]], [cMin[5], cMin[0] + 12, cMin[2] + 12]], 1.0, 4),
  '/s/texture.wav': ruido(4),
  '/s/kick.wav': ruido(2),
  '/s/arp.wav': tons([[cMin[0]], [cMin[2]], [cMin[4]], [cMin[2]]], 0.25, 4),
};
let bufAtual = null;

// ---------------------------------------------------------------- set falso
let nextId = 100;
const objs = {};
function mkClip(o) { const c = Object.assign({ id: nextId++, name: 'clip', color: 0, start_time: 0, end_time: 16, looping: 0 }, o); objs[c.id] = c; return c; }
function mkTrack(name, o, clips) {
  const t = Object.assign({ id: nextId++, name, color: 0x8899aa, is_foldable: 0, has_midi_input: 0, devices: [] }, o || {});
  t.arr = clips.filter((c) => !c.sessao); t.slots = [];
  clips.filter((c) => c.sessao).forEach((c) => { const sl = { kind: 'slot', id: nextId++, clip: c }; objs[sl.id] = sl; t.slots.push(sl); });
  const vazio = { kind: 'slot', id: nextId++, clip: null }; objs[vazio.id] = vazio; t.slots.push(vazio);
  objs[t.id] = t; return t;
}
const notasLead = [60, 62, 63, 64, 67, 71, 66, 68].map((p, i) => ({ note_id: i + 1, pitch: p, start_time: i, duration: 0.5, velocity: 100, mute: 0, probability: 1 }));
notasLead.push({ note_id: 99, pitch: 61, start_time: 9, duration: 1, velocity: 90, mute: 1, probability: 1 });   // mutada: não conta
const notasBass = [36, 39, 43, 46].map((p, i) => ({ note_id: i + 1, pitch: p, start_time: i * 2, duration: 1, velocity: 100, mute: 0 }));
const audio = (file, o) => mkClip(Object.assign({ is_audio_clip: 1, file_path: file, warping: 1, pitch_coarse: 0, pitch_fine: 0, sample_rate: SR,
  start_marker: 0, end_marker: 8, loop_start: 0, loop_end: 8, warp_markers: [{ beat_time: 0, sample_time: 0 }, { beat_time: 8, sample_time: 8 * 60 / TEMPO }] }, o));
const drumDev = { id: nextId++, can_have_drum_pads: 1, class_name: 'DrumGroupDevice' }; objs[drumDev.id] = drumDev;
const synthDev = { id: nextId++, can_have_drum_pads: 0, class_name: 'InstrumentVector' }; objs[synthDev.id] = synthDev;
const tracks = [
  mkTrack('01 Kick', {}, [audio('/s/kick.wav', { name: 'kick loop' })]),
  mkTrack('Beat', { has_midi_input: 1, devices: [drumDev.id] }, [mkClip({ is_midi_clip: 1, name: 'beat', notes: [{ note_id: 1, pitch: 37, start_time: 0, duration: 0.25, velocity: 100, mute: 0 }] })]),
  mkTrack('Lead', { has_midi_input: 1, devices: [synthDev.id] }, [mkClip({ is_midi_clip: 1, name: 'lead A', notes: notasLead })]),
  mkTrack('Bass', { has_midi_input: 1, devices: [synthDev.id] }, [mkClip({ is_midi_clip: 1, name: 'bass', notes: notasBass }), mkClip({ is_midi_clip: 1, name: 'bass S', sessao: 1, notes: notasBass.map((n) => Object.assign({}, n)) })]),
  mkTrack('Vox', {}, [audio('/s/vox.wav', { name: 'vox verso' })]),
  mkTrack('Pad', {}, [audio('/s/pad.wav', { name: 'pad em Ré' })]),
  mkTrack('Chords', {}, [audio('/s/chords.wav', { name: 'chords sem warp', warping: 0, start_marker: 0, end_marker: 4, loop_start: 0, loop_end: 4 })]),
  mkTrack('Texture', {}, [audio('/s/texture.wav', { name: 'textura' })]),
  mkTrack('Arp', {}, [audio('/s/arp.wav', { name: 'arp 2x', warp_markers: [{ beat_time: 0, sample_time: 0 }, { beat_time: 16, sample_time: 16 * 60 / TEMPO / 2 }] })]),
  mkTrack('Grupo', { is_foldable: 1 }, []),
];
const byPath = (p) => {
  const w = p.split(' ');
  if (p === 'live_set') return { kind: 'set' };
  if (w[0] === 'id') return objs[+w[1]] || { kind: 'none' };
  if (w[1] === 'tracks' && w.length === 3) return tracks[+w[2]];
  throw new Error('path ' + p);
};
let setsNotas = 0;
class LiveAPI {
  constructor(p) { this.r = byPath(p); }
  goto(p) { this.r = byPath(p); }
  get id() { return this.r && this.r.id ? this.r.id : 0; }
  getcount(k) { if (this.r.kind === 'set' && k === 'tracks') return tracks.length; throw new Error('getcount ' + k); }
  get(k) {
    const r = this.r;
    if (r.kind === 'set') {
      const m = { root_note: 0, scale_name: 'Minor', scale_intervals: MINOR, scale_mode: 1, tempo: TEMPO, signature_numerator: 4 };
      if (!(k in m)) throw new Error('get set ' + k); return m[k] instanceof Array ? m[k] : [m[k]];
    }
    if (r.kind === 'slot') { if (k === 'has_clip') return [r.clip ? 1 : 0]; if (k === 'clip') return ['id', r.clip ? r.clip.id : 0]; }
    if (tracks.includes(r)) {
      if (k === 'arrangement_clips') return r.arr.flatMap((c) => ['id', c.id]);
      if (k === 'clip_slots') return r.slots.flatMap((c) => ['id', c.id]);
      if (k === 'devices') return r.devices.flatMap((d) => ['id', d]);
      if (k in r) return [r[k]];
      throw new Error('get track ' + k);
    }
    if (r.class_name) return [r[k]];
    // clip
    if (k === 'warp_markers') return [JSON.stringify({ warp_markers: r.warp_markers })];
    if (k === 'is_midi_clip') return [r.is_midi_clip ? 1 : 0];
    if (k === 'is_audio_clip') return [r.is_audio_clip ? 1 : 0];
    if (k in r) return [r[k]];
    throw new Error('get clip ' + k);
  }
  set(k, v) {
    const r = this.r;
    if (k === 'warping') { r.warping = v ? 1 : 0; return; }
    if (k === 'pitch_coarse') { r.pitch_coarse = Math.max(-48, Math.min(48, Math.round(v))); return; }
    throw new Error('set ' + k);
  }
  call(fn, a) {
    const r = this.r;
    if (fn === 'get_all_notes_extended') return JSON.stringify({ notes: r.notes });
    if (fn === 'apply_note_modifications') {
      let d = null;
      if (FMT === 0 && typeof a === 'object') d = a;
      if (FMT === 1 && typeof a === 'string') d = JSON.parse(a);
      if (!d) throw new Error('formato não aceito');
      setsNotas++;
      for (const m of d.notes) { const n = r.notes.find((x) => x.note_id === m.note_id); if (n) n.pitch = m.pitch; }
      return;
    }
    throw new Error('call ' + fn);
  }
}

const LOGDIR = path.join(os.tmpdir(), 'flanela-sim'); fs.rmSync(LOGDIR, { recursive: true, force: true }); fs.mkdirSync(LOGDIR, { recursive: true });
class File {
  constructor(p, mode) { this.p = path.join(LOGDIR, path.basename(p)); if (mode === 'write') fs.writeFileSync(this.p, ''); this.isopen = true; this.position = 0; }
  get eof() { return fs.existsSync(this.p) ? fs.statSync(this.p).size : 0; } set eof(v) { fs.truncateSync(this.p, v); }
  writestring(x) { fs.appendFileSync(this.p, x); } readstring() { return ''; } close() {}
}
class Buffer2 {
  constructor() {} framecount() { return bufAtual ? bufAtual.length : 0; } channelcount() { return 1; }
  peek(ch, f, n) { return Array.from(bufAtual.subarray(f, f + n)); }
}
const dicts = {};
const outs = [];
let ctx;
ctx = {
  LiveAPI, File, Buffer: Buffer2,
  Dict: class { constructor(n) { this.name = n || 'u' + Math.random(); } stringify() { return dicts[this.name] || '{}'; } parse(s) { dicts[this.name] = s; } },
  Task: class { constructor(fn) { this.fn = fn; this.interval = 0; } schedule(ms) { this.h = setTimeout(this.fn, ms > 1000 ? ms : 0); }
    repeat() { this.h = setInterval(this.fn, this.interval); } cancel() { clearTimeout(this.h); clearInterval(this.h); } },
  outlet: (n, ...a) => {
    if (n === 0 && a[0] === 'replace') { bufAtual = ARQS[a[1]] || null; if (bufAtual) setTimeout(() => ctx.loaded(), 5); return; }
    if (n === 1 && a[0] === 'status' && process.env.VERBOSO) console.log('STATUS:', a[1]);
    if (n === 2) outs.push(a);
  },
  post: (s) => { if (process.env.VERBOSO || /erro|NÃO|não aceitou|não mudou/i.test(s)) process.stdout.write(s); },
  patcher: { filepath: 'C:/Users/teste/Documents/Ableton/User Library/Presets/Flanela-0.1.0/Flanela.amxd' },
  max: { os: 'windows', version: '9.0.5', launchbrowser: () => {} }, arrayfromargs: (a) => Array.prototype.slice.call(a),
  BigInt, escape, unescape, encodeURIComponent, decodeURIComponent, parseInt, XMLHttpRequest: class {},
  Float32Array, Float64Array, Math, JSON, Date, Number, String, parseFloat, isNaN, Array, Infinity, isFinite,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.env.MOTOR, 'utf8'), ctx);
const esperaLivre = (fn) => { const h = setInterval(() => { if (!vm.runInContext('busy', ctx)) { clearInterval(h); setTimeout(fn, 500); } }, 30); };
let erros = 0;
const confere = (ok, txt) => { console.log((ok ? '  ok   ' : '  ERRO ') + txt); if (!ok) erros++; };
const dados = () => JSON.parse(dicts.flanela_data);
const clipD = (tn, i = 0) => { const t = dados().tracks.find((x) => x.name === tn); return t && t.clips[i]; };
const trD = (tn) => dados().tracks.find((x) => x.name === tn);
const clipObj = (tn, i = 0) => { const t = tracks.find((x) => x.name === tn); return t.arr.concat(t.slots.filter((s) => s.clip).map((s) => s.clip))[i]; };

ctx.init();
confere(vm.runInContext('licLiberada()', ctx), 'TESTE abre sem licença');
ctx.scan();
esperaLivre(() => {
  console.log('SCAN:');
  const d = dados();
  confere(d.escala.texto === 'C Minor' && d.escala.mask.join('') === '101101011010', 'escala lida do Live: ' + d.escala.texto + ' ' + d.escala.mask.join(''));
  confere(trD('01 Kick').excl.startsWith('nome'), 'Kick fora pelo nome: ' + trD('01 Kick').excl);
  confere(trD('Beat').excl === 'Drum Rack', 'Beat fora pelo Drum Rack');
  confere(!trD('Grupo'), 'Group Track não entra');
  const L = clipD('Lead');
  confere(L.st === 'fora' && L.nFora === 3 && L.nTot === 8, 'Lead: ' + L.nFora + ' de ' + L.nTot + ' fora (' + L.foraNotas + '), mutada ignorada');
  confere(clipD('Bass').st === 'ok' && clipD('Bass', 1).st === 'ok' && clipD('Bass', 1).sessao === 1, 'Bass (arranjo + session) ok');
  for (const n of ['Vox', 'Pad', 'Chords', 'Texture', 'Arp']) { const c = clipD(n); console.log('    ' + n.padEnd(8) + c.st.padEnd(8) + ' esc0 ' + c.sc0 + ' sug ' + c.sug + ' escB ' + c.scB + ' clareza ' + c.clar + ' quadros ' + c.quadros + ' tempo ' + c.tst + (c.forte ? ' forte ' + c.forte : '')); }
  confere(clipD('Vox').st === 'ok', 'Vox em Dó menor = OK');
  confere(clipD('Pad').st === 'fora' && clipD('Pad').sug === -2, 'Pad em Ré menor = FORA, sugere -2');
  confere(clipD('Chords').st === 'ok' && clipD('Chords').tst === 'off', 'Chords no tom, WARP OFF');
  confere(clipD('Texture').st === 'semtom', 'Texture (ruído) = sem tom');
  confere(clipD('Arp').st === 'ok' && clipD('Arp').tst === 'x2', 'Arp no tom, esticado 2x = aviso');

  ctx.fix_all();
  esperaLivre(() => {
    console.log('FIX ALL:');
    const notas = clipObj('Lead').notes.filter((n) => !n.mute).map((n) => n.pitch);
    confere(JSON.stringify(notas) === JSON.stringify([60, 62, 63, 63, 67, 70, 65, 68]), 'Lead: notas na escala ' + notas.join(' ') + ' (E->Eb, B->Bb, F#->F)');
    confere(clipObj('Lead').notes.find((n) => n.note_id === 99).pitch === 61, 'nota mutada não mexeu');
    confere(clipObj('Pad').pitch_coarse === -2, 'Pad: Transpose -2 (' + clipObj('Pad').pitch_coarse + ')');
    confere(clipObj('Chords').warping === 1, 'Chords: WARP ligado');
    confere(clipObj('Texture').pitch_coarse === 0 && clipObj('Arp').pitch_coarse === 0, 'Texture e Arp intactos');
    confere(clipD('Lead').st === 'ok' && clipD('Pad').st === 'ok', 'rescan: Lead e Pad agora OK (Pad esc0 ' + clipD('Pad').sc0 + ')');
    const prog = outs.filter((o) => o[0] === 'progresso').length;
    confere(prog === 3, 'janela recebeu ' + prog + ' progressos (Lead, Pad, Chords)');

    ctx.undo();
    esperaLivre(() => {
      console.log('UNDO:');
      const n2 = clipObj('Lead').notes.filter((n) => !n.mute).map((n) => n.pitch);
      confere(JSON.stringify(n2) === JSON.stringify([60, 62, 63, 64, 67, 71, 66, 68]), 'Lead voltou: ' + n2.join(' '));
      confere(clipObj('Pad').pitch_coarse === 0, 'Pad voltou a 0');
      confere(clipObj('Chords').warping === 0, 'Chords voltou sem WARP');
      confere(clipD('Pad').st === 'fora', 'rescan: Pad fora de novo');

      // FIX de um clip só + chave IN/OUT
      ctx.fix(clipObj('Pad').id);
      esperaLivre(() => {
        confere(clipObj('Pad').pitch_coarse === -2 && clipObj('Lead').notes[3].pitch === 64, 'FIX de um clip: só o Pad mudou');
        ctx.incl(trD('01 Kick').id, 1);
        esperaLivre(() => {
          confere(!trD('01 Kick').excl && trD('01 Kick').escolha === 1, 'IN no Kick: entrou na análise (' + clipD('01 Kick').st + ')');
          ctx.incl(trD('Vox').id, 0);
          esperaLivre(() => {
            confere(trD('Vox').excl === 'tirada à mão', 'OUT no Vox: saiu da análise');
            console.log(erros ? '\n' + erros + ' ERRO(S)' : '\nTUDO OK', '· formato de notas', FMT, '· gravações de notas', setsNotas);
            process.exit(erros ? 1 : 0);
          });
        });
      });
    });
  });
});
