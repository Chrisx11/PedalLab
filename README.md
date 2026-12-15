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

"EQ global" e o tempo (botão "Tap", tecla T ou valor digitado) ficam no topo, valem para todos os patches e são guardados no navegador. O EQ age depois de todo o rig e entra no áudio baixado. Os delays seguem o tempo em semínimas; a figura de cada pedal, ou "Livre", fica salva no patch.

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
- `src/state.ts`: patches de fábrica
- `src/audio/units.ts`: som de cada equipamento
- `src/audio/trim.ts`: volume de cada equipamento em relação aos outros

## Licenças

O projeto inclui capturas e IRs sob GPL, então é distribuído sob GPL-3.0-or-later (`LICENSE-GPL-3.0.txt`).

- Motor NAM, riffs, IRs e amps A2: neural-amp-modeler-wasm, TONE3000 (MIT)
- Outras capturas: pelennor2170/NAM_models (GPL-3.0) e GuitarML/ToneLibrary (GPL-3.0), com os números arredondados para diminuir os arquivos
- Outros gabinetes: Guitarix (GPL-2.0 ou posterior)
- Fotos: Wikimedia Commons, com autor e licença de cada uma em `src/photos.json` e em "Créditos e licenças" no app
- Fontes: Archivo, Doto, Michroma e as dos letreiros listadas em `src/art/fonts.ts` (OFL 1.1); Yellowtail (Apache 2.0)

As marcas pertencem aos seus donos e identificam o equipamento que serviu de referência.
