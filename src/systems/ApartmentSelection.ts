// Identificação das unidades: dados, volumes simplificados para o clique e destaque.
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  ShapeUtils,
  Vector2,
} from 'three';
import apartamentosJson from '../data/apartments.json';
import andaresJson from '../data/floors.json';
import pegadasJson from '../data/footprints.json';
import tipologiasJson from '../data/typologies.json';
import type { Andar, Apartamento, Pegadas, Ponto, Tipologia } from '../types';
import { centroide, direcaoDaFachada } from './geometry2d';

export const APARTAMENTOS = apartamentosJson as unknown as Apartamento[];
export const TIPOLOGIAS = tipologiasJson as unknown as Record<string, Tipologia>;
export const ANDARES = andaresJson as unknown as Andar[];
const PEGADAS = pegadasJson as unknown as Pegadas;

export const POR_ID = new Map(APARTAMENTOS.map((a) => [a.id, a]));

export function unidadesDoPavimento(pavimento: number) {
  return APARTAMENTOS.filter((a) => a.pavimento === pavimento);
}

export function volumeDe(id: string) {
  const [indice, z0, z1] = PEGADAS.unidades[id];
  return { poligono: PEGADAS.poligonos[indice], z0, z1 };
}

export function centroDaUnidade(id: string): [number, number, number] {
  const { poligono, z0, z1 } = volumeDe(id);
  const [x, z] = centroide(poligono);
  return [x, (z0 + z1) / 2, z];
}

export function direcaoDaUnidade(id: string): Ponto {
  const unidade = POR_ID.get(id)!;
  const vizinhas = unidadesDoPavimento(unidade.pavimento)
    .filter((a) => a.id !== id)
    .map((a) => volumeDe(a.id).poligono);
  return direcaoDaFachada(volumeDe(id).poligono, vizinhas);
}

/** prisma fechado a partir de um polígono do piso */
export function prisma(poligono: Ponto[], z0: number, z1: number): BufferGeometry {
  const pos: number[] = [];
  const n = poligono.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = poligono[i];
    const [bx, bz] = poligono[(i + 1) % n];
    pos.push(ax, z0, az, bx, z0, bz, bx, z1, bz);
    pos.push(ax, z0, az, bx, z1, bz, ax, z1, az);
  }
  const contorno = poligono.map(([x, z]) => new Vector2(x, z));
  for (const tri of ShapeUtils.triangulateShape(contorno, [])) {
    for (const y of [z0, z1]) {
      for (const i of tri) pos.push(poligono[i][0], y, poligono[i][1]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

/** arestas de cima e de baixo dos prismas, para o contorno do destaque */
export function contornos(ids: string[]): BufferGeometry {
  const pos: number[] = [];
  for (const id of ids) {
    const { poligono, z0, z1 } = volumeDe(id);
    poligono.forEach(([ax, az], i) => {
      const [bx, bz] = poligono[(i + 1) % poligono.length];
      pos.push(ax, z0, az, bx, z0, bz, ax, z1, az, bx, z1, bz);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

/**
 * Volumes invisíveis (fora da cena) usados só pelo raio do mouse. Muito mais leve que
 * testar o raio contra os triângulos do prédio.
 */
export function criarAlvos(): Mesh[] {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const criar = (geometria: BufferGeometry, id: string | null) => {
    const m = new Mesh(geometria, material);
    m.userData.id = id;
    return m;
  };
  return [
    ...APARTAMENTOS.map((a) => {
      const v = volumeDe(a.id);
      return criar(prisma(v.poligono, v.z0, v.z1), a.id);
    }),
    ...PEGADAS.oclusores.map((o) => criar(prisma(o.poligono, o.z0, o.z1), null)),
  ];
}

export function escolher(raio: Raycaster, alvos: Mesh[]): { id: string; distancia: number } | null {
  const [primeiro] = raio.intersectObjects(alvos, false);
  if (!primeiro?.face) return null;
  // olhando de cima (cobertura) ou de baixo, não há unidade a escolher
  if (Math.abs(primeiro.face.normal.y) > 0.9) return null;
  const id = primeiro.object.userData.id as string | null;
  return id ? { id, distancia: primeiro.distance } : null;
}
