// © Rogerio Cardoso / InsideStudioSP — todos os direitos reservados. Proibida a cópia, redistribuição ou obra derivada.
// FLANELA — janela flutuante (jsui). Desenha "flanela_data": escala do projeto, faixas e clips com o estado de TOM e TEMPO.
// Uma linha por clip (faixas de bateria/ruído ficam numa linha só, cinza, com a chave INCLUDE).
// FIX no clip ajusta só ele; FIX ALL ajusta todos os vermelhos; UNDO volta tudo. Chave IN/OUT na faixa = entra/sai da análise.
// No FIX a flanela desce atrás do último clip ajustado e, atrás dela, os clips aparecem verdes.

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
outlets = 1;

var DICT = "flanela_data";
var VERSAO = "0.1.0";
var msgNova = "", msgAtu = "";
var HEAD_H = 72, BAR_H = 96, RULER_Y = 170, TOP = 196, FOOT_H = 40, SB_W = 14;
var LANE_MIN = 20, LANE_MAX = 28;
var AC = [0.98, 0.76, 0.18], OK = [0.37, 0.75, 0.48], WARN = [0.90, 0.33, 0.31], AMAR = [0.95, 0.72, 0.25], CINZA = [0.55, 0.55, 0.58];
var NOTAS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var cfg = { tempo: 1 };
var data = null, rows = [];
var msgStatus = "", msgAviso = "";
var hits = [];
var first = 0, lay = null, arrasto = -1, hover = -1;
var pendente = 0;
var anim = null;    // { total, feitos, alvo (linha), y, motorFim, fimT, t, ids }
var tAnim = new Task(passoAnim);
tAnim.interval = 33;

function arr(x) { if (x == null) return []; return (x instanceof Array) ? x : [x]; }
function load() {
	var d = new Dict(DICT);
	try { data = JSON.parse(d.stringify()); } catch (e) { data = null; }
	if (data && !data.tracks && !data.escala) data = null;
	rows = [];
	if (!data) return;
	data.tracks = arr(data.tracks);
	if (data.escala) { data.escala.mask = arr(data.escala.mask); }
	for (var i = 0; i < data.tracks.length; i++) {
		var t = data.tracks[i];
		t.clips = arr(t.clips);
		if (t.excl) { rows.push({ t: t, c: null, prim: 1 }); continue; }
		for (var j = 0; j < t.clips.length; j++) rows.push({ t: t, c: t.clips[j], prim: j == 0 ? 1 : 0 });
	}
	if (data.cfg) cfg = data.cfg;
}

// mensagens do motor
function bang() { if (anim) { pendente = 1; return; } load(); mgraphics.redraw(); }
function loadbang() { load(); mgraphics.redraw(); }
function status() { msgStatus = arrayfromargs(arguments).join(" "); if (!anim) mgraphics.redraw(); }
function aviso() { msgAviso = arrayfromargs(arguments).join(" "); if (!anim) mgraphics.redraw(); }
function varre(total) { msgAviso = ""; anim = { total: total, feitos: 0, alvo: 0, y: null, motorFim: 0, fimT: 0, t: 0, ids: {} }; tAnim.repeat(); }
function progresso(i, total, id) {
	if (!anim) return;
	anim.feitos = i; anim.total = total; anim.ids[id] = 1;
	for (var r = 0; r < rows.length; r++) if (rows[r].c && rows[r].c.id == id && r + 1 > anim.alvo) anim.alvo = r + 1;
}
function fim() { if (anim) anim.motorFim = 1; }
function valores(t) { cfg = { tempo: t == null ? 1 : t | 0 }; if (!anim) mgraphics.redraw(); }
function atu(t) { msgAtu = arrayfromargs(arguments).join(" "); mgraphics.redraw(); }
function nova(v) { msgNova = String(v || ""); if (!anim) mgraphics.redraw(); }

// ---------------------------------------------------------------- desenho (helpers)
function rgb(r, g, b, a) { mgraphics.set_source_rgba(r, g, b, a == null ? 1 : a); }
function rgbv(c, a) { rgb(c[0], c[1], c[2], a); }
function fonte(size, bold) { mgraphics.select_font_face(bold ? "Arial Bold" : "Arial"); mgraphics.set_font_size(size); }
function largura(s, size, bold) { fonte(size, bold); return mgraphics.text_measure(String(s))[0]; }
function texto(s, x, y, size, bold) { fonte(size, bold); mgraphics.move_to(x, y); mgraphics.show_text(String(s)); }
function textoD(s, xr, y, size, bold) { texto(s, xr - largura(s, size, bold), y, size, bold); }
function textoC(s, xc, y, size, bold) { texto(s, xc - largura(s, size, bold) / 2, y, size, bold); }
function caixa(x, y, w, h, r, g, b, a) { rgb(r, g, b, a); mgraphics.rectangle(x, y, w, h); mgraphics.fill(); }
function caixaR(x, y, w, h, raio, c, a) { rgbv(c, a); mgraphics.rectangle_rounded(x, y, w, h, raio, raio); mgraphics.fill(); }
function contorno(x, y, w, h, raio, c, a, lw) { rgbv(c, a); mgraphics.set_line_width(lw || 1); mgraphics.rectangle_rounded(x + 0.5, y + 0.5, w - 1, h - 1, raio, raio); mgraphics.stroke(); }
function cabe(s, w, size, bold) {
	s = String(s);
	if (largura(s, size, bold) <= w) return s;
	var ini = s.substring(0, 6), fim = s.substring(6);
	while (fim.length > 1 && largura(ini + "…" + fim, size, bold) > w) fim = fim.substring(1);
	return ini + "…" + fim;
}
function cabeFim(s, w, size, bold) {
	s = String(s);
	if (largura(s, size, bold) <= w) return s;
	while (s.length > 1 && largura(s + "…", size, bold) > w) s = s.substring(0, s.length - 1);
	return s + "…";
}
function corInt(c) { c = c | 0; if (c <= 0) return [0.48, 0.65, 1]; return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; }

function botao(x, y, w, h, txt, on, cor, cmd, brilho) {
	if (brilho) { caixaR(x - 4, y - 4, w + 8, h + 8, 7, cor, 0.18); caixaR(x - 2, y - 2, w + 4, h + 4, 5, cor, 0.25); }
	caixaR(x, y, w, h, 3, on ? cor : [0.23, 0.23, 0.25]);
	if (on) rgb(0.07, 0.07, 0.08); else rgb(0.91, 0.91, 0.91);
	textoC(txt, x + w / 2, y + h / 2 + 4, 12, true);
	if (cmd) hits.push({ x: x, y: y, w: w, h: h, tipo: "cmd", msg: cmd });
}
function botaoP(x, y, w, h, txt, cmd, cor) {
	cor = cor || CINZA;
	contorno(x, y, w, h, 5, cor, 0.9);
	rgbv(cor); textoC(txt, x + w / 2, y + h / 2 + 4, 11, true);
	if (cmd) hits.push({ x: x, y: y, w: w, h: h, tipo: "cmd", msg: cmd });
}
function selo(x, cy, w, txt, cor, cheio) {
	if (cheio) { caixaR(x, cy - 9, w, 18, 9, cor); rgb(0.07, 0.07, 0.08); }
	else { contorno(x, cy - 9, w, 18, 9, cor, 0.9, 1.2); rgbv(cor); }
	textoC(txt, x + w / 2, cy + 4, 10, true);
}

// estado de cada clip para a tela
function estado(c, limpo) {
	if (limpo) return { txt: "FIXED", cor: OK, cheio: 1 };
	if (c.st == "ok") return c.tst == "off" && c.tipo == "audio" ? { txt: "TEMPO", cor: WARN, cheio: 1 } : c.tst == "x2" || c.tst == "x05" ? { txt: "CHECK", cor: AMAR, cheio: 0 } : { txt: "OK", cor: OK, cheio: 1 };
	if (c.st == "fora") return { txt: "OUT OF KEY", cor: WARN, cheio: 1 };
	if (c.st == "incerto") return { txt: "UNSURE", cor: AMAR, cheio: 0 };
	if (c.st == "semtom") return c.tst == "off" ? { txt: "TEMPO", cor: WARN, cheio: 1 } : { txt: "NO PITCH", cor: CINZA, cheio: 0 };
	if (c.st == "vazio") return { txt: "EMPTY", cor: CINZA, cheio: 0 };
	if (c.st == "erro") return { txt: "ERROR", cor: WARN, cheio: 0 };
	if (c.st == "lendo") return { txt: "…", cor: CINZA, cheio: 0 };
	return { txt: "—", cor: CINZA, cheio: 0 };
}
function temFix(c) {
	if (c.st == "fora") return true;
	if (c.st == "incerto" && c.sug) return true;
	if (cfg.tempo && c.tipo == "audio" && c.tst == "off") return true;
	return false;
}
function sinal(n) { return (n > 0 ? "+" : "") + n; }
function textoTom(c) {
	if (c.tipo == "midi") {
		if (c.st == "erro") return c.info || "erro";
		if (!c.nTot) return "sem notas";
		return c.nFora ? c.nFora + " of " + c.nTot + " notes out  (" + c.foraNotas + ")" : c.nTot + " notes · all in scale";
	}
	if (c.st == "erro") return c.info || "erro";
	if (c.st == "lendo") return "reading…";
	if (c.st == "semtom") return "no defined pitch (clarity " + Math.round((c.clar || 0) * 100) + "%)";
	if (c.st == "incerto" && !c.quadros) return c.info || "too short";
	var t = "in scale " + Math.round((c.sc0 || 0) * 100) + "%";
	if (c.sug) t += "  →  " + sinal(c.sug) + " st = " + Math.round((c.scB || 0) * 100) + "%";
	if (c.forte) t += "  · strongest " + c.forte;
	return t;
}
function textoTempo(c) {
	if (c.tipo != "audio") return { t: "—", cor: [0.38, 0.38, 0.4] };
	if (c.tst == "off") return { t: "WARP OFF", cor: WARN };
	if (c.tst == "x2") return { t: "2x STRETCH?", cor: AMAR };
	if (c.tst == "x05") return { t: "½ STRETCH?", cor: AMAR };
	return { t: "warp ok" + (c.bpmArq ? " · " + c.bpmArq : ""), cor: CINZA };
}

// teclado de uma oitava com a escala acesa
function teclado(x, y, w, h, mask, root) {
	var brancas = [0, 2, 4, 5, 7, 9, 11], pretas = [1, 3, -1, 6, 8, 10], lw = w / 7;
	for (var i = 0; i < 7; i++) {
		var on = mask[brancas[i]];
		caixaR(x + i * lw + 1, y, lw - 2, h, 2, on ? AC : [0.85, 0.85, 0.86], on ? 1 : 0.9);
		if (brancas[i] == root) { rgb(0.07, 0.07, 0.08); textoC(NOTAS[root], x + i * lw + lw / 2, y + h - 4, 9, true); }
	}
	for (var k = 0; k < 6; k++) {
		if (pretas[k] < 0) continue;
		var px = x + (k + 1) * lw - lw * 0.32, onp = mask[pretas[k]];
		caixaR(px, y, lw * 0.64, h * 0.6, 2, onp ? [0.80, 0.55, 0.05] : [0.12, 0.12, 0.13]);
		if (pretas[k] == root) { rgb(1, 1, 1); textoC(NOTAS[root], px + lw * 0.32, y + h * 0.6 - 4, 8, true); }
	}
}

// ---------------------------------------------------------------- pintura
function paint() {
	var W = box.rect[2] - box.rect[0], H = box.rect[3] - box.rect[1];
	hits = [];
	var feito = anim && anim.fimT > 0, varrendo = anim && !feito;

	caixa(0, 0, W, H, 0.12, 0.12, 0.13);
	caixa(0, 0, W, HEAD_H, 0.08, 0.09, 0.09);
	rgb(0.91, 0.91, 0.91); texto("FLANELA", 16, 33, 26, true);
	var tx = 16 + largura("FLANELA", 26, true) + 10;
	rgb(0.55, 0.55, 0.58); texto(VERSAO, tx, 31, 12, false);
	tx += largura(VERSAO, 12, false) + 18;
	var fimSt = W - 20;
	if (licPronta()) {
		var wl = largura("LICENSE", 11, true) + 22;
		botaoP(W - 16 - wl, 14, wl, 24, "LICENSE", ["lic_info"]);
		fimSt = W - 16 - wl - 10;
		if (msgNova) {
			var tn = msgAtu || ("NEW VERSION " + msgNova + " · UPDATE"), wn = largura(tn, 11, true) + 22;
			botaoP(fimSt - wn, 14, wn, 24, tn, ["baixar_nova"], OK);
			fimSt -= wn + 10;
		}
	}
	if (msgStatus) { rgbv(AC); texto(cabeFim(msgStatus, fimSt - tx, 13, true), tx, 31, 13, true); }
	rgb(0.55, 0.55, 0.58); texto("tom e tempo do projeto · só o que é melódico (voz, synth, baixo, pad…)", 16, 58, 12, false);
	if (!licPronta() || licInfo) { licPinta(W, H, HEAD_H, "FLANELA", AC, hits); return; }

	barra(W, varrendo, feito);

	if (!data) {
		rgb(0.7, 0.7, 0.72); texto("Clique SCAN para ler o set.", 16, TOP + 40, 16, false);
		rgb(0.55, 0.55, 0.58); texto("A FLANELA usa a escala do projeto (Scale do Live 12) e o tempo. Bateria e percussão ficam de fora sozinhas.", 16, TOP + 66, 13, false);
		rodape(W, H, varrendo, feito);
		return;
	}

	var listH = H - TOP - FOOT_H;
	var laneH = Math.max(LANE_MIN, Math.min(LANE_MAX, Math.floor(listH / Math.max(1, rows.length))));
	var vis = Math.max(1, Math.floor(listH / laneH));
	var maxFirst = Math.max(0, rows.length - vis);
	if (varrendo && anim.y != null) first = Math.max(0, Math.min(maxFirst, Math.round(anim.y - vis * 0.6)));
	if (first > maxFirst) first = maxFirst;
	var last = Math.min(rows.length, first + vis);
	var fundo = TOP + (last - first) * laneH;
	lay = { listH: listH, vis: vis, n: rows.length, maxFirst: maxFirst, W: W, laneH: laneH };
	var fs = Math.max(11, Math.min(13, laneH - 8));
	var passou = anim && anim.y != null ? anim.y : -1;
	if (feito) passou = 1e9;

	// cabeçalho da lista
	var XC = 300, XT = 520, XK = 590, XTE = 930, XS = 1080, XF = 1200;
	rgb(0.55, 0.55, 0.58);
	texto("TRACK", 36, RULER_Y + 18, 10, true); texto("CLIP", XC, RULER_Y + 18, 10, true); texto("TYPE", XT, RULER_Y + 18, 10, true);
	texto("KEY", XK, RULER_Y + 18, 10, true); texto("TEMPO", XTE, RULER_Y + 18, 10, true); texto("STATUS", XS, RULER_Y + 18, 10, true);
	caixa(0, TOP - 2, W, 1, 0.22, 0.23, 0.25);

	for (var i = first; i < last; i++) {
		var r = rows[i], tr = r.t, c = r.c;
		var y = TOP + (i - first) * laneH, cy = y + laneH / 2;
		var limpo = c && anim && anim.ids[c.id] && i + 1 <= passou;
		if (r.prim && i > first) caixa(0, y, W - SB_W - 4, 1, 0.24, 0.24, 0.27);
		if (i == hover && !anim) caixa(0, y, W - SB_W - 4, laneH - 1, 0.19, 0.19, 0.22);
		else caixa(0, y + (r.prim ? 1 : 0), W - SB_W - 4, laneH - 1 - (r.prim ? 1 : 0), 0.14, i % 2 ? 0.145 : 0.137, i % 2 ? 0.165 : 0.15);
		var ct = corInt(tr.color);
		caixa(6, y + 2, 4, laneH - 4, ct[0], ct[1], ct[2], tr.excl ? 0.35 : 1);
		hits.push({ x: 0, y: y, w: W - SB_W - 4, h: laneH, tipo: "linha", r: i });

		if (r.prim) {
			// chave IN/OUT da faixa
			var dentroA = !tr.excl;
			caixaR(16, cy - 8, 30, 16, 8, dentroA ? OK : [0.30, 0.30, 0.33]);
			rgb(0.07, 0.07, 0.08); textoC(dentroA ? "IN" : "OUT", 31, cy + 4, 9, true);
			hits.push({ x: 14, y: cy - 10, w: 34, h: 20, tipo: "cmd", msg: ["incl", tr.id, dentroA ? 0 : 1] });
			if (tr.excl) rgb(0.5, 0.5, 0.52); else rgb(0.91, 0.91, 0.91);
			texto(cabe(tr.name, XC - 66, fs, true), 54, cy + fs / 2 - 2, fs, true);
		}
		if (!c) {
			rgb(0.5, 0.5, 0.52);
			texto(tr.clips.length + (tr.clips.length == 1 ? " clip" : " clips") + " · fora da análise · " + tr.excl + (tr.escolha == 0 ? "" : " · clique IN para incluir"), XC, cy + 4, 12, false);
			continue;
		}
		var cn = c.name || "(sem nome)";
		rgb(0.80, 0.80, 0.82); texto(cabe(cn, XT - XC - 40, fs - 1, false), XC, cy + fs / 2 - 2, fs - 1, false);
		if (c.sessao) { rgb(0.45, 0.45, 0.48); textoD("S" + c.sessao, XT - 10, cy + 4, 9, true); }
		rgb(0.62, 0.62, 0.65); texto(c.tipo == "midi" ? "MIDI" : "AUDIO", XT, cy + 4, 11, true);
		var corTom = limpo ? OK : c.st == "fora" ? WARN : c.st == "incerto" ? AMAR : c.st == "ok" ? [0.75, 0.80, 0.76] : CINZA;
		rgbv(corTom); texto(cabeFim(limpo ? "ajustado" : textoTom(c), XTE - XK - 16, 12, c.st == "fora"), XK, cy + 4, 12, c.st == "fora");
		var tt = textoTempo(c);
		rgbv(limpo && c.tst == "off" ? OK : tt.cor); texto(limpo && c.tst == "off" && cfg.tempo ? "WARP ON" : tt.t, XTE, cy + 4, 11, c.tst == "off");
		var e = estado(c, limpo);
		selo(XS, cy, 96, e.txt, e.cor, e.cheio);
		if (!limpo && temFix(c) && !anim) botao(XF, cy - 10, 64, 20, "FIX", true, c.st == "fora" || c.tst == "off" ? WARN : AMAR, ["fix", c.id]);
	}

	if (maxFirst > 0) {
		var sx = W - SB_W - 2;
		caixa(sx, TOP, SB_W, listH, 0.16, 0.16, 0.18);
		var tth = Math.max(30, listH * vis / rows.length);
		caixa(sx + 2, TOP + (listH - tth) * first / maxFirst, SB_W - 4, tth, 0.55, 0.55, 0.58);
	}

	if (varrendo && anim.y != null) {
		var ey = TOP + (anim.y - first) * laneH;
		if (ey > TOP - 60 && ey < fundo + 60) desenhaFlanela(ey, W - SB_W - 4, anim.t);
	}
	rodape(W, H, varrendo, feito);
}

function barra(W, varrendo, feito) {
	caixa(0, HEAD_H, W, BAR_H, 0.10, 0.11, 0.12);
	caixa(0, HEAD_H + BAR_H - 1, W, 1, 0.22, 0.23, 0.25);
	var y = HEAD_H + 14;
	rgb(0.55, 0.55, 0.58); texto("PROJECT", 16, y + 14, 11, true);
	var e = data && data.escala;
	if (e) {
		teclado(84, y, 154, 40, e.mask, e.root);
		rgb(0.95, 0.95, 0.95); texto(e.texto, 254, y + 18, 18, true);
		rgb(0.62, 0.62, 0.65); texto(Math.round(e.tempo * 100) / 100 + " BPM · " + e.iv.length + " notas na escala", 254, y + 36, 12, false);
		if (!e.lido) { rgbv(WARN); texto("não li a escala do Live (precisa do Live 12): usando Dó maior", 520, y + 18, 12, true); }
		else if (!e.on) { rgbv(AMAR); texto("Scale do Live está desligada: usando " + e.texto + " mesmo assim", 520, y + 18, 12, true); }
		else { rgb(0.55, 0.55, 0.58); texto("troque a escala no Live (Scale, na barra de cima) e clique SCAN de novo", 520, y + 18, 12, false); }
	} else { rgb(0.5, 0.5, 0.52); texto("a escala aparece depois do SCAN", 84, y + 24, 13, false); }

	// contagem
	if (data) {
		var n = { fora: 0, tempo: 0, inc: 0, ok: 0 };
		for (var i = 0; i < rows.length; i++) {
			var c = rows[i].c; if (!c) continue;
			if (c.st == "fora") n.fora++; else if (c.st == "incerto") n.inc++; else if (c.st == "ok") n.ok++;
			if (c.tipo == "audio" && c.tst == "off") n.tempo++;
		}
		var xx = 520, yy = y + 38;
		function conta(txt, cor) { rgbv(cor); texto(txt, xx, yy, 12, true); xx += largura(txt, 12, true) + 18; }
		conta(n.ok + " OK", OK); conta(n.fora + " OUT OF KEY", n.fora ? WARN : CINZA); conta(n.tempo + " WARP OFF", n.tempo ? WARN : CINZA); conta(n.inc + " UNSURE", n.inc ? AMAR : CINZA);
	}

	var yb = HEAD_H + 30;
	var wR = 90, wAp = 128, wAn = 90, xR = W - 18 - wR, xAp = xR - 8 - wAp, xAn = xAp - 8 - wAn;
	botao(xAn, yb - 15, wAn, 30, "SCAN", false, AC, anim ? null : ["scan"]);
	botao(xAp, yb - 15, wAp, 30, feito ? "DONE ✓" : varrendo ? "WIPING…" : "FIX ALL", true, feito ? OK : AC, anim ? null : ["fix_all"], varrendo || feito);
	botao(xR, yb - 15, wR, 30, "UNDO", false, AC, anim ? null : ["undo"]);
	var xt = xAn;
	rgb(0.55, 0.55, 0.58); texto("TEMPO FIX", xt, yb + 34, 11, true);
	var xo = xt + largura("TEMPO FIX", 11, true) + 10;
	botao(xo, yb + 20, 44, 22, "ON", cfg.tempo == 1, AC, ["ui_tempo", 1]);
	botao(xo + 46, yb + 20, 44, 22, "OFF", cfg.tempo == 0, CINZA, ["ui_tempo", 0]);
	rgb(0.5, 0.5, 0.52); texto("liga o WARP de quem está sem", xo + 100, yb + 35, 11, false);
}

function rodape(W, H, varrendo, feito) {
	caixa(0, H - FOOT_H, W, FOOT_H, 0.08, 0.09, 0.09);
	var y = H - 15;
	if (varrendo) { rgbv(AC); texto("FIX… " + Math.min(anim.feitos, anim.total) + " de " + anim.total + " clips", 16, y, 13, true); return; }
	if (feito || (msgAviso && hover < 0)) { rgbv(OK); texto(cabeFim(msgAviso || "FIX FEITO", W - 32, 13, true), 16, y, 13, true); return; }
	if (!data) return;
	if (hover >= 0 && hover < rows.length) {
		var r = rows[hover], c = r.c;
		rgb(0.91, 0.91, 0.91); texto(cabe(r.t.name + (c ? " · " + (c.name || "") : ""), 520, 13, true), 16, y, 13, true);
		var info = "";
		if (!c) info = "fora da análise (" + r.t.excl + ") · IN inclui a faixa";
		else if (c.tipo == "midi") info = c.nFora ? "FIX leva cada nota fora para a nota da escala mais próxima" : "todas as notas na escala";
		else if (c.st == "fora") info = "FIX transpõe " + sinal(c.sug) + " semitons (Transpose do clip)" + (c.tst == "off" ? " e liga o WARP" : "");
		else if (c.st == "incerto") info = (c.sug ? "leitura fraca: FIX transpõe " + sinal(c.sug) + " st só se você clicar · " : "leitura fraca: só aviso · ") + "clareza " + Math.round((c.clar || 0) * 100) + "%";
		else if (c.tst == "off") info = "clip sem WARP: não acompanha o tempo do projeto · FIX liga o WARP";
		else if (c.tst == "x2" || c.tst == "x05") info = "o Live estica este clip " + (c.tst == "x2" ? "2x" : "pela metade") + " (" + c.bpmArq + " BPM): confira se o tempo foi lido pela metade/dobro";
		else info = "no tom e no tempo";
		rgb(0.62, 0.62, 0.65); textoD(cabeFim(info, W - 560, 12, false), W - 16, y, 12, false);
		return;
	}
	rgb(0.91, 0.91, 0.91);
	texto("FIX no clip = só ele · FIX ALL = todos os vermelhos (amarelo só no clique) · IN/OUT = faixa entra ou sai da análise", 16, y, 13, true);
	if (lay && lay.maxFirst > 0) { rgb(0.55, 0.55, 0.58); textoD("LINHAS " + (first + 1) + "–" + Math.min(rows.length, first + lay.vis) + " DE " + rows.length, W - 16, y, 12, false); }
}

// flanela amarela de pano, com barra costurada, passando em círculos sobre as linhas; brilho atrás
function desenhaFlanela(y, W, t) {
	var s = 41;
	function r2() { s = (s * 16807) % 2147483647; return s / 2147483647; }
	// brilho do que já foi lustrado (atrás = acima)
	for (var k = 0; k < 40; k++) {
		var bx = 20 + r2() * (W - 40), by = y - 30 - r2() * 60, rr = 1 + r2() * 2.5, a = 0.25 + 0.5 * Math.abs(Math.sin(t * 5 + k));
		rgb(1, 1, 0.85, a * 0.6); mgraphics.move_to(bx - rr * 2, by); mgraphics.line_to(bx + rr * 2, by); mgraphics.stroke();
		mgraphics.move_to(bx, by - rr * 2); mgraphics.line_to(bx, by + rr * 2); mgraphics.stroke();
	}
	// a flanela vai e volta na horizontal (movimento de lustrar) enquanto desce
	var cw = 260, ch = 70;
	var cx = W / 2 + Math.sin(t * 3.2) * (W / 2 - cw / 2 - 20), cyy = y + Math.cos(t * 6.4) * 6;
	var ang = Math.sin(t * 3.2 + 1) * 0.12;
	mgraphics.save();
	mgraphics.translate(cx, cyy);
	mgraphics.rotate(ang);
	caixaR(-cw / 2 + 6, -ch / 2 + 8, cw, ch, 10, [0, 0, 0], 0.35);
	caixaR(-cw / 2, -ch / 2, cw, ch, 10, [0.98, 0.80, 0.20]);
	// trama do pano
	rgb(0.85, 0.62, 0.08, 0.35); mgraphics.set_line_width(1);
	for (var xx = -cw / 2 + 8; xx < cw / 2 - 4; xx += 6) { mgraphics.move_to(xx, -ch / 2 + 4); mgraphics.line_to(xx, ch / 2 - 4); }
	mgraphics.stroke();
	// barra costurada (overloque laranja)
	rgb(0.93, 0.42, 0.10); mgraphics.set_line_width(3);
	mgraphics.rectangle_rounded(-cw / 2 + 5, -ch / 2 + 5, cw - 10, ch - 10, 7, 7); mgraphics.stroke();
	rgb(1, 1, 1, 0.22); mgraphics.rectangle_rounded(-cw / 2 + 10, -ch / 2 + 8, cw - 20, ch / 3, 6, 6); mgraphics.fill();
	// dobra/amassado da mão
	rgb(0.80, 0.58, 0.06, 0.5); mgraphics.set_line_width(2);
	mgraphics.move_to(-30, -ch / 2 + 10); mgraphics.line_to(-10, ch / 2 - 12); mgraphics.stroke();
	mgraphics.move_to(20, -ch / 2 + 12); mgraphics.line_to(34, ch / 2 - 10); mgraphics.stroke();
	mgraphics.restore();
}

// ---------------------------------------------------------------- animação (33 ms)
function passoAnim() {
	if (!anim) { tAnim.cancel(); return; }
	var dt = 0.033;
	anim.t += dt;
	var n = rows.length;
	if (anim.fimT > 0) {
		if (anim.t - anim.fimT > 2.0) {
			tAnim.cancel(); anim = null;
			if (pendente) load();
			pendente = 0;
		}
		mgraphics.redraw();
		return;
	}
	if (anim.y == null) anim.y = -1;
	var alvo = anim.motorFim ? n + 1.5 : anim.alvo;
	var falta = alvo - anim.y;
	if (falta > 0) {
		var v = Math.max(Math.max(4, n) / 6, Math.min(Math.max(4, n) / 1.4, falta * 3));
		anim.y = Math.min(alvo, anim.y + v * dt);
	}
	if (anim.motorFim && anim.y >= n + 1.5 - 1e-9) anim.fimT = anim.t;
	mgraphics.redraw();
}

// ---------------------------------------------------------------- mouse
function linhaEm(x, y) {
	if (!lay || y < TOP || y >= TOP + lay.listH || x > lay.W - SB_W - 4) return -1;
	var i = first + Math.floor((y - TOP) / lay.laneH);
	return i < Math.min(lay.n, first + lay.vis) ? i : -1;
}
function rolar(n) {
	if (!lay) return;
	var novo = Math.max(0, Math.min(lay.maxFirst, Math.round(n)));
	if (novo != first) { first = novo; mgraphics.redraw(); }
}
function onclick(x, y, but, cmd, shift) {
	arrasto = -1;
	for (var b = hits.length - 1; b >= 0; b--) {
		var hb = hits[b];
		if (x < hb.x || x > hb.x + hb.w || y < hb.y || y > hb.y + hb.h) continue;
		if (hb.tipo != "cmd") continue;
		var m = hb.msg;
		if (licCliqueLocal(m)) return;
		if (anim && m[0] != "lic_info") return;
		if (m[0] == "ui_tempo") cfg.tempo = m[1];
		if (m[0] == "fix_all" || m[0] == "scan" || m[0] == "undo" || m[0] == "fix") msgAviso = "";
		outlet(0, m);
		mgraphics.redraw();
		return;
	}
	if (!data || anim || !licPronta() || licInfo) return;
	if (lay && lay.maxFirst > 0 && x >= lay.W - SB_W - 4 && y >= TOP) {
		arrasto = y;
		rolar(lay.maxFirst * (y - TOP) / Math.max(1, lay.listH));
	}
}
onclick.local = 1;
function ondrag(x, y, but) {
	if (arrasto >= 0 && lay) {
		if (!but) { arrasto = -1; return; }
		rolar(lay.maxFirst * (y - TOP) / Math.max(1, lay.listH));
	}
}
ondrag.local = 1;
function onidle(x, y) {
	if (anim) return;
	var h = linhaEm(x, y);
	if (h != hover) { hover = h; mgraphics.redraw(); }
}
onidle.local = 1;
function onidleout() { if (hover != -1) { hover = -1; mgraphics.redraw(); } }
onidleout.local = 1;
function onwheel(x, y, wx, wy) {
	if (!lay || lay.maxFirst <= 0) return;
	rolar(first - (wy > 0 ? 3 : wy < 0 ? -3 : 0));
	hover = linhaEm(x, y);
}
onwheel.local = 1;
function onresize() { mgraphics.redraw(); }
