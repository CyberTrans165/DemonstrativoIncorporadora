// Posição do sol em São Paulo (algoritmo astronômico de baixa precisão, erro < 1°).

export const SAO_PAULO = { lat: -23.5465, lon: -46.6445, fusoHoras: -3 };

/**
 * Ângulo do norte verdadeiro no modelo, em graus, no sentido horário a partir de -Z da cena.
 * Vem do alinhamento do modelo com o mapa (rotação de 12°) e é coerente com a declinação
 * magnética da época das plantas. Precisão estimada de poucos graus.
 */
export const NORTE_VERDADEIRO_GRAUS = 12;

export interface DataCivil {
  ano: number;
  mes: number;
  dia: number;
}

const RAD = Math.PI / 180;

/** data de hoje no fuso de São Paulo */
export function hojeEmSaoPaulo(agora = new Date()): DataCivil {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const ler = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return { ano: ler('year'), mes: ler('month'), dia: ler('day') };
}

/** elevação e azimute (graus, a partir do norte, sentido horário) para um horário local */
export function posicaoSolar(data: DataCivil, minutos: number) {
  const utc = Date.UTC(data.ano, data.mes - 1, data.dia) + (minutos - SAO_PAULO.fusoHoras * 60) * 60000;
  const n = utc / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const ascensao = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const declinacao = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const sideral = ((18.697374558 + 24.06570982441908 * n) % 24) * 15 * RAD;
  const H = sideral + SAO_PAULO.lon * RAD - ascensao;
  const lat = SAO_PAULO.lat * RAD;
  const elevacao = Math.asin(
    Math.sin(lat) * Math.sin(declinacao) + Math.cos(lat) * Math.cos(declinacao) * Math.cos(H),
  );
  const azimute = Math.atan2(
    -Math.sin(H) * Math.cos(declinacao),
    Math.cos(lat) * Math.sin(declinacao) - Math.sin(lat) * Math.cos(declinacao) * Math.cos(H),
  );
  return { elevacao: elevacao / RAD, azimute: (azimute / RAD + 360) % 360 };
}

/** vetor unitário da cena (Y para cima) apontando para o sol */
export function direcaoNaCena(azimute: number, elevacao: number): [number, number, number] {
  const a = (azimute + NORTE_VERDADEIRO_GRAUS) * RAD;
  const e = elevacao * RAD;
  return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)];
}

export function nascerEPorDoSol(data: DataCivil) {
  let nascer: number | null = null;
  let por: number | null = null;
  let antes = posicaoSolar(data, 0).elevacao;
  for (let m = 1; m < 1440; m++) {
    const agora = posicaoSolar(data, m).elevacao;
    if (antes < -0.833 && agora >= -0.833) nascer = m;
    if (antes >= -0.833 && agora < -0.833) por = m;
    antes = agora;
  }
  return { nascer, por };
}

export function formatarHora(minutos: number): string {
  const m = ((Math.round(minutos) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
