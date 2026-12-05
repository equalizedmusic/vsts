# FLANELA (Max for Live)

Linha de limpeza do InsideStudioSP (VASSOURA, RODO, ESPANADOR, **FLANELA**). Confere se os clips melódicos estão no
tom (escala do projeto do Live 12) e no tempo, e ajusta com um clique.

**Status:** 0.1.0 TESTE (05/12/2026), sem licença (`LIC_TESTE = true`), sem `novidades/Flanela.md` de propósito
(o `release-max4live` publicaria release público).

| Arquivo | O que é |
|---|---|
| `flanela.js` | Motor ([v8]): escala/tempo do `live_set`, notas MIDI (`get_all_notes_extended` / `apply_note_modifications`), cromagrama do áudio num `buffer~`, Transpose/Warp, UNDO |
| `flanela_view.js` | Janela (jsui 1360×840): lista de clips, teclado da escala, FIX/FIX ALL/UNDO, chave IN/OUT, animação da flanela |
| `build-flanela.js` | Gera `Flanela.amxd` + js com o código comum de `../_comum` |
| `LEIA-ME.txt` | Vai no zip |

## Como decide

- **Fora da análise:** Drum Rack (`can_have_drum_pads` / `DrumGroupDevice`) ou nome de bateria/percussão/ruído; chave IN/OUT por faixa (guardada enquanto o device está aberto).
- **MIDI:** nota não mutada fora de `root_note + scale_intervals` = fora. FIX: nota da escala mais próxima (empate para baixo).
- **Áudio:** até 48 janelas FFT de 4096 (~11 kHz) no trecho que o clip toca; picos 60 Hz–2,1 kHz somados por nota (raiz da magnitude) → cromagrama já com o Transpose atual. `esc0` = energia na escala. OK ≥ 0,88. Testa −6..+5 st; FORA se a melhor melhora ≥ 0,08 e chega a ≥ 0,82. Clareza (7 notas mais fortes) < 0,22 = NO PITCH. Resto = UNSURE.
- **Tempo:** `warping = 0` → TEMPO (FIX liga). Warp markers das pontas dão o BPM que o Live supõe para o arquivo; 2x ou 0,5x do tempo do projeto → CHECK (só aviso).

## Testes

- `../_testes/sim-flanela.js` (Live falso, áudio sintético): `MOTOR=<build>/flanela.js node sim-flanela.js 0|1` (formato do dict de notas: objeto ou JSON).
- `../_testes/shot-flanela.js`: prévia da faixa e da janela (`PUPPETEER`, `CHROME`).

## NÃO testado no Live

Formato do `get_all_notes_extended` e do `apply_note_modifications` no LiveAPI do JS (o motor tenta objeto, JSON e
Dict e confere relendo), `scale_intervals`/`root_note`, `can_have_drum_pads`, `set("pitch_coarse")` e `set("warping")`,
leitura de tom em samples reais.
