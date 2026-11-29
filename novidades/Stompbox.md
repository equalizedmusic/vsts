# STOMPBOX — novidades

Pacote do instalador: `InsideStudioSP-Stompbox`. A versão é o primeiro título `## x.y.z` deste arquivo:
ela entra no plugin, no instalador e no release `stompbox-vx.y.z` do GitHub (com o texto da seção como nota).
Para lançar uma versão nova, escreva a seção nova AQUI EM CIMA, no mesmo commit da mudança.

## 0.3.0 — 2026-11-29
- **Pedal novo: MAMMOTH (sustain fuzz).** O fuzz de quatro transistores com o sustain de parede: um estágio de entrada
  (o SUSTAIN), dois estágios de clipagem iguais em cascata, com os diodos na realimentação, e o tom passivo que mistura
  um passa-baixa e um passa-alta, com o médio cavado em ~900 Hz no meio do knob. Knobs VOLUME, TONE e SUSTAIN. A chave
  MIDS escolhe entre **SCOOP**, o médio cavado clássico, e **FLAT**, que devolve o médio para a guitarra não sumir na banda.
- **BENDER mais liso:** a emenda entre as duas cabeças agora entra em fase com o que está tocando, procurando o
  melhor encaixe da onda antes de cada crossfade. A nota longa não ondula mais, principalmente em -1 e -2 OCT e em +1 e +2 OCT.
- **BENDER: modo HARMONY** (terceira posição da chave). O som original fica inteiro e soma uma segunda voz que vai do
  intervalo do calcanhar ao do bico. O SHIFT escolhe o par: -OCT/+OCT, -5TH/-4TH, +m3/+M3, +M3/+4TH, +4TH/+5TH, +5TH/+6TH
  e +5TH/+OCT. O MIX é o volume da segunda voz.
- **HALO SPRING refeito:** a mola agora espalha os graves no tempo a cada volta, como um tanque de três molas de
  verdade. O "piu-piu" e o "drip" ficam mais longos e mais reais. O nível e o tempo de decaimento continuam os mesmos.
- **TIDE com os filtros do chip analógico:** passa-baixa de dois polos antes e depois da linha de atraso, como no circuito
  original, e a saturação suave do chip. O chorus fica mais quente e mais redondo, sem o chiado de agudo.
- Dois presets novos: **J MASKIS** (MAMMOTH no talo num limpo alto) e **THIN LIZZI** (guitarras em terça com o
  BENDER em HARMONY).
- **Drives com diodos de verdade (HUMP, CLEARCUT, GRIT e MAMMOTH).** Até aqui a clipagem era uma curva fixa,
  perfeitamente simétrica. Agora cada par de diodos segue a lei do diodo, com o resistor e o capacitor do circuito em
  volta, e os dois diodos do par não são idênticos, como num pedal real. No HUMP o capacitor da realimentação faz o
  agudo clipar menos que o grave, o que deixa o overdrive mais macio. O drive ganha o 2º harmônico que faltava e
  responde mais à palhetada. O nível de cada pedal continua o mesmo.
- **AMP válvula por válvula.** O pré agora calcula cada 12AX7 do circuito: a curva da válvula, o resistor de placa e
  a fonte de cada estágio. Na nota forte a grade puxa corrente e carrega o capacitor de acoplamento, então a nota abre e
  o amp "engasga" de leve no talo, como um amp de verdade. O power virou um push-pull de verdade (6L6 ou EL34, conforme
  o modelo; o CHIME 30 em classe A) passando pelo transformador de saída, com a realimentação que o PRESENCE ajusta e a
  fonte que cede quando você bate forte (o sag). O power também conversa com o falante: o pico da ressonância do cone
  (o "tum" do palm mute) e a subida dos agudos da bobina, mais forte nos amps com pouca realimentação.
- **CAB 4x12 com a resposta gravada de uma caixa real** (Vintage 30 com SM57, gravação de domínio público). MIC POS e
  MIC DIST movem o microfone a partir da posição gravada. As caixas 1x12 e 2x12 seguem calculadas, agora com 21 ms de
  resposta e o que uma curva de frequência sozinha não tem: os outros falantes chegando ao microfone um pouco depois, a
  onda de trás da caixa aberta voltando da parede, as ressonâncias de dentro da caixa e os vales onde o cone quebra.
- O amp novo pede mais processamento: um preset comum usa cerca do dobro de CPU da versão anterior.
- Os presets antigos continuam no mesmo volume. O timbre dos drives, do amp e do cab muda como descrito acima.

## 0.2.3 — 2026-11-26
- **Ativação sem internet:** para o computador do estúdio que não fica na internet (ou nem tem placa de rede). Na tela
  de ativação, clique em **SEM INTERNET?** → **SALVAR CÓDIGO** e leve o arquivo num pen drive a um computador com internet;
  em **insidestudiosp.com.br/offline** digite o e-mail e o token e envie o arquivo. Volte com o arquivo **.isplic** e clique
  em **CARREGAR LICENÇA**: todos os seus plugins VST3/AU ficam ativados de uma vez nesse computador, sem vencer e sem
  precisar de internet. Trocou a placa-mãe ou formatou? Gere um arquivo novo.
- O som e as funções não mudam.

## 0.2.2 — 2026-11-25
- **Atualização automática:** o aviso de versão nova no pé da janela ganha o botão **ATUALIZAR**: o plugin baixa o
  instalador, confere a assinatura e o arquivo e instala sozinho. No Windows ele espera você fechar o DAW e roda o
  instalador (o Windows pede permissão uma vez); no Mac pede a senha de administrador e instala na hora. Depois é só
  abrir o DAW de novo. O **BAIXAR** pelo navegador continua lá para quem preferir.
- Vale a partir da próxima versão: esta ainda se instala pelo aviso de sempre.
- O som e as funções não mudam.

## 0.2.1 — 2026-11-24
- **Ativação automática:** se você já ativou outro plugin ou device InsideStudioSP neste computador, com o mesmo e-mail, este
  se ativa sozinho ao abrir, sem digitar o token. Se o seu e-mail não tem este pacote, a tela de ativação já abre com o
  e-mail preenchido e avisa. Desativar continua valendo: o plugin não se reativa sozinho depois.
- Aviso de autoria na tela da licença (© Rogerio Cardoso / InsideStudioSP).
- O som e as funções não mudam.

## 0.2.0 — 2026-11-08
- Versão oficial, à venda no site (R$ 24,90 na oferta de lançamento).
- Ativação por licença: na primeira vez o plugin pede o e-mail e o token da licença. O mesmo token vale em até 2 computadores, e desativar num computador libera a vaga para outro. Sem ativar, o plugin passa o som direto, sem processar.
- Menu ≡ MENU > Licença… mostra a licença ativa.
- O som, os pedais e os presets são os da 0.1.6.

## 0.1.6 — 2026-11-08
- Ainda TESTE (sem licença, fora do site).
- HUMP e CLEARCUT soavam como fuzz quebrado e sujo, e o som ia e voltava entre bom e "downsampler" (o 8x da 0.1.5
  não resolveu, e o HQ também não mudava nada). Eram duas causas, fora do oversampling:
  - O último clipe do pedal (o limite de 9 V, depois do TONE e do LEVEL) rodava na taxa do DAW. HUMP e CLEARCUT
    somam o sinal limpo com o clipado, como no circuito real: com a guitarra forte, a soma batia nesse clipe e
    dobrava. Agora ele roda no oversampling, nos quatro drives. A saturação do SQUASH também.
  - O filtro de volta para a taxa do DAW deixava passar 24–27 kHz (só −37 dB em 25 kHz). Esses harmônicos voltavam
    em 21–24 kHz, e o pedal seguinte ou o amp sujo os misturava com a nota, trazendo a sujeira para a faixa
    audível. Agora há um passa-baixa elíptico (−95 dB a partir de 24 kHz; passa até 20 kHz) antes de cada volta.
  - Medido com um seno de 2,6 kHz, efeitos de tempo desligados (sujeira fora do tom abaixo do som): TONY IOMI de 34
    para 75 dB, BRIAN MAIO de 36 para 75, BLUES CRUNCH de 55 para 75, CARLOS SANTANNA de 51 para 75. CLEARCUT do TONY
    sozinho: de 53 para 75 dB. O GRIT no máximo ganhou a banda do op-amp (16 kHz) na saída: de 40 para 54 dB.
- O nível dos pedais e dos presets não mudou. CPU: o pior caso (10 drives + amp em HQ) fica em ~29% de um núcleo.

## 0.1.5 — 2026-11-08
- Ainda TESTE (sem licença, fora do site).
- Distorção com cara de downsampler (HUMP, CLEARCUT, GRIT, WOOLLY e o AMP): os drives rodavam com oversampling 2x,
  pouco para o ganho deles, e o que passava de 24 kHz voltava como chiado fora do tom (aliasing). Agora o padrão
  é 8x e o HQ é 16x (antes 2x e 4x). Medido com o drive no máximo e uma nota de 1,1 kHz: o chiado fora do tom
  ficava só 27 a 38 dB abaixo do som; agora fica 44 a 51 dB abaixo. O nível dos pedais e dos presets não mudou.
  Custa mais CPU: nos presets, de 2 a 7% para 3 a 12% de um núcleo. O pior caso (10 drives + amp com HQ) usa ~31%.
- Instalador do Mac: o VST3 podia ficar na versão velha (só o AU atualizava). Agora o instalador apaga a cópia
  antiga do mesmo plugin que estiver na outra pasta (/Library ou ~/Library). O DAW carregava essa cópia no lugar
  da nova, mas o AU escolhe sozinho a mais nova. Ele também não pula mais o VST3 achando que "a mesma versão já
  está instalada".

## 0.1.4 — 2026-11-08
- Ainda TESTE (sem licença, fora do site).
- Seletor de pedais (adicionar/trocar): os pedais apareciam sem cor, quase transparentes. Agora aparecem inteiros.
- No board, o 1º knob de cada pedal (LEVEL, DRIVE, DIST, RATE, TIME, DECAY...) saía esmaecido. Agora sai igual aos outros.
  (Causa: a imagem pronta do knob/pedal herdava a transparência da última cor usada — LED aceso, fundo da célula.)
- Arrastar pedais entre as posições do board:
  - Pega pela alça ⋮⋮ ou pela faixa do nome no topo do pedal (além do corpo, fora dos knobs e chaves).
  - A linha amarela mostra o vão exato onde o pedal vai cair (antes ela errava uma posição ao arrastar para a direita).
  - Levando o pedal até a borda do board, ele rola sozinho para as posições escondidas (7 a 10 pedais).
  - O pedal arrastado acompanha o mouse; solto no mesmo lugar, nada muda.

## 0.1.3 — 2026-11-08
- Ainda TESTE (sem licença, fora do site).
- Textos que ainda encostavam, achados nas fotos da 0.1.2:
  - CLEARCUT e HALO: HEADROOM e o PLATE da chave ficavam na mesma linha dos rótulos dos knobs; a chave desceu.
  - Etiqueta BYPASS colada no nome do pedal no topo (CHORUS / VIBRATO): agora com folga.
  - AMP + CAB OFF: o aviso ficava em cima da placa do amp; agora vai numa faixa própria abaixo dela.
  - TUNER grande: os cents saíam com 6 casas (-0.156637); agora inteiro. Fundo do TUNER sem transparência.

## 0.1.2 — 2026-11-07
- Ainda TESTE (sem licença, fora do site).
- Tela muito mais leve: as peças (fundo, pedais, amp, cab, knobs) ficam prontas na memória e só os medidores, o LED
  do gate e o afinador são repintados 30 vezes por segundo. Knob e pedal respondem na hora e o Ableton não engasga
  mais com a janela aberta. O motor de áudio não tem atraso (só o BENDER, quando pisado).
- Textos que encavalavam: pedais de 4 knobs (SQUASH, CLEARCUT, ECHO, HALO) em 2 fileiras; HEADROOM e a chave do HALO
  com folga; "AMP + CAB" virou botão ON/OFF; BYPASS virou etiqueta no topo do pedal; rótulos encolhem para caber.
- AFINADOR fixo na entrada, ao lado do INPUT: nota, barra de cents e "afinado" em verde. Não corta o som; clicar
  nele abre o TUNER grande (que deixa a saída muda).
- Som refeito pelos circuitos de referência:
  - AMP: BASS/MID/TREBLE são o tone stack de cada amp (Fender, Marshall, Vox, britânico encorpado e high-gain),
    entre o pré e a potência, com os knobs interagindo como no amp real; PRESENCE na potência; CHIME 30 classe A.
  - CAB: cada caixa é uma resposta de impulso gerada da curva do falante (1x12 aberto, 2x12, 4x12), sem latência.
  - HUMP = Tube Screamer, GRIT = RAT (CLASSIC diodos / MODERN LEDs), WOOLLY = Fuzz Face (GE macio e assimétrico, SI
    mais duro), CLEARCUT = Klon, SQUASH = Dyna/Ross, QUACK = Cry Baby.
  - Os 24 presets renivelados.

## 0.1.1 — 2026-11-07
- Ainda TESTE (sem licença, fora do site).
- Pedal novo: BENDER (pitch shifter de pedal, categoria PITCH no seletor). Arraste o pedal: calcanhar = som normal,
  bico = o intervalo do SHIFT (-2 OCT, -1 OCT, -5TH, +4TH, +5TH, +1 OCT, +2 OCT). MIX 10 = só o som deslocado.
  Chave WHAMMY/DETUNE: no DETUNE o pedal dá até 30 cents de dobra (uma voz acima à esquerda, outra abaixo à direita).
  O intervalo que está soando aparece no pé do pedal. Só o som deslocado tem atraso (16 a 32 ms, como nos pedais
  de pitch clássicos); no calcanhar ele sai sem atraso.
- Presets com o nome do guitarrista "de brincadeira": JHON MORELO (agora com o BENDER no +2 OCT, é só pisar), SDASH,
  JHON FRUSHANTE, DAVID GILMOR, JIMMY HENDRIQUES, LINKIN PARQUE, TONY IOMI, ZAKK WAILD.
- 12 presets novos de timbres famosos: KURT COBAINHO, THE EJ, STEVIE RAY VAUGHAM, EDDIE VAN HALLEN, JACK WHITTE
  (oitava abaixo no BENDER), KIRK HAMETT, MARK KNOPFLA, BILLY CORGANN, BRIAN MAIO, ANGUS YOUNGUE, CARLOS SANTANNA e
  JONNY GREENWOODY. Total: 24 presets, todos nivelados.

## 0.1.0 — 2026-11-07
- Primeira versão do STOMPBOX, para TESTE (ainda sem ativação por licença e fora do site): pedalboard de guitarra.
- Até 10 pedais em série (6 à vista, com rolagem), da esquerda para a direita, ligados por cabos. O "+" da posição
  livre abre o seletor (filtro por DINÂMICA, DRIVE, FILTRO, MODULAÇÃO, TEMPO, AMBIÊNCIA). Arraste o pedal para
  trocar a ordem; botão direito: trocar, duplicar, knobs no padrão, mover, remover. O mesmo pedal pode repetir.
- Os 10 pedais (nomes próprios; o som segue os circuitos clássicos):
  SQUASH (compressor OTA: LEVEL, SUSTAIN, ATTACK, BLEND), HUMP (overdrive verde com corcova de médios: DRIVE, LEVEL,
  TONE), CLEARCUT (overdrive transparente, limpo + clipado: GAIN, TREBLE, VOLUME, BASS, HEADROOM LOW/HIGH), GRIT
  (distorção de op-amp: DIST, FILTER, VOLUME, CLASSIC/MODERN), WOOLLY (fuzz de dois transistores: VOLUME, FUZZ, GE/SI),
  QUACK (wah: o PEDAL arrasta, Q, RANGE, PEDAL/AUTO), SWIRL (phaser de 4 estágios: SPEED, FEEDBACK, VINTAGE/MODERN),
  TIDE (chorus/vibrato de BBD: RATE, DEPTH, MIX), ECHO (delay BBD ou fita: TIME, FEEDBACK, MIX, MOD) e HALO
  (reverb SPRING/PLATE/HALL: DECAY, TONE, MIX, PRE-DLY).
- AMP no fim da cadeia, 5 modelos: BLONDE 65 (clean americano), CHIME 30 (classe A), PLEX 68 (crunch britânico),
  CITRUS (britânico encorpado) e IRON HG (high-gain moderno); GAIN, BASS, MID, TREBLE, PRESENCE, MASTER e
  CLEAN/DIRTY. CAB 1x12 OPEN, 2x12 ou 4x12, mic DYN/RIBBON, MIC POS e DISTANCE. AMP + CAB desliga para usar um amp
  de verdade.
- INPUT, NOISE GATE (THRESHOLD, RELEASE) e OUTPUT com medidores. SYNC: o TIME do ECHO vira divisão do BPM do DAW
  (1/32 a 1/2 pontuada) e o SPEED/RATE do SWIRL e do TIDE também. TUNER (a saída fica muda enquanto afina).
  HQ: drives, fuzz e amp com oversampling 4x (o normal é 2x). A/B: dois boards na memória (botão direito copia).
- 12 presets de fábrica: INIT, BLUES CRUNCH, KILL SWITCH, TOP HAT, FUNK EDGE, SKY LEAD, '67 FUZZ, HYBRID WALL,
  DOOM RIFF, BERSERKER, AMBIENT SWELL e CHIME JANGLE. SAVE grava presets do usuário (menu do visor > Meus presets).
- Sem latência. Entrada mono ou estéreo (vira mono, como a guitarra); chorus, delay e reverb abrem para estéreo.
