// Traduz "horário do dia" em cores e intensidades da cena.
import { Color, MathUtils } from 'three';
import { direcaoNaCena, posicaoSolar, type DataCivil } from './sun';

export const PERIODOS = [
  { nome: 'Madrugada', inicio: 0, atalho: 150 },
  { nome: 'Amanhecer', inicio: 5 * 60, atalho: 5 * 60 + 40 },
  { nome: 'Manhã', inicio: 7 * 60, atalho: 9 * 60 },
  { nome: 'Meio-dia', inicio: 11 * 60, atalho: 12 * 60 },
  { nome: 'Tarde', inicio: 13 * 60, atalho: 15 * 60 + 30 },
  { nome: 'Pôr do sol', inicio: 17 * 60, atalho: 18 * 60 + 10 },
  { nome: 'Noite', inicio: 19 * 60, atalho: 21 * 60 },
] as const;

export function periodoDe(minutos: number) {
  return [...PERIODOS].reverse().find((p) => minutos >= p.inicio) ?? PERIODOS[0];
}

// fração de janelas acesas ao longo do dia: [minuto, fração]
const JANELAS: [number, number][] = [
  [0, 0.2], [120, 0.09], [300, 0.12], [360, 0.2], [450, 0.03], [990, 0.03],
  [1080, 0.22], [1170, 0.46], [1290, 0.42], [1440, 0.2],
];

function interpolar(tabela: [number, number][], x: number) {
  for (let i = 1; i < tabela.length; i++) {
    const [x1, y1] = tabela[i];
    if (x <= x1) {
      const [x0, y0] = tabela[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return tabela[tabela.length - 1][1];
}

const mistura = (a: string, b: string, t: number) => new Color(a).lerp(new Color(b), t);

export function iluminacao(data: DataCivil, minutos: number) {
  const { elevacao, azimute } = posicaoSolar(data, minutos);
  const dia = MathUtils.smoothstep(elevacao, -2, 18);
  const crepusculo = MathUtils.smoothstep(elevacao, -10, 0);
  const dourado = MathUtils.smoothstep(elevacao, -6, 1) * (1 - MathUtils.smoothstep(elevacao, 6, 24));

  return {
    elevacao,
    azimute,
    direcaoSol: direcaoNaCena(azimute, elevacao),
    corSol: mistura('#ff8a42', '#fff2e0', MathUtils.smoothstep(elevacao, 0, 28)),
    intensidadeSol: 3.1 * MathUtils.smoothstep(elevacao, -0.5, 16),
    ceuTopo: mistura('#0a1122', '#2a3d6b', crepusculo).lerp(new Color('#4f86cf'), dia),
    ceuHorizonte: mistura('#2a2536', '#5a5f86', crepusculo)
      .lerp(new Color('#c4dcee'), dia)
      .lerp(new Color('#f2955a'), dourado * 0.85),
    luzCeu: mistura('#5a6b9c', '#d6e6ff', dia),
    luzChao: mistura('#3a2f28', '#8d8577', dia),
    intensidadeAmbiente: MathUtils.lerp(1.35, 1.25, dia),
    janelasAcesas: interpolar(JANELAS, minutos),
    noite: 1 - MathUtils.smoothstep(elevacao, -5, 6),
    brilhoJanelas: MathUtils.lerp(1.7, 0.12, dia),
  };
}

export type Iluminacao = ReturnType<typeof iluminacao>;
