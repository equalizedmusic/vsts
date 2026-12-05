// © Rogerio Cardoso / InsideStudioSP — todos os direitos reservados. Proibida a cópia, redistribuição ou obra derivada.
// FLANELA 0.1 — dá o polimento final no set: confere se o que é melódico está no TOM e no TEMPO do projeto.
// Linha de limpeza: VASSOURA (vazios) · RODO (nível) · ESPANADOR (grupos) · FLANELA (tom e tempo).
// Roda no objeto [v8] (Max 9 / Live 12.2+). Usa a escala do projeto do Live 12 (root_note + scale_intervals) e o tempo.
//
// SCAN, faixa a faixa:
//   - bateria e percussão ficam de fora: faixa com Drum Rack, ou com nome de bateria/percussão/ruído (kick, hat, perc,
//     riser, noise…). A janela tem uma chave por faixa para incluir ou tirar à mão.
//   - MIDI: lê as notas de cada clip (arranjo e session) e conta as que caem fora da escala.
//   - ÁUDIO: lê o arquivo do clip num buffer~ (uma vez por arquivo), monta o cromagrama (energia das 12 notas) do trecho
//     que o clip toca, já com a transposição atual do clip, e mede quanto dessa energia cai na escala. Testa as 12
//     transposições (-6..+5) e sugere a menor que coloca o clip na escala. Leitura fraca (som sem nota definida, trecho
//     curto) vira "incerto": só avisa, não mexe no FIX ALL.
//   - TEMPO: clip de áudio sem WARP = fora do tempo do projeto; clip esticado 2x ou 0,5x = provável tempo lido pela
//     metade/dobro (só avisa).
// FIX (por clip) / FIX ALL (todos os vermelhos):
//   - MIDI: cada nota fora vai para a nota da escala mais próxima (empate: para baixo). Só a altura muda.
//   - ÁUDIO: Transpose (pitch_coarse) do clip += sugestão. Clip sem warp: liga o WARP antes.
// UNDO volta alturas das notas, Transpose e Warp de tudo o que o FIX mexeu nesta sessão do device.

autowatch = 1;
inlets = 1;
outlets = 4; // 0: buffer~   1: status (device)   2: janela   3: eco dos controles

var DICT = "flanela_data";
var VERSAO = "0.1.0";
var BUILD = "teste";      // marca do pacote de teste; vazio na versão publicada
var LIC_TESTE = true;     // true só em pacote de teste (sem licença)
var LIC_PACOTE = "flanela", LIC_NOME = "FLANELA";
var URL_BAIXAR = "https://insidestudiosp.com.br/baixar/flanela/zip";
var URL_NOVIDADES = "https://insidestudiosp.com.br/flanela/";
var BUF = "flanela_scan";
var PAUSA = 15, PAUSA_ARQ = 40;
var PATCHER = (typeof this != "undefined" && this && this.patcher) ? this.patcher : null;

var NOTAS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// limites da leitura do áudio (cromagrama)
var OK_MIN = 0.88;        // energia na escala a partir da qual o clip está OK
var GANHO_MIN = 0.08;     // quanto a transposição sugerida precisa melhorar para virar "fora"
var BEST_MIN = 0.82;      // e quanto ela precisa alcançar
var CLAREZA_MIN = 0.22;   // abaixo disso o som não tem nota definida (ruído, percussão)
var N_FFT = 4096, SR_ALVO = 11025, MAX_QUADROS = 48;

var ready = false, busy = false;
var result = null;
var escolha = {};        // id da faixa -> 1 incluir à força / 0 tirar à força
var cacheCroma = {};     // arquivo|trecho -> { c: [12], clar, n }
var undoClip = {};       // id do clip -> { tipo:"midi", notas:[{note_id,pitch}] } | { tipo:"audio", pc, warp }
var nUndo = 0;
var fmtNotas = -1;       // jeito de passar o dict de notas que funcionou neste Live
var cfg = { tempo: 1 };  // TEMPO ON = o FIX também liga o warp; o SCAN sempre mostra

// ---------------------------------------------------------------- tarefas com referência guardada (ver VASSOURA 0.2.3)
var T = {};
function depois(nome, fn, ms) {
	if (T[nome]) { try { T[nome].cancel(); } catch (e) { } }
	T[nome] = new Task(fn);
	T[nome].schedule(ms);
}
var seqPasso = 0, etapa = null, ultimoPasso = 0, retomadas = 0, onde = "";
function agora() { return new Date().getTime(); }
function proximo(fn, ms) {
	var meu = ++seqPasso;
	etapa = fn;
	ultimoPasso = agora();
	T.passo = new Task(function () {
		if (meu != seqPasso) return;
		ultimoPasso = agora();
		fn();
	});
	T.passo.schedule(ms);
}
function esperaArquivo() { etapa = null; seqPasso++; }
function vigiaLiga() {
	retomadas = 0;
	if (T.vigia) { try { T.vigia.cancel(); } catch (e) { } }
	T.vigia = new Task(function () {
		if (!busy) { T.vigia.cancel(); return; }
		if (etapa && agora() - ultimoPasso > 3000) {
			retomadas++;
			log("FLANELA: corrente parada em [" + onde + "], retomando (" + retomadas + ")\n");
			proximo(etapa, 0);
		}
	});
	T.vigia.interval = 1000;
	T.vigia.repeat();
}
function vigiaDesliga() { etapa = null; seqPasso++; if (T.vigia) { try { T.vigia.cancel(); } catch (e) { } } }

function init() {
	ready = true;
	if (LIC_TESTE) { lic.ok = true; lic.email = "teste"; lic.msg = ""; licMudou(); }
	else licCarrega();
	status(licLiberada() ? "PRONTO · clique OPEN e depois SCAN" : "ATIVE A LICENÇA · clique OPEN");
	enviaCfg();
	if (!LIC_TESTE) depois("versao", checaVersao, 4000);
}
function travado() {
	if (licLiberada()) return false;
	status("ATIVE A LICENÇA · clique OPEN");
	outlet(2, "lic", licEstado());
	return true;
}
function licMudou() {
	outlet(2, "lic", licEstado());
	outlet(1, "lic", lic.ok ? 1 : 0);
	if (!ready) return;
	if (lic.ok && !busy && !result) status("PRONTO · clique SCAN");
	else if (!lic.ok) status("ATIVE A LICENÇA · clique OPEN");
}
function enviaCfg() { outlet(2, "valores", cfg.tempo); }
function janela() { enviaCfg(); outlet(2, "lic", licEstado()); atuReenvia(); }
function tempo(v) { cfg.tempo = num(v) ? 1 : 0; }
function ui_tempo(v) { tempo(v); outlet(3, "tempo", cfg.tempo); enviaCfg(); publica(); }

function num(v) {
	if (v instanceof Array) v = v[0];
	var n = parseFloat(v);
	return isNaN(n) ? 0 : n;
}
function str(v) {
	if (v instanceof Array) return v.join(" ");
	return v == null ? "" : String(v);
}
function status(txt) {
	outlet(1, "status", txt);
	outlet(2, "status", txt);
}

// ---------------------------------------------------------------- LiveAPI reaproveitado (ver VASSOURA)
var lapi = null, gotoFalhou = false;
function aponta(path) {
	if (lapi && !gotoFalhou) {
		try {
			lapi.goto(path);
			var m = /^id (\d+)$/.exec(path);
			if (!m || Number(lapi.id) == Number(m[1])) return lapi;
		} catch (e) { }
		gotoFalhou = true;
		log("FLANELA: goto do LiveAPI não funcionou aqui, usando um LiveAPI por consulta\n");
	}
	var a = new LiveAPI(path);
	if (!lapi) lapi = a;
	return a;
}
function idsDe(api, prop) {
	var r;
	try { r = api.get(prop); } catch (e) { return []; }
	if (!(r instanceof Array)) r = str(r).split(" ");
	var out = [];
	for (var i = 0; i < r.length; i++) { var n = Number(r[i]); if (String(r[i]) != "id" && !isNaN(n) && n > 0) out.push(n); }
	return out;
}

// ---------------------------------------------------------------- log em arquivo (FLANELA-log.txt, ao lado do device)
var logPath = null, logOk = false, logMotivo = "";
function log(s, soArq) {
	if (!soArq || !logOk) post(s);
	if (!logOk || !s) return;
	try {
		var f = new File(logPath, "readwrite", "TEXT");
		if (!f.isopen) { logOk = false; return; }
		f.position = f.eof;
		f.writestring(hora() + " " + s.replace(/\n$/, "") + "\r\n");
		f.close();
	} catch (e) { logOk = false; }
}
function pastaDoDevice() {
	var p = PATCHER;
	for (var n = 0; p && n < 5; n++) {
		var fp = "";
		try { fp = String(p.filepath || ""); } catch (e) { }
		if (fp) return fp.replace(/[^\/\\]*$/, "");
		try { p = p.parentpatcher; } catch (e) { p = null; }
	}
	return "";
}
function logNovo() {
	logOk = false;
	try {
		if (logPath == null) {
			var pasta = pastaDoDevice();
			logPath = pasta ? pasta + "FLANELA-log.txt" : "";
			if (!pasta) logMotivo = "não achei a pasta do device";
		}
		if (logPath) {
			var f = new File(logPath, "write", "TEXT");
			if (f.isopen) {
				try { f.eof = 0; } catch (e) { }
				f.writestring(hora() + " log novo\r\n");
				f.close();
				logOk = true;
			} else logMotivo = "o Max não abriu " + logPath + " para gravar";
		}
	} catch (e) { logMotivo = String(e); }
	post(logOk ? "FLANELA: log em " + logPath + "\n" : "FLANELA: sem log em arquivo (" + logMotivo + "), detalhes vão para este console\n");
}
function hora() {
	var d = new Date();
	function p(n) { return (n < 10 ? "0" : "") + n; }
	return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
}
function versaoMax() { try { return String(max.version); } catch (e) { return "?"; } }

// ---------------------------------------------------------------- escala do projeto (Live 12)
function leEscala() {
	var set = new LiveAPI("live_set");
	var e = { root: 0, nome: "", iv: [], on: 1, tempo: 120, sig: 4, lido: 1 };
	try { e.root = Math.round(num(set.get("root_note"))) % 12; } catch (x) { e.lido = 0; }
	try { e.nome = str(set.get("scale_name")); } catch (x) { e.lido = 0; }
	try {
		var r = set.get("scale_intervals");
		if (!(r instanceof Array)) r = str(r).split(/[\s,]+/);
		for (var i = 0; i < r.length; i++) { var n = parseInt(r[i], 10); if (!isNaN(n) && n >= 0 && n < 12 && e.iv.indexOf(n) < 0) e.iv.push(n); }
	} catch (x) { }
	try { e.on = num(set.get("scale_mode")) ? 1 : 0; } catch (x) { e.on = 1; }
	try { e.tempo = num(set.get("tempo")) || 120; } catch (x) { }
	try { e.sig = num(set.get("signature_numerator")) || 4; } catch (x) { }
	if (!e.iv.length) { e.iv = [0, 2, 4, 5, 7, 9, 11]; if (!e.nome) e.nome = "Major"; e.lido = 0; }
	e.iv.sort(function (a, b) { return a - b; });
	e.mask = [];
	for (var k = 0; k < 12; k++) e.mask.push(0);
	for (var j = 0; j < e.iv.length; j++) e.mask[(e.root + e.iv[j]) % 12] = 1;
	e.texto = NOTAS[e.root] + " " + (e.nome || "?");
	return e;
}
function naEscala(p) { return !!result.escala.mask[((p % 12) + 12) % 12]; }
// nota da escala mais próxima (empate: para baixo)
function maisProxima(p) {
	for (var d = 1; d < 12; d++) {
		if (naEscala(p - d)) return p - d;
		if (naEscala(p + d)) return p + d;
	}
	return p;
}

// ---------------------------------------------------------------- bateria e percussão (fora da análise)
function excluiPeloNome(nome) {
	var s = " " + String(nome || "").toLowerCase() + " ";
	var pal = ["kick", "kik", "bumbo", "drum", "bateria", "snare", "snr", "caixa", "clap", "palma", "hat", "hh", "hihat", "ride",
		"crash", "cymb", "prato", "perc", "shaker", "conga", "bongo", "tom ", "toms", "rim", "tamb", "cowbell", "clave", "break",
		"top loop", "groove", "riser", "noise", "ruido", "ruído", "sweep", "impact", "whoosh", "uplift", "downlift", "crowd", "foley"];
	for (var i = 0; i < pal.length; i++) if (s.indexOf(pal[i]) >= 0) return pal[i].replace(/\s+$/, "");
	if (/(^|[^a-z])bd([^a-z]|$)/.test(s)) return "bd";
	return "";
}
function temDrumRack(t) {
	var ids = idsDe(t, "devices");
	for (var i = 0; i < ids.length; i++) {
		try {
			var d = new LiveAPI("id " + ids[i]);
			if (num(d.get("can_have_drum_pads"))) return 1;
			if (str(d.get("class_name")) == "DrumGroupDevice") return 1;
		} catch (e) { }
	}
	return 0;
}

// ---------------------------------------------------------------- SCAN
var jobs = [], filaArq = [], cur = -1, watchdog = null, posFix = "";

function scan() {
	if (!ready) { status("aguarde o Live terminar de carregar"); return; }
	if (busy || travado()) return;
	busy = true;
	var set = new LiveAPI("live_set");
	var nt = set.getcount("tracks");
	result = { versao: VERSAO, escala: leEscala(), tracks: [], minBeat: -1, maxBeat: 0 };
	jobs = [];
	logNovo();
	log("FLANELA " + VERSAO + (BUILD ? " (" + BUILD + ")" : "") + ": SCAN · " + nt + " faixas · escala " + result.escala.texto +
		(result.escala.lido ? "" : " (NÃO lida do Live, usei Dó maior)") + (result.escala.on ? "" : " (Scale do Live desligada)") +
		" · " + result.escala.tempo + " BPM · Live/Max " + versaoMax() + "\n");
	var i = 0;
	vigiaLiga();
	function umaFaixa() {
		try {
			if (i < nt) {
				var esta = i++;
				onde = "SCAN faixa " + (esta + 1) + "/" + nt;
				leFaixa(esta);
				proximo(umaFaixa, 2);
				return;
			}
			etapa = null;
			montaFila();
		} catch (e) {
			busy = false;
			vigiaDesliga();
			log("FLANELA erro no SCAN (faixa " + i + "): " + e + "\n");
			status("erro no SCAN na faixa " + i + " · ver console do Max");
		}
	}
	umaFaixa();
}

function leFaixa(i) {
	var t = aponta("live_set tracks " + i);
	if (num(t.get("is_foldable"))) return;
	var tr = { id: Number(t.id), index: i, name: str(t.get("name")), color: num(t.get("color")), midi: num(t.get("has_midi_input")) ? 1 : 0, excl: "", escolha: -1, clips: [] };
	status("SCAN " + (i + 1) + " · " + tr.name);
	// clips do arranjo e da session
	var ids = idsDe(t, "arrangement_clips"), sessao = {};
	var slots = idsDe(t, "clip_slots");
	for (var s = 0; s < slots.length; s++) {
		try {
			var sl = new LiveAPI("id " + slots[s]);
			if (!num(sl.get("has_clip"))) continue;
			var c = idsDe(sl, "clip");
			if (c.length) { ids.push(c[0]); sessao[c[0]] = s + 1; }
		} catch (e) { }
	}
	if (!ids.length) return;
	var porDrum = temDrumRack(t), porNome = excluiPeloNome(tr.name);
	tr.auto = porDrum ? "Drum Rack" : porNome ? "nome (" + porNome + ")" : "";
	if (escolha.hasOwnProperty(tr.id)) tr.escolha = escolha[tr.id];
	tr.excl = tr.escolha == 1 ? "" : tr.escolha == 0 ? "tirada à mão" : tr.auto;
	for (var j = 0; j < ids.length; j++) {
		var a = new LiveAPI("id " + ids[j]);
		var cl = { id: ids[j], name: str(a.get("name")), sessao: sessao[ids[j]] || 0, tipo: tr.midi ? "midi" : "audio",
			s: 0, e: 0, st: "—", tst: "ok" };
		try { if (num(a.get("is_midi_clip"))) cl.tipo = "midi"; else if (num(a.get("is_audio_clip"))) cl.tipo = "audio"; } catch (e) { }
		if (!cl.sessao) {
			cl.s = Math.round(num(a.get("start_time")) * 100) / 100; cl.e = Math.round(num(a.get("end_time")) * 100) / 100;
			if (cl.e > result.maxBeat) result.maxBeat = cl.e;
			if (result.minBeat < 0 || cl.s < result.minBeat) result.minBeat = cl.s;
		}
		tr.clips.push(cl);
		if (tr.excl) { cl.st = "excl"; continue; }
		try {
			if (cl.tipo == "midi") leMidi(a, cl);
			else leAudio(a, cl, tr);
		} catch (e) { cl.st = "erro"; cl.info = String(e); log("  [" + tr.name + "] " + cl.name + ": erro " + e + "\n"); }
	}
	result.tracks.push(tr);
	log("  " + i + " [" + tr.name + "] " + (tr.midi ? "MIDI" : "ÁUDIO") + " · " + ids.length + " clips" + (tr.excl ? " · FORA (" + tr.excl + ")" : "") + "\n", 1);
}

// ---------------------------------------------------------------- MIDI
// get_all_notes_extended (Live 11.1+) / get_notes_extended devolvem um texto JSON {"notes":[{note_id, pitch, start_time, …}]}
function leNotas(a) {
	var raw = null;
	try { raw = a.call("get_all_notes_extended"); } catch (e) { raw = null; }
	if (raw == null || str(raw).indexOf("notes") < 0) { try { raw = a.call("get_notes_extended", 0, 128, -16384, 1048576); } catch (e2) { raw = null; } }
	if (raw == null) return null;
	if (typeof raw == "object" && !(raw instanceof Array) && raw.notes) return raw.notes instanceof Array ? raw.notes : [raw.notes];
	var s = str(raw), k = s.indexOf("{");
	if (k < 0) return null;
	try { var j = JSON.parse(s.substring(k)); var n = j.notes || []; return n instanceof Array ? n : [n]; } catch (e3) { return null; }
}
function leMidi(a, cl) {
	var notas = leNotas(a);
	if (!notas) { cl.st = "erro"; cl.info = "não li as notas"; return; }
	var fora = 0, tot = 0, pcs = {};
	for (var i = 0; i < notas.length; i++) {
		var n = notas[i];
		if (num(n.mute)) continue;
		tot++;
		if (!naEscala(num(n.pitch))) { fora++; pcs[num(n.pitch) % 12] = 1; }
	}
	cl.nTot = tot; cl.nFora = fora;
	var lst = []; for (var p in pcs) if (pcs.hasOwnProperty(p)) lst.push(NOTAS[p]);
	cl.foraNotas = lst.join(" ");
	cl.st = !tot ? "vazio" : fora ? "fora" : "ok";
}

// ---------------------------------------------------------------- ÁUDIO
function leWarp(c) {
	try {
		var raw = str(c.get("warp_markers"));
		var k = raw.indexOf("{");
		if (k < 0) return null;
		var j = JSON.parse(raw.substring(k));
		var lst = j.warp_markers || j;
		if (!(lst instanceof Array)) lst = [lst];
		var out = [];
		for (var i = 0; i < lst.length; i++) {
			var b = parseFloat(lst[i].beat_time), s = parseFloat(lst[i].sample_time);
			if (!isNaN(b) && !isNaN(s)) out.push({ b: b, s: s });
		}
		out.sort(function (x, y) { return x.b - y.b; });
		return out.length >= 2 ? out : null;
	} catch (e) { return null; }
}
function beatParaSeg(wm, b) {
	var i = 0;
	while (i < wm.length - 2 && b > wm[i + 1].b) i++;
	var p = wm[i], q = wm[i + 1];
	return q.b > p.b ? p.s + (q.s - p.s) * (b - p.b) / (q.b - p.b) : p.s;
}
function leAudio(a, cl, tr) {
	var tempoSet = result.escala.tempo;
	cl.file = str(a.get("file_path")).replace(/\\/g, "/");
	cl.warp = num(a.get("warping")) ? 1 : 0;
	cl.pc = Math.round(num(a.get("pitch_coarse")));
	cl.pf = num(a.get("pitch_fine"));
	cl.sr = num(a.get("sample_rate")) || 44100;
	var looping = num(a.get("looping")), sm = num(a.get("start_marker")), em = num(a.get("end_marker")),
		ls = num(a.get("loop_start")), le = num(a.get("loop_end"));
	var ini = looping ? Math.min(sm, ls) : (le > ls ? ls : sm), fim = looping ? le : (le > ls ? le : em);
	var wm = cl.warp ? leWarp(a) : null;
	if (cl.warp) {
		if (wm) {
			cl.fs0 = beatParaSeg(wm, ini); cl.fs1 = beatParaSeg(wm, fim);
			// andamento que o Live supõe para o arquivo (warp markers das pontas) x tempo do projeto
			var w0 = wm[0], w1 = wm[wm.length - 1];
			if (w1.s > w0.s) {
				var bpmArq = (w1.b - w0.b) / (w1.s - w0.s) * 60, r = bpmArq / tempoSet;
				cl.bpmArq = Math.round(bpmArq * 10) / 10;
				if (Math.abs(r - 2) < 0.08) cl.tst = "x2";
				else if (Math.abs(r - 0.5) < 0.02) cl.tst = "x05";
			}
		} else { cl.fs0 = 0; cl.fs1 = 1e9; }
	} else {
		cl.tst = "off";
		cl.fs0 = ini; cl.fs1 = fim;   // sem warp os markers vêm em segundos
	}
	if (!(cl.fs1 > cl.fs0)) { cl.fs0 = 0; cl.fs1 = 1e9; }
	if (!cl.file) { cl.st = "erro"; cl.info = "clip sem arquivo"; return; }
	cl.chave = cl.file + "|" + cl.fs0.toFixed(3) + "|" + (cl.fs1 < 1e8 ? cl.fs1.toFixed(3) : "fim");
	if (cacheCroma[cl.chave]) avalia(cl);
	else { cl.st = "lendo"; jobs.push({ t: result.tracks.length, c: tr.clips.length - 1 }); }   // o clip já está em tr.clips
}
function clipOf(j) { return result.tracks[j.t].clips[j.c]; }

function montaFila() {
	filaArq = [];
	var porArq = {};
	for (var q = 0; q < jobs.length; q++) {
		var c = clipOf(jobs[q]);
		if (!porArq[c.file]) { porArq[c.file] = { file: c.file, sr: c.sr, jobs: [] }; filaArq.push(porArq[c.file]); }
		porArq[c.file].jobs.push(jobs[q]);
	}
	log("FLANELA: " + jobs.length + " clips de áudio para ler, " + filaArq.length + " arquivos\n");
	cur = -1;
	vigiaLiga();
	nextArq();
}
function nextArq() {
	cur++;
	if (cur >= filaArq.length) { fimScan(); return; }
	var fa = filaArq[cur];
	status("LENDO ÁUDIO " + (cur + 1) + "/" + filaArq.length + " · " + result.tracks[fa.jobs[0].t].name);
	if (watchdog) watchdog.cancel();
	watchdog = new Task(function () {
		for (var k = 0; k < fa.jobs.length; k++) { var c = clipOf(fa.jobs[k]); c.st = "erro"; c.info = "arquivo não carregou"; }
		log("FLANELA: não carregou " + fa.file + "\n");
		proximo(nextArq, PAUSA_ARQ);
	});
	watchdog.schedule(60000);
	onde = "lendo arquivo " + (cur + 1) + "/" + filaArq.length;
	log("  lendo " + (cur + 1) + "/" + filaArq.length + ": " + fa.file + "\n", 1);
	esperaArquivo();
	outlet(0, "replace", fa.file);
}
// bang do buffer~ (arquivo carregado)
function loaded() {
	if (!busy || cur < 0 || cur >= filaArq.length) return;
	if (watchdog) { watchdog.cancel(); watchdog = null; }
	var fa = filaArq[cur], esse = cur;
	proximo(function () {
		if (!busy || cur != esse) return;
		var buf = new Buffer(BUF);
		for (var k = 0; k < fa.jobs.length; k++) {
			var c = clipOf(fa.jobs[k]);
			try { if (!cacheCroma[c.chave]) cacheCroma[c.chave] = croma(buf, c.sr, c.fs0, c.fs1); avalia(c); }
			catch (e) { c.st = "erro"; c.info = String(e); log("FLANELA erro na leitura: " + e + "\n"); }
		}
		proximo(nextArq, PAUSA_ARQ);
	}, 0);
}

// FFT radix-2 no lugar (re, im)
function fft(re, im) {
	var n = re.length, i, j = 0, k, m;
	for (i = 1; i < n; i++) {
		var bit = n >> 1;
		for (; j & bit; bit >>= 1) j ^= bit;
		j ^= bit;
		if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr; var ti = im[i]; im[i] = im[j]; im[j] = ti; }
	}
	for (m = 2; m <= n; m <<= 1) {
		var ang = -2 * Math.PI / m, wr = Math.cos(ang), wi = Math.sin(ang), h = m >> 1;
		for (i = 0; i < n; i += m) {
			var cr = 1, ci = 0;
			for (k = 0; k < h; k++) {
				var a = i + k, b = a + h;
				var xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
				re[b] = re[a] - xr; im[b] = im[a] - xi;
				re[a] += xr; im[a] += xi;
				var t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
			}
		}
	}
}
var HANN = null;
// Cromagrama do trecho fs0..fs1 (segundos do arquivo): até MAX_QUADROS janelas espalhadas, mono, decimado para ~11 kHz,
// picos do espectro entre 60 Hz e 2,1 kHz somados na nota mais próxima (raiz da magnitude, para não deixar o grave mandar).
function croma(buf, sr, fs0, fs1) {
	var frames = buf.framecount(), nch = Math.max(1, buf.channelcount());
	var D = Math.max(1, Math.round(sr / SR_ALVO)), srD = sr / D, lenRaw = N_FFT * D;
	var f0 = Math.max(0, Math.floor(fs0 * sr)), f1 = Math.min(frames, fs1 < 1e8 ? Math.ceil(fs1 * sr) : frames);
	var c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], usados = 0;
	var durSec = (f1 - f0) / sr;
	if (f1 - f0 < sr * 0.15) return { c: c, clar: 0, n: 0, dur: durSec };
	if (!HANN) { HANN = new Float32Array(N_FFT); for (var h = 0; h < N_FFT; h++) HANN[h] = 0.5 - 0.5 * Math.cos(2 * Math.PI * h / (N_FFT - 1)); }
	var nq = Math.max(1, Math.min(MAX_QUADROS, Math.floor((f1 - f0) / (lenRaw / 2))));
	var passo = nq > 1 ? (f1 - f0 - lenRaw) / (nq - 1) : 0;
	var re = new Float64Array(N_FFT), im = new Float64Array(N_FFT), mag = new Float64Array(N_FFT / 2);
	var kMin = Math.max(2, Math.floor(60 * N_FFT / srD)), kMax = Math.min(N_FFT / 2 - 2, Math.ceil(2100 * N_FFT / srD));
	for (var q = 0; q < nq; q++) {
		var ini = Math.max(f0, Math.round(f0 + q * passo)), n = Math.min(lenRaw, f1 - ini);
		for (var z = 0; z < N_FFT; z++) { re[z] = 0; im[z] = 0; }
		var energia = 0;
		for (var ch = 1; ch <= nch; ch++) {
			var a = buf.peek(ch, ini, n);
			if (typeof a == "number") a = [a];
			for (var s = 0; s < a.length; s++) re[(s / D) | 0] += a[s];
			a = null;
		}
		var esc = 1 / (D * nch);
		for (var w = 0; w < N_FFT; w++) { var v = re[w] * esc; energia += v * v; re[w] = v * HANN[w]; }
		if (energia / N_FFT < 1e-6) continue;   // < -60 dB: silêncio
		fft(re, im);
		var mx = 0;
		for (var k = kMin - 1; k <= kMax + 1; k++) { mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]); if (mag[k] > mx) mx = mag[k]; }
		var lim = mx * 0.05;
		for (var k2 = kMin; k2 <= kMax; k2++) {
			var m0 = mag[k2];
			if (m0 < lim || m0 < mag[k2 - 1] || m0 <= mag[k2 + 1]) continue;
			// pico: interpolação parabólica na magnitude em dB
			var l = Math.log(mag[k2 - 1] + 1e-12), cc = Math.log(m0 + 1e-12), r = Math.log(mag[k2 + 1] + 1e-12);
			var den = l - 2 * cc + r, d = den != 0 ? 0.5 * (l - r) / den : 0;
			if (d > 0.5 || d < -0.5) d = 0;
			var f = (k2 + d) * srD / N_FFT;
			var midi = 69 + 12 * Math.log(f / 440) / Math.LN2, nota = Math.round(midi), dev = Math.abs(midi - nota);
			var peso = Math.sqrt(m0 / mx) * Math.max(0, 1 - dev * 1.6);
			c[((nota % 12) + 12) % 12] += peso;
		}
		usados++;
	}
	var tot = 0; for (var p = 0; p < 12; p++) tot += c[p];
	if (tot > 0) for (var p2 = 0; p2 < 12; p2++) c[p2] /= tot;
	// clareza: quanto da energia está nas 7 notas mais fortes (ruído chapado ~0,58; som com tom definido > 0,8)
	var ord = c.slice().sort(function (x, y) { return y - x; }), top7 = 0;
	for (var o = 0; o < 7; o++) top7 += ord[o];
	var clar = tot > 0 ? Math.max(0, (top7 - 7 / 12) / (1 - 7 / 12)) : 0;
	return { c: c, clar: Math.round(clar * 100) / 100, n: usados, dur: durSec };
}

// energia na escala com o clip transposto em s semitons (a partir da transposição de agora)
function escore(cr, transp) {
	var m = result.escala.mask, sc = 0;
	for (var pc = 0; pc < 12; pc++) if (m[pc]) sc += cr[(((pc - transp) % 12) + 12) % 12];
	return sc;
}
function avalia(cl) {
	var x = cacheCroma[cl.chave];
	cl.clar = x.clar; cl.quadros = x.n;
	var base = cl.pc + Math.round(cl.pf / 100);
	if (!x.n) { cl.st = "incerto"; cl.info = x.dur < 0.15 ? "trecho curto demais" : "só silêncio"; cl.sug = 0; cl.sc0 = 0; return; }
	var sc0 = escore(x.c, base), best = 0, scB = sc0;
	for (var s = -6; s <= 5; s++) {
		if (!s) continue;
		var v = escore(x.c, base + s) - 0.004 * Math.abs(s);
		if (v > scB + 1e-9) { scB = v; best = s; }
	}
	scB = escore(x.c, base + best);
	cl.sc0 = Math.round(sc0 * 100) / 100; cl.scB = Math.round(scB * 100) / 100; cl.sug = best;
	// nota mais forte (pista para a janela)
	var top = 0; for (var p = 1; p < 12; p++) if (x.c[p] > x.c[top]) top = p;
	cl.forte = NOTAS[(top + base + 1200) % 12];
	cl.info = "";
	if (x.clar < CLAREZA_MIN) { cl.st = "semtom"; cl.sug = 0; return; }
	if (sc0 >= OK_MIN) { cl.st = "ok"; cl.sug = 0; return; }
	if (best && scB - sc0 >= GANHO_MIN && scB >= BEST_MIN && x.n >= 2) { cl.st = "fora"; return; }
	cl.st = "incerto";
	if (!(best && scB - sc0 >= GANHO_MIN)) cl.sug = 0;
}

function fimScan() {
	busy = false;
	vigiaDesliga();
	if (watchdog) { watchdog.cancel(); watchdog = null; }
	if (filaArq.length) outlet(0, "sizeinsamps", 1);
	filaArq = [];
	publica();
	var r = resumo();
	function pl(n, um, varios) { return n + " " + (n == 1 ? um : varios); }
	var txt = pl(r.clips, "clip", "clips") + " em " + pl(r.faixas, "faixa", "faixas") + " · " + r.fora + " fora do tom · " + r.tempo + " fora do tempo · " + pl(r.incertos, "incerto", "incertos") +
		(r.excl ? " · " + pl(r.excl, "faixa", "faixas") + " de bateria/ruído fora" : "") + " · nada muda até o FIX";
	status(txt);
	log("FLANELA: " + txt + "\n");
	if (posFix) { var t2 = posFix; posFix = ""; status(t2); outlet(2, "aviso", t2); }
}
function resumo() {
	var r = { clips: 0, faixas: 0, fora: 0, tempo: 0, incertos: 0, excl: 0 };
	if (!result) return r;
	for (var i = 0; i < result.tracks.length; i++) {
		var tr = result.tracks[i];
		if (tr.excl) { r.excl++; continue; }
		r.faixas++;
		for (var j = 0; j < tr.clips.length; j++) {
			var c = tr.clips[j];
			r.clips++;
			if (c.st == "fora") r.fora++;
			if (c.st == "incerto") r.incertos++;
			if (c.tst == "off") r.tempo++;
		}
	}
	return r;
}
function publica() {
	if (!result) return;
	result.cfg = cfg;
	result.nUndo = nUndo;
	var d = new Dict(DICT);
	d.parse(JSON.stringify(result));
	outlet(2, "bang");
}

// ---------------------------------------------------------------- incluir / tirar faixa (chave da janela)
function incl(id, v) {
	if (busy) return;
	id = Number(id); v = num(v);
	var tr = null;
	if (result) for (var i = 0; i < result.tracks.length; i++) if (result.tracks[i].id == id) tr = result.tracks[i];
	if (!tr) return;
	// volta ao automático se a escolha bate com ele
	var autoFora = tr.auto ? 1 : 0;
	if ((v ? 0 : 1) == autoFora) delete escolha[id]; else escolha[id] = v ? 1 : 0;
	status((v ? "incluindo " : "tirando ") + tr.name + " · relendo");
	scan();
}

// ---------------------------------------------------------------- FIX
var filaFix = [], fx = null;
function achaClip(id) {
	if (!result) return null;
	for (var i = 0; i < result.tracks.length; i++) for (var j = 0; j < result.tracks[i].clips.length; j++)
		if (result.tracks[i].clips[j].id == id) return { tr: result.tracks[i], c: result.tracks[i].clips[j] };
	return null;
}
function precisaFix(c, todos) {
	if (c.st == "excl") return false;
	if (c.st == "fora") return true;
	if (cfg.tempo && c.tipo == "audio" && c.tst == "off") return true;
	if (!todos && c.st == "incerto" && c.sug) return true;   // incerto com sugestão: só no clique do clip
	return false;
}
function fix(id) {
	if (busy || travado()) return;
	var a = achaClip(Number(id));
	if (!a) { status("clip não encontrado · clique SCAN"); return; }
	if (!precisaFix(a.c, false)) { status(a.c.name + ": nada para ajustar"); return; }
	comecaFix([a]);
}
function fix_all() {
	if (busy || travado()) return;
	if (!result) { status("clique SCAN antes"); return; }
	var lst = [];
	for (var i = 0; i < result.tracks.length; i++) {
		var tr = result.tracks[i];
		if (tr.excl) continue;
		for (var j = 0; j < tr.clips.length; j++) if (precisaFix(tr.clips[j], true)) lst.push({ tr: tr, c: tr.clips[j] });
	}
	if (!lst.length) { status("nada vermelho para ajustar" + (resumo().incertos ? " · os amarelos só ajustam no clique do clip" : "")); return; }
	comecaFix(lst);
}
function comecaFix(lst) {
	busy = true;
	filaFix = lst;
	fx = { i: 0, notas: 0, clipsMidi: 0, transp: 0, warp: 0, falhas: 0, inicio: agora() };
	log("FLANELA: FIX · " + lst.length + " clips · TEMPO " + (cfg.tempo ? "ON" : "OFF") + "\n");
	outlet(2, "varre", lst.length);
	vigiaLiga();
	passoFix();
}
function passoFix() {
	if (fx.i >= filaFix.length) { fimFix(); return; }
	var it = filaFix[fx.i++];
	onde = "FIX " + fx.i + "/" + filaFix.length;
	status("FIX " + fx.i + "/" + filaFix.length + " · " + it.tr.name + " · " + it.c.name);
	try {
		var a = new LiveAPI("id " + it.c.id);
		if (Number(a.id) != it.c.id) { fx.falhas++; log("  [" + it.tr.name + "] " + it.c.name + ": clip não existe mais\n"); }
		else if (it.c.tipo == "midi") fixMidi(a, it);
		else fixAudio(a, it);
	} catch (e) { fx.falhas++; log("FLANELA erro no FIX: " + e + "\n"); }
	outlet(2, "progresso", fx.i, filaFix.length, it.c.id);
	if (busy) proximo(passoFix, PAUSA);
}
// grava as notas modificadas e confere relendo; tenta os jeitos de passar o dict (guarda o que funcionou)
function gravaNotas(a, mods) {
	var fmts = [
		function () { a.call("apply_note_modifications", { notes: mods }); },
		function () { a.call("apply_note_modifications", JSON.stringify({ notes: mods })); },
		function () { var d = new Dict(); d.parse(JSON.stringify({ notes: mods })); a.call("apply_note_modifications", "dictionary", d.name); }
	];
	var ordem = [];
	if (fmtNotas >= 0) ordem.push(fmtNotas);
	for (var k = 0; k < fmts.length; k++) if (k != fmtNotas) ordem.push(k);
	for (var q = 0; q < ordem.length; q++) {
		try { fmts[ordem[q]](); } catch (e) { continue; }
		var lidas = leNotas(a), porId = {};
		if (!lidas) continue;
		for (var i = 0; i < lidas.length; i++) porId[lidas[i].note_id] = num(lidas[i].pitch);
		var ok = true;
		for (var j = 0; j < mods.length; j++) if (porId[mods[j].note_id] != mods[j].pitch) { ok = false; break; }
		if (ok) { if (fmtNotas != ordem[q]) { fmtNotas = ordem[q]; log("FLANELA: notas gravadas pelo formato " + fmtNotas + "\n"); } return true; }
	}
	return false;
}
function fixMidi(a, it) {
	var notas = leNotas(a);
	if (!notas) { fx.falhas++; log("  [" + it.tr.name + "] " + it.c.name + ": não li as notas\n"); return; }
	var mods = [], antes = [];
	for (var i = 0; i < notas.length; i++) {
		var n = notas[i], p = num(n.pitch);
		if (num(n.mute) || naEscala(p)) continue;
		var novo = maisProxima(p);
		if (novo < 0 || novo > 127 || novo == p) continue;
		antes.push({ note_id: n.note_id, pitch: p });
		var m = {}; for (var kk in n) if (n.hasOwnProperty(kk)) m[kk] = n[kk];
		m.pitch = novo;
		mods.push(m);
	}
	if (!mods.length) return;
	if (!gravaNotas(a, mods)) { fx.falhas++; log("  [" + it.tr.name + "] " + it.c.name + ": o Live não aceitou mudar as notas\n"); return; }
	if (!undoClip[it.c.id]) { undoClip[it.c.id] = { tipo: "midi", notas: antes }; nUndo++; }
	else { var u = undoClip[it.c.id], ja = {}; for (var x = 0; x < u.notas.length; x++) ja[u.notas[x].note_id] = 1; for (var y = 0; y < antes.length; y++) if (!ja[antes[y].note_id]) u.notas.push(antes[y]); }
	fx.notas += mods.length; fx.clipsMidi++;
	log("    [" + it.tr.name + "] " + it.c.name + ": " + mods.length + " notas para a escala\n", 1);
}
function fixAudio(a, it) {
	var c = it.c;
	var pc0 = Math.round(num(a.get("pitch_coarse"))), w0 = num(a.get("warping")) ? 1 : 0;
	if (!undoClip[c.id]) { undoClip[c.id] = { tipo: "audio", pc: pc0, warp: w0 }; nUndo++; }
	if (!w0 && (cfg.tempo || c.st == "fora" || c.sug)) {
		try { a.set("warping", 1); } catch (e) { }
		if (num(a.get("warping"))) { fx.warp++; log("    [" + it.tr.name + "] " + c.name + ": WARP ligado\n", 1); }
		else { fx.falhas++; log("  [" + it.tr.name + "] " + c.name + ": o Live não ligou o WARP\n"); }
	}
	if ((c.st == "fora" || c.st == "incerto") && c.sug) {
		var alvo = Math.max(-48, Math.min(48, pc0 + c.sug));
		try { a.set("pitch_coarse", alvo); } catch (e) { }
		if (Math.round(num(a.get("pitch_coarse"))) == alvo) { fx.transp++; log("    [" + it.tr.name + "] " + c.name + ": Transpose " + pc0 + " -> " + alvo + "\n", 1); }
		else { fx.falhas++; log("  [" + it.tr.name + "] " + c.name + ": o Live não mudou o Transpose\n"); }
	}
}
function fimFix() {
	busy = false;
	vigiaDesliga();
	posFix = "FIX FEITO" + (fx.clipsMidi ? " · " + fx.notas + " notas em " + fx.clipsMidi + " clips MIDI" : "") + (fx.transp ? " · " + fx.transp + " clips de áudio transpostos" : "") +
		(fx.warp ? " · WARP ligado em " + fx.warp : "") + (fx.falhas ? " · " + fx.falhas + " falhas (ver console)" : "") + " · UNDO volta como estava";
	log("FLANELA: " + posFix + " · " + ((agora() - fx.inicio) / 1000).toFixed(1) + " s\n");
	outlet(2, "fim");
	depois("rescan", scan, 300);
}

// ---------------------------------------------------------------- UNDO
var filaUndo = [];
function undo() {
	if (busy || travado()) return;
	filaUndo = [];
	for (var id in undoClip) if (undoClip.hasOwnProperty(id)) filaUndo.push(Number(id));
	if (!filaUndo.length) { status("UNDO: nada para voltar (nenhum FIX nesta sessão do device)"); return; }
	busy = true;
	fx = { i: 0, ok: 0, falhas: 0, sumiram: 0 };
	log("FLANELA: UNDO · " + filaUndo.length + " clips\n");
	vigiaLiga();
	passoUndo();
}
function passoUndo() {
	try {
		if (fx.i >= filaUndo.length) {
			busy = false;
			vigiaDesliga();
			posFix = "UNDO FEITO · " + fx.ok + " clips de volta" + (fx.sumiram ? " · " + fx.sumiram + " já não existiam" : "") + (fx.falhas ? " · " + fx.falhas + " falhas (ver console)" : "");
			log("FLANELA: " + posFix + "\n");
			undoClip = {}; nUndo = 0;
			depois("rescan", scan, 300);
			return;
		}
		var id = filaUndo[fx.i++], u = undoClip[id];
		onde = "UNDO " + fx.i + "/" + filaUndo.length;
		status("UNDO " + fx.i + "/" + filaUndo.length);
		var a = new LiveAPI("id " + id);
		if (Number(a.id) != id) fx.sumiram++;
		else if (u.tipo == "midi") {
			var lidas = leNotas(a) || [], porId = {}, mods = [];
			for (var i = 0; i < lidas.length; i++) porId[lidas[i].note_id] = lidas[i];
			for (var j = 0; j < u.notas.length; j++) {
				var n = porId[u.notas[j].note_id];
				if (!n) continue;
				var m = {}; for (var k in n) if (n.hasOwnProperty(k)) m[k] = n[k];
				m.pitch = u.notas[j].pitch; mods.push(m);
			}
			if (!mods.length || gravaNotas(a, mods)) fx.ok++; else { fx.falhas++; log("  clip " + id + ": notas não voltaram\n"); }
		} else {
			try { a.set("pitch_coarse", u.pc); } catch (e) { }
			try { if ((num(a.get("warping")) ? 1 : 0) != u.warp) a.set("warping", u.warp); } catch (e) { }
			if (Math.round(num(a.get("pitch_coarse"))) == u.pc) fx.ok++; else { fx.falhas++; log("  clip " + id + ": Transpose não voltou\n"); }
		}
	} catch (e) { fx.falhas++; log("FLANELA erro no UNDO: " + e + "\n"); }
	if (busy) proximo(passoUndo, PAUSA);
}
