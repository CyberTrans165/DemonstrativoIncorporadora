// Geometria 2D no plano horizontal (x, z). Sem dependências, para poder ser testada sozinha.
import type { Ponto } from '../types';

export function dentro(p: Ponto, poligono: Ponto[]): boolean {
  let r = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, zi] = poligono[i];
    const [xj, zj] = poligono[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) r = !r;
  }
  return r;
}

/** centro de área do polígono */
export function centroide(poligono: Ponto[]): Ponto {
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const f = poligono[j][0] * poligono[i][1] - poligono[i][0] * poligono[j][1];
    area += f;
    cx += (poligono[j][0] + poligono[i][0]) * f;
    cz += (poligono[j][1] + poligono[i][1]) * f;
  }
  return [cx / (3 * area), cz / (3 * area)];
}

/**
 * Direção (unitária) para onde a unidade "olha": soma das arestas voltadas para fora do
 * prédio, ou seja, as que não dão em outra unidade (parede vizinha ou corredor).
 */
export function direcaoDaFachada(unidade: Ponto[], vizinhas: Ponto[][]): Ponto {
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < unidade.length; i++) {
    const a = unidade[i];
    const b = unidade[(i + 1) % unidade.length];
    const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (comp < 1.2) continue;
    const meio: Ponto = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let nx = (b[1] - a[1]) / comp;
    let nz = -(b[0] - a[0]) / comp;
    if (dentro([meio[0] + nx * 0.4, meio[1] + nz * 0.4], unidade)) {
      nx = -nx;
      nz = -nz;
    }
    let livre = true;
    for (let d = 0.6; d <= 24 && livre; d += 0.6) {
      const p: Ponto = [meio[0] + nx * d, meio[1] + nz * d];
      livre = !vizinhas.some((v) => dentro(p, v));
    }
    if (livre) {
      sx += nx * comp;
      sz += nz * comp;
    }
  }
  const n = Math.hypot(sx, sz);
  if (n > 1e-6) return [sx / n, sz / n];
  const c = centroide(unidade);
  const m = Math.hypot(c[0], c[1]) || 1;
  return [c[0] / m, c[1] / m];
}
