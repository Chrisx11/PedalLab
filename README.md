# Pedal Lab

Simulador de pedais, amplificadores e gabinetes de guitarra no navegador, com a interface de um editor de pedaleira. As fotos dos equipamentos de referência ficam em "Sobre o pedal".

```
npm install
npm run dev      # http://localhost:5180
npm run build    # gera a versão estática em dist/
npm run wasm     # recompila wasm/wavenet.ts (só se você mudar esse arquivo)
```

Testado no Chromium (Chrome e Edge usam o mesmo motor). Firefox e Safari ainda não foram testados. Para tocar ao vivo, ligue a guitarra em uma interface de áudio e use fones.

"Baixar áudio" gera um WAV de 24 bits, estéreo, do riff ou arquivo atual já com o som do rig. Com a guitarra plugada, aparece o botão "Gravar". O volume do app não afeta o arquivo, que sai com pico em −1 dBFS.

## Onde mexer

- `src/catalog.ts`: pedais, amps, gabinetes, riffs e linhas de sinal
- `src/looks.ts`: nome, cor e desenho de cada modelo na tela
- `src/state.ts`: patches de fábrica
- `src/audio/units.ts`: som de cada equipamento
- `src/audio/trim.ts`: volume de cada equipamento em relação aos outros

## Licenças

O projeto inclui capturas e IRs sob GPL, então é distribuído sob GPL-3.0-or-later (`LICENSE-GPL-3.0.txt`).

- Motor NAM, riffs, IRs e amps A2: neural-amp-modeler-wasm, TONE3000 (MIT)
- Outras capturas: pelennor2170/NAM_models (GPL-3.0)
- Outros gabinetes: Guitarix (GPL-2.0 ou posterior)
- Fotos: Wikimedia Commons, com autor e licença de cada uma em `src/photos.json` e em "Créditos e licenças" no app
- Fontes: Archivo, Doto, Michroma e Shrikhand (OFL 1.1); Yellowtail (Apache 2.0)

As marcas pertencem aos seus donos e identificam o equipamento que serviu de referência.
