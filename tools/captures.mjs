// Brings community captures into the app: copies the chosen files to public/nam with
// shorter numbers and writes src/captures.json, which the catalog reads.
//
//   git clone https://github.com/pelennor2170/NAM_models
//   git clone https://github.com/GuitarML/ToneLibrary
//   node tools/captures.mjs <NAM_models> <ToneLibrary>
//
// Both libraries are GPL-3.0. A file starting with "P:" or "N:" comes from the
// Proteus or NeuralPi folder of ToneLibrary; a trailing "*" marks a capture
// trained with its gain knob.
import fs from 'node:fs';

const DRIVE = 'Drive', DIST = 'Fuzz e distorção', DYN = 'Dinâmica', CLEAN = 'Limpos', CRUNCH = 'Crunch', HIGH = 'Alto ganho';
const M77 = 'Tudor N MXR M77 Custom Badass Modified OD Tone@', EP = 'Tudor N Demonfx Dual Boost - Xotic EP boost side Knob@5_SW1@';
const MAG = 'Tim R Magnatone Super 59 ', J900 = 'Tim R JCM90050WDualVerb', SPL = 'Tim R Splawn Pro Mod G10 ', DSM = 'Sascha S DirtyShirleyMini_';

// id, brand, name, group | short name, what it is | about | voices: label → file
const pedals = [
  ['ts9', 'Ibanez', 'TS9 Tube Screamer', DRIVE, 'Ibanez TS9', 'Overdrive', 'O irmão mais aberto do TS808. Empurra qualquer amp valvulado.', { 'Knob treinado': 'P:TS9_DriveKnob*', 'Padrão': 'Tim R TS9', 'Mais drive': 'Tim R TS9 Driven' }],
  ['od808', 'Maxon', 'OD808 Overdrive', DRIVE, 'Maxon OD808', 'Overdrive', 'Corta o grave e empurra o médio. Clássico para apertar amps de metal.', { Captura: 'Phillipe P Maxon-OD808-Feather-ESR0,001' }],
  ['sd805', 'Seymour Duncan', '805 Overdrive', DRIVE, 'Seymour Duncan 805', 'Overdrive', 'Pensado para deixar a distorção do amp mais justa.', { Captura: 'Tim R Seymour Duncan 805' }],
  ['m77', 'MXR', 'M77 Custom Badass Modified OD', DRIVE, 'MXR Modified O.D.', 'Overdrive', 'Boost de médios com controle de grave. Quatro regulagens capturadas.', { 'Tone 5': `${M77}5_Output@10_Gain@0_100HZ@2_Bump@off ESR_0.0018_lite`, 'Tone 6,5': `${M77}6.5_Output@10_Gain@0_100HZ@2_Bump@off ESR_0.0010_lite`, 'Tone 10': `${M77}10_Output@10_Gain@0_100HZ@2_Bump@off ESR_0.0008_lite`, 'Com Bump': `${M77}6.5_Output@10_Gain@0_100HZ@2_Bump@on ESR_0.0018_lite` }],
  ['precision', 'Horizon Devices', 'Precision Drive', DRIVE, 'Horizon Precision Drive', 'Overdrive', 'Ataque seletivo para riffs rápidos em afinação baixa.', { 'Attack 4': 'Phillipe P Precision-Drive-Att4-Feather-ESR0,001', Aberto: 'Phillipe P Precision-Drive-Feather-ESR0,001', 'Clone PCB': 'Tudor N Precision Drive (pedalPCB) Vol@6_Drv@0_Brgt@5.5_Atk@4_ESR_0.0004_lite' }],
  ['grind', 'Fortin', 'Grind Mini', DRIVE, 'Fortin Grind', 'Boost', 'Boost agressivo de médio-agudo para metal moderno.', { Captura: 'Tudor N Fortin Grind Mini Knob @ 5 ESR_0.0012_lite' }],
  ['f33', 'Fortin', '33 (clone DemonFX)', DRIVE, 'Fortin 33', 'Boost', 'Boost apertado com corte de grave. A captura é de um clone.', { Captura: 'Tudor N Demonfx Dual Boost - Fortin 33 side Knob@5 ESR_0.0017_lite' }],
  ['epb', 'Xotic', 'EP Booster (clone DemonFX)', DRIVE, 'Xotic EP Booster', 'Boost', 'Engorda o som sem distorcer muito. As chaves mudam grave e brilho.', { 'Chaves ↓↓': `${EP}down_SW2@down ESR_0.0013_lite`, 'Chaves ↓↑': `${EP}down_SW2@up ESR_0.0026_lite`, 'Chaves ↑↓': `${EP}up_SW2@down ESR_0.0016_lite`, 'Chaves ↑↑': `${EP}up_SW2@up ESR_0.0023_lite` }],
  ['plumes', 'EarthQuaker Devices', 'Plumes (clone)', DRIVE, 'EarthQuaker Plumes', 'Overdrive', 'Overdrive verde com chave de clipagem. A captura é de um clone.', { 'Chave 1': 'Keith B PlumesClone_maxG_t5_switch1', 'Chave 3': 'Keith B PlumesClone_maxG_t5_switch3' }],
  ['dirtytree', 'DirtyTree', 'DT-33 e DT-TC', DRIVE, 'Dirty Tree', 'Boost', 'Dois boosts artesanais para deixar o alto ganho mais definido.', { 'DT-33': 'Peter N DirtyTree DT-33_V7_Lite_ESR-0.0001', 'DT-TC': 'Peter N DirtyTree DT-TC_V7_L3_H7_Lite-ESR-0.0001_(v1)' }],
  ['barber', 'Barber', 'Gain Changer', DRIVE, 'Barber Gain Changer', 'Overdrive', 'Vai do quase limpo ao crunch cheio.', { 'Knob treinado': 'P:Barber_GC_GainKnob*' }],
  ['benson', 'Benson', 'Chimera', DRIVE, 'Benson Preamp', 'Overdrive', 'Responde ao toque como um amp pequeno no limite.', { 'Knob treinado': 'P:Benson_Chimaira_pedal_GainKnob*' }],
  ['bblue', 'Bogner', 'Ecstasy Blue', DRIVE, 'Bogner Ecstasy Blue', 'Overdrive', 'O canal de crunch de um amp boutique, em forma de pedal.', { 'Knob treinado': 'P:Bogner_EcstasyBlue_GainKnob*' }],
  ['protein', 'Browne Amplification', 'Protein', DRIVE, 'Browne Protein', 'Overdrive duplo', 'Dois overdrives em uma caixa, um azul e um verde.', { 'Azul, knob treinado': 'P:ProteinBlue_pedal_DriveKnob*', 'Verde, knob treinado': 'P:ProteinGreen_pedal_DriveKnob*' }],
  ['xbb', 'Xotic', 'BB Preamp', DRIVE, 'Xotic BB Preamp', 'Overdrive', 'Overdrive gordo, bom para solo de blues rock.', { 'Knob treinado': 'P:XoticBB_pedal_GainKnob*' }],
  ['tumnus', 'Wampler', 'Tumnus', DRIVE, 'Wampler Tumnus', 'Overdrive', 'A receita do Klon Centaur em uma caixa menor.', { 'Ganho alto': 'N:WamplerTumnus_highGain' }],
  ['countess', 'Victory', 'V1 The Countess', DRIVE, 'Victory V1 Countess', 'Overdrive', 'Canal de amp inglês em pedal, com médio cheio.', { 'Knob treinado': 'P:Victory_CountessOD_GainKnob*' }],
  ['smallbox', 'Friedman', 'Small Box', DRIVE, 'Friedman Small Box', 'Overdrive', 'Rock clássico britânico com ganho de sobra.', { 'Knob treinado': 'P:FriedmanSmallBox_GainKnob*' }],
  ['ethos', 'Custom Tones', 'Ethos, canal Lead', DRIVE, 'Custom Tones Ethos', 'Pré em pedal', 'Solo fluido e vocal, no estilo dos amps boutique americanos.', { 'Knob treinado': 'P:EthosLeadChan_GainKnob*' }],
  ['mxr78', 'MXR', "M78 Custom Badass '78 Distortion", DIST, "MXR '78 Distortion", 'Distorção', 'Distorção dos anos 70 com grave mais firme.', { 'Knob treinado': 'P:MXR78_pedal_DistKnob*' }],
  ['revv', 'Revv', 'G4', DIST, 'Revv G4', 'Distorção', 'Alto ganho moderno, denso e articulado.', { 'Knob treinado': 'P:RevvG4_Red_DriveKnob*' }],
  ['os2', 'Boss', 'OS-2 OverDrive/Distortion', DIST, 'Boss OS-2', 'Overdrive e distorção', 'Mistura overdrive e distorção na mesma caixa.', { Captura: 'Helga B Boss OS-2' }],
  ['slop', 'Soldano', 'Super Lead Overdrive (pedal)', DIST, 'Soldano SLO', 'Distorção', 'Ganho de cabeçote californiano em uma caixa pequena.', { Captura: 'Jason Z Soldano - Super Lead Overdrive pedal nice crunchy rhythm tone' }],
  ['crunchbox', 'MI Audio', 'Crunch Box', DIST, 'MI Audio Crunch Box', 'Distorção', 'Som de cabeçote britânico quente, direto do pedal.', { 'Ganho alto': 'N:MIAudio_Crunchbox_highGain', 'Ganho médio': 'N:MIAudio_Crunchbox_midGain' }],
  ['jugend', 'God City Instruments', 'Jugendstil', DIST, 'God City Jugendstil', 'Distorção', 'Distorção crua para hardcore e metal.', { Captura: 'Helga B GCI Jugendstil' }],
  ['axeg', 'PAiA', 'Axe Grinder', DIST, 'PAiA Axe Grinder', 'Distorção', 'Distorção de kit para montar, áspera e barata no melhor sentido.', { 'Ganho alto': 'N:PAiA_AxeGrinder_highDist' }],
  ['cock', 'Electro-Harmonix', 'Cock Fight', DIST, 'EHX Cock Fight', 'Fuzz', 'Fuzz com filtro vocal parado em uma posição.', { 'Drive alto': 'N:EH_CockFight_highDrive' }],
  ['ceres', 'KSR', 'Ceres e Vesta', DIST, 'KSR Ceres', 'Pré em pedal', 'Dois prés de alto ganho, dois canais de cada.', { 'Ceres azul': 'Jason Z KSR CERES - light blue channel - all noon EQ', 'Ceres roxo': 'Jason Z KSR CERES - purple channel - all noon EQ', 'Vesta azul': 'Jason Z KSR VESTA - light blue channel - all noon EQ', 'Vesta roxo': 'Jason Z KSR VESTA - purple channel - all noon EQ' }],
  ['dp3x', 'Tech 21', 'dUg DP-3X', DIST, 'Tech 21 dUg DP-3X', 'Pré de baixo', 'Pré de baixo com drive. Em guitarra grave, vira um rosnado.', { 'Tudo no máximo': 'Jason Z Tech21 dUg DP3X bass preamp pedal all dimed no shift' }],
  ['rocket', 'Rockman', 'XPR', DIST, 'Rockman XPR', 'Pré de estúdio', 'O som comprimido do rock de arena dos anos 80. Use com um amp limpo.', { 'Distorção': 'P:RockmanXPR_HighGain', Limpo: 'N:RockmanXPR_Clean', 'Acústico': 'P:RockmanAcoustic_Pedal' }],
  ['xcomp', 'Xotic', 'SP Compressor', DYN, 'Xotic SP Compressor', 'Compressor', 'Compressão suave que deixa o limpo mais cheio.', { Captura: 'P:XComp_Pedal', 'Outra unidade': 'N:XoticCompSP' }],
];

// id, brand, name, group, cabinet | short name | about | voices
const amps = [
  ['bjr', 'Fender', 'Blues Junior', CLEAN, 'bjrcab', 'Fender Blues Junior', 'Combo pequeno que limpa e rosna conforme o volume.', { 'Volume treinado': 'P:BluesJrAmp_VolKnob*' }],
  ['princ', 'Fender', 'Princeton', CLEAN, 'princeton', 'Fender Princeton', 'O limpo doce dos combos pequenos de gravação.', { Limpo: 'P:PrincetonAmp_Clean', 'Volume alto': 'N:FenderPrinceton_highLevel' }],
  ['dumble', 'Dumble', 'Overdrive Special (kit)', CLEAN, 'dumblecab', 'Dumble ODS', 'Limpo sedoso e lead que canta. Capturas de amps montados a partir de kit.', { Limpo: 'N:DumbleClone_clean', 'Ganho baixo': 'P:DumbleKit_LowG_DirectOut', 'Ganho médio': 'N:DumbleClone_medGain', 'Ganho alto': 'P:DumbleKit_HighG_DirectOut' }],
  ['mag59', 'Magnatone', 'Super Fifty-Nine MkII', CRUNCH, 'magnatone', 'Magnatone Super 59', 'Crunch clássico dos anos 60, do brilho ao talo.', { 'Canal 1': `${MAG}Mkii Ch1 Norm`, 'Canal 1 brilho': `${MAG}Mkii Ch1 Br`, 'Canal 2': `${MAG}Mkii Ch2 Norm`, 'Canal 2 brilho': `${MAG}Mkii Ch2 Br`, 'Em ponte': `${MAG}MKii Bridged Blend`, Empurrado: `${MAG}Mkii Pushed`, 'No talo': `${MAG}Mkii Max'd` }],
  ['sc30', 'Matchless', 'SC-30', CRUNCH, 'sc30cab', 'Matchless SC-30', 'Classe A boutique: brilho, corpo e muita dinâmica.', { 'Canal 1': 'P:MatchlessSC30_Ch1_DirectOut' }],
  ['v4', 'Victory', 'V4 The Countess', CRUNCH, 'victory', 'Victory V4 Countess', 'Pré e potência ingleses com médio presente.', { Captura: 'George B V4 Countess 300eps' }],
  ['kong', 'Ceriatone', 'King Kong', CRUNCH, 'ceriatone', 'Ceriatone King Kong', 'Três décadas de rock britânico no mesmo cabeçote.', { 'Canal 1': 'George B Ceriatone King Kong Channel 1 60s mode', 'Anos 60': 'George B Ceriatone King Kong  chan2 60s br sw2 L', 'Anos 70': 'George B Ceriatone King Kong chan2 70s both br sw L', 'Anos 80': 'George B Ceriatone King Kong Channel 2 80s mode both br sw R', Solo: 'George B Ceriatone King Kong  KK Ch2 60s solo 80s' }],
  ['mol50', 'Ceriatone', 'Molecular 50', HIGH, 'ceriatone', 'Ceriatone Molecular 50', 'Britânico modificado, com ganho empilhado.', { Captura: 'Tudor N Ceriatone Molecular 50' }],
  ['sovtek', 'Sovtek', 'MIG-50', CRUNCH, 'sovtekcab', 'Sovtek MIG-50', 'Cabeçote russo simples e barulhento. Adora pedal na frente.', { Captura: 'Mikhail K Sovtek MIG50' }],
  ['dsm', 'Friedman', 'Dirty Shirley Mini', CRUNCH, 'friedman', 'Friedman Dirty Shirley', 'Rock dos anos 70 em um cabeçote pequeno.', { Limpo: `${DSM}Clean_B1_M6_T7_MV10_G4`, 'Ganho baixo': `${DSM}lowDrive_G6_GainStrucLow`, 'Crunch 4': `${DSM}crunch_B4_M5.5_T6_MV6_G4_GS_high`, 'Crunch 6': `${DSM}crunch_G6`, 'Crunch 8': `${DSM}crunch_G8` }],
  ['ht40', 'Blackstar', 'HT-40', CRUNCH, 'ht40cab', 'Blackstar HT-40', 'Limpo redondo e canal de ganho versátil.', { Limpo: 'P:BlackstarHT40_AmpClean', 'Ganho alto': 'P:BlackstarHT40_AmpHighGain' }],
  ['jcm900', 'Marshall', 'JCM900 Dual Reverb', CRUNCH, 'marshall', 'Marshall JCM900', 'Os anos 90 britânicos, mais ásperos e abertos.', { 'Canal A, 4': `${J900}ChAG4`, 'Canal A, 8': `${J900}ChAG8`, 'Canal B, 8': `${J900}ChBG8`, 'Canal B, 12': `${J900}ChBG12`, 'Canal B, 16': `${J900}ChBG16`, 'Canal B, 20': `${J900}ChBG20` }],
  ['jcm2000', 'Marshall', 'JCM2000', HIGH, 'marshall', 'Marshall JCM2000', 'Do limpo ao lead saturado, com grave cheio.', { Limpo: 'Tim R JCM2000 Clean', Crunch: 'Tim R JCM2000 Crunch', 'Lead 6': 'Tim R JCM2000 L2 G6', 'Lead 8': 'Tim R JCM2000 L2 G8' }],
  ['jvm', 'Marshall', 'JVM', HIGH, 'marshall', 'Marshall JVM', 'Quatro canais, do limpo ao ganho moderno.', { 'Limpo verde': 'Phillipe P JVM-CL-GR-NoDrive-ESR0,005', 'Crunch laranja': 'Phillipe P JVM-CR-OR-NoDrive-ESR0,017', 'OD1 verde': 'Phillipe P JVM-OD1-GR-NoDrive-ESR0,015', 'OD2 vermelho': 'Phillipe P JVM-OD2-RD-NoDrive-ESR0,003' }],
  ['splawn', 'Splawn', 'Pro Mod', HIGH, 'splawncab', 'Splawn Pro Mod', 'Três marchas de ganho sobre a base britânica.', { '1ª marcha': `${SPL}Gear 1`, '2ª marcha': `${SPL}Gear 2`, '3ª marcha': `${SPL}Gear 3`, 'Segundo OD': `${SPL}Gear 3 OD2` }],
  ['jet', 'Jet City', 'Amplification (Soldano)', HIGH, 'jetcab', 'Jet City', 'Ganho californiano direto ao ponto, em quatro níveis.', { 'Ganho 2': 'Tim R Jet City G2', 'Ganho 4': 'Tim R Jet City G4', 'Ganho 5': 'Tim R Jet City G5', 'Ganho 6': 'Tim R Jet City G6' }],
  ['slo', 'Soldano', 'SLO', HIGH, 'soldano', 'Soldano SLO-100', 'O lead que definiu o alto ganho dos anos 80 e 90.', { Crunch: 'N:Soldano_crunch', 'Ganho alto': 'N:Soldano_highGain' }],
  ['gh100', 'Laney', 'GH100S', HIGH, 'laney', 'Laney GH100S', 'Peso inglês, com médio grosso para riffs lentos.', { 'Baixo, crunch': 'Phillipe P LaneyGH100S-Lo-CrunchGain-ESR0,024', 'Baixo, no limite': 'Phillipe P LaneyGH100S-Lo-AfterBreakUp-ESR0,001', 'Alto, médio': 'Phillipe P LaneyGH100S-Hi-MidGain-ESR0,003', 'Alto, cheio': 'Phillipe P LaneyGH100S-Hi-HiNoon-ESR0,024' }],
  ['mk2b', 'Mesa/Boogie', 'Mark IIB', HIGH, 'mk2bcab', 'Mesa Mark IIB', 'A fase de transição californiana: limpo aberto, lead cremoso.', { Limpo: 'N:MesaBoogieMk2b_Clean', Crunch: 'N:MesaBoogieMk2b_Crunch', 'Ganho alto': 'N:MesaBoogieMk2b_highGain' }],
  ['mk2c', 'Mesa/Boogie', 'Mark IIC+', HIGH, 'mk2ccab', 'Mesa Mark IIC+', 'O lead apertado do thrash clássico.', { 'Drive treinado': 'P:Mesa_IICplus_DriveKnob_DirectOut*', 'Drive 8': 'P:MesaIICplus_Drive8_5EQoff' }],
  ['st22', 'Mesa/Boogie', 'Studio .22', HIGH, 'st22cab', 'Mesa Studio .22', 'Combo californiano pequeno, bom em casa e no estúdio.', { Limpo: 'N:MesaBoogie_Studio22_Clean', 'Ganho alto': 'N:MesaBoogie_Studio22_highGain' }],
  ['minirec', 'Mesa/Boogie', 'Mini Rectifier', HIGH, 'mesa', 'Mesa Mini Rectifier', 'Grave largo e distorção densa dos anos 90 e 2000.', { 'Ganho alto': 'P:MesaMiniRec_HighGain_DirectOut' }],
  ['p5150', 'Peavey', '5150', HIGH, 'p5150cab', 'Peavey 5150', 'O block letter original: ganho sem fim.', { Lead: 'Helga B 5150 BlockLetter - NoBoost' }],
  ['p5152', 'Peavey', '5150 II', HIGH, 'p5150cab', 'Peavey 5150 II', 'Limpo utilizável, crunch seco e lead feroz.', { Limpo: 'Tim R 5152 Clean ish', Crunch: 'Tim R 5152 Crunch No Boost', Lead: 'Tim R 5152 Lead No Boost' }],
  ['p6534', 'Peavey', '6534+', HIGH, 'p6534cab', 'Peavey 6534+', 'A receita do 6505+ com médios mais britânicos.', { Lead: 'Helga B 6534+ No Boost' }],
  ['iii', 'EVH', '5150 III', HIGH, 'evh', 'EVH 5150 III', 'Canais azul e vermelho de um padrão do metal atual.', { Azul: 'Helga B III Blue - NoBoost', Vermelho: 'Helga B III Red - NoBoost' }],
  ['jsx', 'Peavey', 'JSX', HIGH, 'jsxcab', 'Peavey JSX', 'Lead suave para solos, com crunch bem definido.', { Crunch: 'Helga B JSX-Crunch-NoBoost-0,004', Ultra: 'Helga B JSX Ultra - No Boost' }],
  ['xxx', 'Peavey', 'XXX', HIGH, 'xxxcab', 'Peavey XXX', 'Equalização extrema e muito grave.', { 'Válvulas KT77': 'Helga B XXX-KT77-NoBoost' }],
  ['bug1990', 'Bugera', '1990', HIGH, 'bugera', 'Bugera 1990', 'Britânico dos anos 90 em versão acessível.', { Lead: 'Phillipe P Bug1990-Lead-NoDrive-ESR0,004' }],
  ['bug333', 'Bugera', '333', HIGH, 'bugera', 'Bugera 333', 'Três canais com o ataque dos amps americanos de metal.', { Limpo: 'Phillipe P Bug333-Clean-ESR0,002', Crunch: 'Phillipe P Bug333-Crunch-NoDrive-ESR0,002', Lead: 'Phillipe P Bug333-Lead-NoDrive-ESR0,004' }],
  ['bug6262', 'Bugera', '6262', HIGH, 'bugera', 'Bugera 6262', 'Ganho cheio e médio firme, no estilo do 5150 II.', { Crunch: 'Phillipe P Bugera6262-Crunch-NoDrive-ESR0,002', Lead: 'Phillipe P Bugera6262-Lead-NoDrive-ESR0,009' }],
  ['yerasov', 'Yerasov', 'Meshuggah', HIGH, 'yerasovcab', 'Yerasov Meshuggah', 'Russo, seco e preciso para riffs sincopados.', { Lead: 'Roman A YERASOV_MESHUGGAH' }],
  ['drift', 'Driftwood', 'Purple Nightmare', HIGH, 'driftcab', 'Driftwood Purple Nightmare', 'Boutique alemão de alto ganho, denso e polido.', { 'Ganho baixo': 'Tudor N Driftwood Nightmare Low Gain' }],
];

// New voices for gear that was already in the catalog.
const extra = {
  ts808: { 'Só boost': 'Tudor N Ibanez Tube Screamer Mini Tone@8_Level@8_Overdrive@0 ESR_0.0004_lite', 'Boost aberto': 'Tudor N Ibanez Tube Screamer Mini Tone@10_Level@10_Overdrive@0 ESR_0.0006_lite' },
  klon: { 'Ganho máximo': 'Keith B klone_maxG_t6_o5', 'Com BB, limpo': 'Keith B Klone_plus_BB_lowgain', 'Com BB, cheio': 'Keith B Klone_plus_BB_highGain' },
  ds1: { 'Ganho máximo': 'Keith B DS1_maxg_t5' },
  hm2b: { 'Graves e agudos 10': 'Peter N HM-2_V5_L10_H10_D0_lite_ESR-0.0007', 'Agudo 8': 'Peter N HM-2_V5_L10_H8_D2_Lite_ESR-0.0014', 'Agudo 4': 'Peter N HM-2_V5_L8_H4_D0_Lite_ESR-0.0015', 'Tudo no máximo': 'Jason Z Boss HM2 v1 kinda bass heavy with medium distortion pure everything turned all the way up tone' },
  rat: { 'Captura, ganho alto': 'P:ProcoRatPedal_HighGain', 'Captura leve': 'N:ProCoRat' },
  muff: { 'Captura, Little Big Muff': 'P:LittleBigMuff_HighGainPedal' },
  mt2: { 'Captura, ganho alto': 'P:BossMT2_PedalHighGain' },
  ac15: { 'Regulagem 2': 'Phillipe P VOXAC15-JonAr2', 'Regulagem 3': 'Phillipe P VOXAC15-JonAr3', 'Regulagem 4': 'Phillipe P VOXAC15-JonAr4' },
  p6505: { 'Vermelho, rock': 'Helga B 6505+ Red Ch - NoBoost rock' },
};

const [NAM, LIB] = process.argv.slice(2);
const short = (v) => Number(v.toPrecision(6)), deep = (v) => (Array.isArray(v) ? v.map(deep) : short(v));
let bytes = 0, files = 0;
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/↓/g, 'd').replace(/↑/g, 'u').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const people = new Set();
function voices(id, set) {
  return Object.entries(set).map(([label, ref]) => {
    const knob = ref.endsWith('*'), from = ref.replace(/\*$/, ''), lstm = /^[PN]:/.test(from), vid = slug(label), nam = `${id}-${vid}`;
    const path = lstm ? `${LIB}/${from[0] === 'P' ? 'Proteus' : 'NeuralPi'}/${from.slice(2)}.json` : `${NAM}/${from}.nam`, m = JSON.parse(fs.readFileSync(path, 'utf8'));
    if (lstm) for (const k in m.state_dict) m.state_dict[k] = deep(m.state_dict[k]); else m.weights = deep(m.weights);
    if (lstm && knob !== (m.model_data.input_size === 2)) throw Error(`${from}: knob flag`);
    const text = JSON.stringify(lstm ? { model_data: m.model_data, state_dict: m.state_dict } : m);
    fs.writeFileSync(`public/nam/${nam}.nam`, text); bytes += text.length; files++;
    const by = lstm ? 'GuitarML' : from.match(/^\S+ \S/)[0]; people.add(by);
    return { id: vid, label, nam, by, ...(knob && { knob }) };
  });
}
const out = {
  pedals: pedals.map(([id, brand, name, kind, short, what, about, v]) => ({ id, brand, name, short, what, kind, about, voices: voices(id, v) })),
  amps: amps.map(([id, brand, name, group, cab, short, about, v]) => ({ id, brand, name, short, group, cab, about, voices: voices(id, v) })),
  extra: Object.fromEntries(Object.entries(extra).map(([id, v]) => [id, voices(id, v)])),
};
fs.writeFileSync('src/captures.json', JSON.stringify(out, null, 1) + '\n');
console.log(`${out.pedals.length} pedals, ${out.amps.length} amps, ${files} files, ${(bytes / 1e6).toFixed(1)} MB`, [...people].join(', '));
