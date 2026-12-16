# Pedal Lab

Simulador de pedais, amplificadores e gabinetes de guitarra no navegador, com a interface de um editor de pedaleira. As fotos dos equipamentos de referência ficam em "Sobre o pedal".

```
npm install
npm run dev      # http://localhost:5180
npm run build    # gera a versão estática em dist/
npm run wasm     # recompila wasm/*.ts (só se você mudar esses arquivos)
```

Testado no Chromium (Chrome e Edge usam o mesmo motor). Firefox e Safari ainda não foram testados. Para tocar ao vivo, ligue a guitarra em uma interface de áudio e use fones.

"Baixar áudio" gera um WAV de 24 bits, estéreo, do riff ou arquivo atual já com o som do rig. Com a guitarra plugada, aparece o botão "Gravar". O volume do app não afeta o arquivo, que sai com pico em −1 dBFS.

Escolher um amp já traz o gabinete dele, e depois dá para pôr qualquer outro: clique no módulo CAB da cadeia ou em "Gabinete" ao lado de "Amp".

"EQ global" e o tempo (botão "Tap", tecla T ou valor digitado) ficam no topo, valem para todos os patches e são guardados no navegador. O EQ age depois de todo o rig e entra no áudio baixado. Os delays seguem o tempo em semínimas; a figura de cada pedal, ou "Livre", fica salva no patch.

"Cenas" guardam até quatro regulagens do mesmo patch: pedais ligados, knobs e volume. Troque nos botões acima da cadeia ou com as teclas 1 a 4. A cadeia não é recarregada, e ecos e reverbs soam até o fim.

"Igualar volume" deixa os patches com a mesma altura. O app toca sempre o mesmo riff por cada um e mede em LUFS (meta de −17). Um patch novo é medido ao abrir e de novo ao salvar; as cenas usam a medida da primeira.

A posição do microfone, na edição do gabinete, é uma aproximação por filtros sobre a resposta original, não outra gravação.

"Afinador" ocupa a tela toda, com afinações alternativas, Lá de 430 a 450 Hz e a opção de silenciar o som.

As capturas gravam uma regulagem só. Em volta dela, o Gain muda o sinal que entra e soma um estágio valvulado acima do meio do curso; Bass, Middle, Treble e Presence são filtros; o Master acima do meio satura a saída. É uma aproximação do circuito, não outra captura. Nas regulagens “Knob treinado”, o ganho é o do equipamento real.

## Capturas

O app traz capturas de pedais e amps da comunidade e aceita as suas, em pedais e amps: `.nam` (Neural Amp Modeler), `.json` de Proteus, NeuralPi e AIDA-X, ou um `.zip` com várias. As importadas ficam no navegador (IndexedDB); links de patch levam só o nome delas.

Para refazer a coleção a partir das bibliotecas originais, veja o começo de `tools/captures.mjs`. Depois, com `npm run dev` aberto, `await engine.calibrate()` no console mede os volumes que vão em `src/audio/levels.json`.

## Onde mexer

- `src/catalog.ts`: pedais, amps, gabinetes, riffs e linhas de sinal; o campo `cab` de cada amp diz qual gabinete vem com ele
- `tools/captures.mjs`: quais capturas da comunidade entram, com nome e desenho; gera `src/captures.json`
- `src/library.ts`: capturas importadas pelo usuário
- `src/looks.ts`: nome e família de cada modelo na tela
- `src/art/`: desenho da frente de cada pedal, amp e gabinete, feito em SVG e CSS a partir de fotos; as posições seguem a unidade real
- `src/global.ts`: EQ global e tempo, com a conta que liga o tempo a cada pedal
- `src/state.ts`: patches de fábrica; `trim` é o ajuste de volume de cada um, medido com `await engine.levelOf(rig)`
- `src/scenes.ts`: cenas do patch
- `src/audio/units.ts`: som de cada equipamento
- `public/engine/fx.js`: flanger e transposição de altura, em AudioWorklet
- `src/audio/drive.json`: quanto o volume de cada captura ou pedal muda ao longo do knob de ganho, medido com o riff “Brit” em 0, 2,5, 5, 7,5 e 10, primeiro com a guitarra direta e depois com a força de um pedal de drive; serve para o ganho mudar a saturação sem o volume pular
- `src/audio/trim.ts`: volume de cada equipamento em relação aos outros

## Licenças

O projeto inclui capturas e IRs sob GPL, então é distribuído sob GPL-3.0-or-later (`LICENSE-GPL-3.0.txt`).

- Motor NAM, riffs, IRs e amps A2: neural-amp-modeler-wasm, TONE3000 (MIT)
- Outras capturas: pelennor2170/NAM_models (GPL-3.0) e GuitarML/ToneLibrary (GPL-3.0), com os números arredondados para diminuir os arquivos
- Outros gabinetes: Guitarix (GPL-2.0 ou posterior)
- Fotos: Wikimedia Commons, com autor e licença de cada uma em `src/photos.json` e em "Créditos e licenças" no app
- Fontes: Archivo, Doto, Michroma e as dos letreiros listadas em `src/art/fonts.ts` (OFL 1.1); Yellowtail (Apache 2.0)

As marcas pertencem aos seus donos e identificam o equipamento que serviu de referência.
