import { AMPS, CABS, PEDALS, photo } from '../catalog';

const Ext = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

export function Credits() {
  const photos = [
    ...PEDALS.filter((p) => photo(p.id)).map((p) => [`${p.brand} ${p.name}`, p.id]),
    ...AMPS.filter((a) => photo(a.id)).map((a) => [`${a.brand} ${a.name}`, a.id]),
    ...CABS.filter((c) => c.photo && !AMPS.some((a) => a.id === c.photo)).map((c) => [`Gabinete ${c.brand} ${c.name}`, c.photo]),
  ];
  return (
    <>
      <form method="dialog"><h2>Créditos e licenças</h2><button>Fechar</button></form>
      <h3>Som</h3>
      <ul>
        <li>Motor neural, riffs, respostas principais e amps NAM A2: <Ext href="https://github.com/tone-3000/neural-amp-modeler-wasm">neural-amp-modeler-wasm</Ext>, da TONE3000, licença MIT, sobre o Neural Amp Modeler de Steven Atkinson.</li>
        <li>Outras capturas de amps e pedais: <Ext href="https://github.com/pelennor2170/NAM_models">NAM_models</Ext>, por George B, Helga B, Jason Z, Keith B, Mikhail K, Peter N, Phillipe P, Roman A, Sascha S, Tim R e Tudor N, licença GPL v3.</li>
        <li>Capturas com knob de ganho treinado e outras no formato LSTM: <Ext href="https://github.com/GuitarML/ToneLibrary">ToneLibrary</Ext>, da GuitarML, licença GPL v3.</li>
        <li>Respostas marcadas como Guitarix: <Ext href="https://github.com/brummer10/guitarix">Guitarix</Ext>, licença GPL v2 ou posterior.</li>
        <li>Demais pedais: modelos escritos para este app, inspirados no comportamento dos circuitos. Não são réplicas medidas.</li>
      </ul>
      <h3>Fotos</h3>
      <p>Todas do Wikimedia Commons. O fundo foi removido e algumas tiveram a perspectiva corrigida.</p>
      <ul className="photos">
        {photos.map(([name, id]) => {
          const c = photo(id);
          return <li key={name}>{name}: <Ext href={c.page}>{c.author}</Ext>, {c.licenseUrl ? <Ext href={c.licenseUrl}>{c.license}</Ext> : c.license}</li>;
        })}
      </ul>
      <h3>Letras</h3>
      <p>Archivo, Doto, Michroma, Bruno Ace, Squada One, Lobster, Yesteryear, Damion, Norican, Alfa Slab One, Uncial Antiqua, Cinzel, Abril Fatface, Holtwood One SC, Caprasimo, Racing Sans One, Black Ops One, Anton, Righteous, New Rocker, Baumans, Orbitron, Oleo Script e Zen Dots, licença SIL Open Font 1.1. Yellowtail, licença Apache 2.0.</p>
      <p>Marcas e nomes de produtos pertencem aos seus donos e aparecem só para identificar os equipamentos. Este projeto não tem ligação com nenhum fabricante.</p>
    </>
  );
}
