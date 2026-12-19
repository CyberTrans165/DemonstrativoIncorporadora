// Carros na rodovia e na rua do prédio, e pedalinhos no lago (caminhos gravados por scripts/exportar_entorno.py).
// Cada carro anda pela sua rota na velocidade gravada (que já freia nas curvas e nas paradas) e freia atrás
// de quem estiver na frente na mesma faixa. Os que vão estacionar saem da rodovia pelo acesso, param numa vaga
// em frente ao prédio, esperam, fazem o retorno no fim da rua e voltam para a rodovia.
import {
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import type { Qualidade } from '../types';

export interface Rota {
  pts: number[][];
  v: number[];
  /** [índice do ponto, segundos parado]; -1 = tempo de vaga (sorteado) */
  paradas: number[][];
}

export interface DadosCamera {
  fps: number;
  /** abertura horizontal em graus */
  hfov: number;
  /** [olho x, y, z, alvo x, y, z] por quadro */
  quadros: number[][];
}

export interface DadosAnimacao {
  camera: DadosCamera | null;
  rotas: { ida: Rota; volta: Rota };
  vagas: Rota[];
  carros: string[];
  /** [x, y, z, raio]: onde só passa um carro por vez */
  cruzamentos?: number[][];
  cisnes: { voltas: number[][][]; nivel: number };
}

/** polilinha com comprimento acumulado */
export class Caminho {
  readonly n: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly s: Float32Array;
  readonly v: Float32Array;
  readonly total: number;
  readonly paradas: { s: number; seg: number }[];

  constructor(pts: number[][], readonly fechado = false, v?: number[], paradas?: number[][]) {
    const lista = fechado ? [...pts, pts[0]] : pts;
    this.n = lista.length;
    this.x = new Float32Array(this.n);
    this.y = new Float32Array(this.n);
    this.z = new Float32Array(this.n);
    this.s = new Float32Array(this.n);
    this.v = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.x[i] = lista[i][0];
      this.y[i] = lista[i][1];
      this.z[i] = lista[i][2];
      if (i > 0) {
        this.s[i] = this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.y[i] - this.y[i - 1], this.z[i] - this.z[i - 1]);
      }
      this.v[i] = v ? v[Math.min(i, v.length - 1)] : 1;
    }
    this.total = this.s[this.n - 1];
    this.paradas = (paradas ?? []).map(([i, seg]) => ({ s: this.s[Math.min(i, this.n - 1)], seg })).sort((a, b) => a.s - b.s);
  }

  private indice(s: number) {
    let lo = 0;
    let hi = this.n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.s[m] <= s) lo = m;
      else hi = m;
    }
    return lo;
  }

  private limitar(s: number) {
    if (this.fechado) return ((s % this.total) + this.total) % this.total;
    return Math.min(Math.max(s, 0), this.total);
  }

  ponto(s: number, saida: Vector3) {
    s = this.limitar(s);
    const i = this.indice(s);
    const j = Math.min(i + 1, this.n - 1);
    const d = this.s[j] - this.s[i];
    const f = d > 1e-6 ? (s - this.s[i]) / d : 0;
    return saida.set(
      this.x[i] + (this.x[j] - this.x[i]) * f,
      this.y[i] + (this.y[j] - this.y[i]) * f,
      this.z[i] + (this.z[j] - this.z[i]) * f,
    );
  }

  velocidade(s: number) {
    s = this.limitar(s);
    const i = this.indice(s);
    const j = Math.min(i + 1, this.n - 1);
    const d = this.s[j] - this.s[i];
    const f = d > 1e-6 ? (s - this.s[i]) / d : 0;
    return this.v[i] + (this.v[j] - this.v[i]) * f;
  }
}

const PINTURAS = ['#e9e9e7', '#e9e9e7', '#a7aaae', '#a7aaae', '#111213', '#111213', '#585c60', '#8b1a1a', '#1e3a6b', '#2e473a', '#b6a687'];
const ONIBUS = ['#1d4f9c', '#2f7d32', '#c62828', '#7b8a93'];

interface Carro {
  cam: Caminho;
  vaga: boolean;
  s: number;
  v: number;
  /** 0 andando, 1 parado (vaga ou PARE), 2 fora de cena esperando para voltar */
  estado: number;
  espera: number;
  parada: number;
  travado: number;
  fantasma: number;
  molde: number;
  slot: number;
  meio: number;
  pos: Vector3;
  dir: Vector3;
}

interface Cisne {
  cam: Caminho;
  s: number;
  v: number;
  fase: number;
  pos: Vector3;
  dir: Vector3;
}

function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CIMA = new Vector3(0, 1, 0);

/** matriz de um veículo: frente (+X do molde) na direção `dir`, com a inclinação da via */
function orientar(m: Matrix4, pos: Vector3, dir: Vector3, q: Quaternion, escala: number) {
  const giro = Math.atan2(-dir.z, dir.x);
  const horiz = Math.hypot(dir.x, dir.z);
  const incl = Math.atan2(dir.y, horiz);
  const qy = new Quaternion().setFromAxisAngle(CIMA, giro);
  const qz = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), incl);
  q.copy(qy).multiply(qz);
  return m.compose(pos, q, new Vector3(escala, escala, escala));
}

export function criarTrafego(
  moldes: Map<string, BufferGeometry>,
  dados: DadosAnimacao,
  qualidade: Qualidade,
  material: Material,
) {
  const alta = qualidade === 'alta';
  const rnd = sorteio(1957);
  const nomes = dados.carros;
  const comprimento = nomes.map((n) => {
    const g = moldes.get(n);
    if (!g) return 4.5;
    g.computeBoundingBox();
    return g.boundingBox!.max.x - g.boundingBox!.min.x;
  });

  const ida = new Caminho(dados.rotas.ida.pts, false, dados.rotas.ida.v, dados.rotas.ida.paradas);
  const volta = new Caminho(dados.rotas.volta.pts, false, dados.rotas.volta.v, dados.rotas.volta.paradas);
  const vagas = dados.vagas.map((r) => new Caminho(r.pts, false, r.v, r.paradas));

  const carros: Carro[] = [];
  const porMolde = nomes.map(() => 0);
  const novo = (cam: Caminho, vaga: boolean, s: number, molde: number): Carro => {
    const c: Carro = {
      cam, vaga, s, v: cam.velocidade(s), estado: 0, espera: 0, parada: 0, travado: 0, fantasma: 0,
      molde, slot: porMolde[molde]++, meio: comprimento[molde] / 2, pos: new Vector3(), dir: new Vector3(1, 0, 0),
    };
    c.parada = cam.paradas.findIndex((p) => p.s > s - 0.01);
    if (c.parada < 0) c.parada = cam.paradas.length;
    carros.push(c);
    return c;
  };
  const sortearMolde = () => {
    const r = rnd();
    if (r < 0.04) return 6; // ônibus
    if (r < 0.14) return 5; // táxi
    return Math.floor(rnd() * 5);
  };

  // rodovia, nos dois sentidos, espaçados ao longo da pista
  const porSentido = alta ? 9 : 5;
  for (const cam of [ida, volta]) {
    for (let k = 0; k < porSentido; k++) {
      novo(cam, false, ((k + rnd() * 0.5) / porSentido) * cam.total, sortearMolde());
    }
  }
  // quem estaciona em frente ao prédio: metade já começa parada na vaga
  const nVagas = Math.min(vagas.length, alta ? 6 : 4);
  for (let k = 0; k < nVagas; k++) {
    const cam = vagas[k];
    const vaga = cam.paradas.find((p) => p.seg < 0);
    const c = novo(cam, true, 0, Math.floor(rnd() * 5));
    if (k % 2 === 0 && vaga) {
      c.s = vaga.s;
      c.estado = 1;
      c.espera = 5 + rnd() * 35;
      c.parada = cam.paradas.indexOf(vaga) + 1;
    } else {
      c.estado = 2;
      c.espera = rnd() * 20;
    }
  }

  // uma malha instanciada por molde de carro
  const malhas: InstancedMesh[] = [];
  const porMalha: (InstancedMesh | null)[] = nomes.map((nome, i) => {
    const g = moldes.get(nome);
    if (!g || porMolde[i] === 0) return null;
    const geo = g.clone();
    const tons = new Float32Array(porMolde[i] * 3);
    geo.setAttribute('aTom', new InstancedBufferAttribute(tons, 3));
    const m = new InstancedMesh(geo, material, porMolde[i]);
    m.frustumCulled = false;
    malhas.push(m);
    return m;
  });
  const pintar = (c: Carro) => {
    const m = porMalha[c.molde];
    if (!m) return;
    const tabela = nomes[c.molde].includes('onibus') ? ONIBUS : PINTURAS;
    const cor = new Color(tabela[Math.floor(rnd() * tabela.length)]);
    const tons = m.geometry.getAttribute('aTom') as InstancedBufferAttribute;
    tons.setXYZ(c.slot, cor.r, cor.g, cor.b);
    tons.needsUpdate = true;
  };
  carros.forEach(pintar);

  // pedalinhos andando: um por volta
  const cisnes: Cisne[] = dados.cisnes.voltas.map((pts, i) => {
    const cam = new Caminho(pts, true);
    return { cam, s: rnd() * cam.total, v: 0.9 + rnd() * 0.45, fase: rnd() * 6.28, pos: new Vector3(), dir: new Vector3() };
  });
  const gCisne = moldes.get('PED_Cisne');
  let malhaCisnes: InstancedMesh | null = null;
  if (gCisne && cisnes.length) {
    const geo = gCisne.clone();
    const tons = new Float32Array(cisnes.length * 3).fill(1);
    geo.setAttribute('aTom', new InstancedBufferAttribute(tons, 3));
    malhaCisnes = new InstancedMesh(geo, material, cisnes.length);
    malhaCisnes.frustumCulled = false;
    malhas.push(malhaCisnes);
  }

  const m4 = new Matrix4();
  const q = new Quaternion();
  const zero = new Matrix4().makeScale(0, 0, 0);
  const a = new Vector3();
  const b = new Vector3();

  function posicionar(c: Carro) {
    c.cam.ponto(c.s, c.pos);
    c.cam.ponto(c.s + 1.5, a);
    c.cam.ponto(c.s - 1.5, b);
    if (a.distanceToSquared(b) > 1e-4) c.dir.subVectors(a, b).normalize();
  }

  /** distância livre até o carro da frente (descontado o tamanho dos dois) */
  function folga(c: Carro) {
    let menor = Infinity;
    const hx = c.dir.x;
    const hz = c.dir.z;
    const hl = Math.hypot(hx, hz) || 1;
    for (const o of carros) {
      if (o === c || o.estado === 2) continue;
      const dx = o.pos.x - c.pos.x;
      const dz = o.pos.z - c.pos.z;
      const frente = (dx * hx + dz * hz) / hl;
      if (frente <= 0 || frente > 60) continue;
      const lado = Math.abs(dx * hz - dz * hx) / hl;
      // bem perto e na frente: espera, venha de onde vier (cruzamentos do acesso)
      const cruzando = frente < 7 && lado < 2.6;
      if (!cruzando) {
        if (lado > 1.7) continue;
        if (o.estado === 0 && (o.dir.x * hx + o.dir.z * hz) / hl < 0.2) continue; // na contramão
      }
      menor = Math.min(menor, frente - c.meio - o.meio);
    }
    return menor;
  }

  const cruzamentos = (dados.cruzamentos ?? []).map(([x, y, z, r]) => ({ c: new Vector3(x, y, z), r }));

  /** limite de velocidade para não entrar num cruzamento ocupado */
  function vez(c: Carro) {
    let lim = Infinity;
    for (const z of cruzamentos) {
      const d = c.pos.distanceTo(z.c);
      if (d <= z.r || d > z.r + 14) continue;
      if (c.dir.x * (z.c.x - c.pos.x) + c.dir.z * (z.c.z - c.pos.z) <= 0) continue; // indo embora
      const ocupado = carros.some((o) => {
        if (o === c || o.estado === 2) return false;
        const od = o.pos.distanceTo(z.c);
        if (od < z.r) return true;
        // quem está mais perto e também chegando tem a vez
        return od < d && od < z.r + 14 && o.dir.x * (z.c.x - o.pos.x) + o.dir.z * (z.c.z - o.pos.z) > 0;
      });
      if (ocupado) lim = Math.min(lim, Math.max(0, (d - z.r - 0.5) * 0.8));
    }
    return lim;
  }

  /** alguém vindo na direção deste carro, a menos de `raio` m */
  function vindo(c: Carro, raio: number) {
    return carros.some((o) => {
      if (o === c || o.estado !== 0 || o.v < 2) return false;
      const dx = c.pos.x - o.pos.x;
      const dz = c.pos.z - o.pos.z;
      const d2 = dx * dx + dz * dz;
      return d2 < 144 || (d2 < raio * raio && dx * o.dir.x + dz * o.dir.z > 0);
    });
  }

  function passo(dt: number, tempo: number) {
    for (const c of carros) if (c.estado !== 2) posicionar(c);

    for (const c of carros) {
      if (c.estado === 2) {
        c.espera -= dt;
        if (c.espera <= 0) {
          // só entra em cena se o começo da rota estiver livre
          c.cam.ponto(0, a);
          if (carros.some((o) => o !== c && o.estado !== 2 && o.pos.distanceToSquared(a) < 900)) {
            c.espera = 1.5;
            continue;
          }
          c.s = 0;
          c.v = c.cam.velocidade(0);
          c.estado = 0;
          c.parada = 0;
          pintar(c);
          posicionar(c);
        }
        continue;
      }
      if (c.estado === 1) {
        c.espera -= dt;
        if (c.espera <= 0) {
          // só sai da vaga, ou do PARE para a rodovia, quando ninguém estiver chegando
          const saindoDoPare = c.parada > 0 && c.cam.paradas[c.parada - 1].seg > 0;
          if (vindo(c, saindoDoPare ? 75 : 26)) c.espera = 0.4;
          else c.estado = 0;
        }
        continue;
      }
      // a velocidade gravada chega a zero nas paradas: um mínimo garante que o carro chegue nelas
      let alvo = Math.max(c.cam.velocidade(c.s), 0.6);
      const proxima = c.cam.paradas[c.parada];
      if (c.fantasma > 0) {
        c.fantasma -= dt;
      } else {
        const f = folga(c);
        if (f < 45) alvo = Math.min(alvo, Math.max(0, (f - 2.5) * 0.75));
        alvo = Math.min(alvo, vez(c));
      }
      const dv = alvo - c.v;
      c.v += Math.max(-7 * dt, Math.min(2.4 * dt, dv));
      if (c.v < 0) c.v = 0;
      c.travado = c.v < 0.05 ? c.travado + dt : 0;
      if (c.travado > 8) {
        // ninguém fica preso para sempre num cruzamento
        c.fantasma = 3;
        c.travado = 0;
      }
      c.s += c.v * dt;
      if (proxima && c.s >= proxima.s) {
        c.s = proxima.s;
        c.v = 0;
        c.estado = 1;
        c.espera = proxima.seg < 0 ? 20 + rnd() * 45 : proxima.seg;
        c.parada += 1;
      }
      if (c.s >= c.cam.total) {
        // no fim (dentro da névoa) sai de cena; volta pelo começo quando ele estiver livre
        c.estado = 2;
        c.espera = c.vaga ? 4 + rnd() * 22 : 0;
      }
    }

    for (const c of carros) {
      const m = porMalha[c.molde];
      if (!m) continue;
      if (c.estado === 2) {
        m.setMatrixAt(c.slot, zero);
      } else {
        posicionar(c);
        m.setMatrixAt(c.slot, orientar(m4, c.pos, c.dir, q, 1));
      }
    }
    for (const m of porMalha) if (m) m.instanceMatrix.needsUpdate = true;

    if (malhaCisnes) {
      cisnes.forEach((p, i) => {
        p.s += p.v * dt;
        p.cam.ponto(p.s, p.pos);
        p.cam.ponto(p.s + 1.2, a);
        p.cam.ponto(p.s - 1.2, b);
        p.dir.subVectors(a, b);
        p.dir.y = 0;
        if (p.dir.lengthSq() > 1e-6) p.dir.normalize();
        p.pos.y = dados.cisnes.nivel + 0.03 * Math.sin(tempo * 1.7 + p.fase);
        orientar(m4, p.pos, p.dir, q, 1);
        // balanço leve
        m4.multiply(new Matrix4().makeRotationX(0.025 * Math.sin(tempo * 1.3 + p.fase * 2)));
        malhaCisnes!.setMatrixAt(i, m4);
      });
      malhaCisnes.instanceMatrix.needsUpdate = true;
    }
  }

  passo(0, 0);

  return {
    malhas,
    passo,
    descartar() {
      malhas.forEach((m) => {
        m.geometry.dispose();
        m.dispose();
      });
    },
  };
}

export type Trafego = ReturnType<typeof criarTrafego>;

/** pose da cinemática no instante t (s): olho, alvo e se já acabou */
export function poseDaCinematica(cam: DadosCamera, t: number, olho: Vector3, alvo: Vector3) {
  const total = cam.quadros.length - 1;
  const q = Math.min(Math.max(t * cam.fps, 0), total);
  const i = Math.min(Math.floor(q), total - 1);
  const f = q - i;
  const a = cam.quadros[i];
  const b = cam.quadros[i + 1];
  olho.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
  alvo.set(a[3] + (b[3] - a[3]) * f, a[4] + (b[4] - a[4]) * f, a[5] + (b[5] - a[5]) * f);
  return q >= total;
}
