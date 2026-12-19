// Árvores, veículos e mobiliário: cada molde é desenhado muitas vezes (instâncias).
// Perto do Copan vai o molde completo; longe, uma versão simples (níveis de detalhe).
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  Object3D,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Qualidade } from '../types';

export interface DadosInstancias {
  [grupo: string]: { moldes: string[]; dados: number[] }; // x, y, z, giro, escala, molde
}

const PINTURAS: [number, string][] = [
  [0, '#e9e9e7'], [0.3, '#a7aaae'], [0.52, '#111213'], [0.7, '#585c60'],
  [0.84, '#8b1a1a'], [0.9, '#1e3a6b'], [0.95, '#2e473a'], [0.98, '#b6a687'],
];
const ONIBUS: [number, string][] = [[0, '#1d4f9c'], [0.2, '#2f7d32'], [0.4, '#c62828'], [0.6, '#f2a81d'], [0.8, '#7b8a93']];

/** até onde (m, a partir do centro do Copan) usar o molde completo e até onde desenhar o simples */
const ALCANCE: Record<Qualidade, Record<string, [number, number]>> = {
  alta: { arvores: [300, 1800], veiculos: [230, 750], postes: [320, 0], semaforos: [320, 0], abrigos: [1e4, 0], bancas: [1e4, 0], pedalinhos: [1e4, 0] },
  leve: { arvores: [0, 800], veiculos: [0, 400], postes: [0, 0], semaforos: [0, 0], abrigos: [0, 0], bancas: [0, 0], pedalinhos: [1e4, 0] },
};

const sorte = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** a compressão guarda os vértices como inteiros: volta tudo para float antes de transformar */
function emFloat(atributo: BufferAttribute | { count: number; itemSize: number; getComponent(i: number, c: number): number }) {
  const saida = new Float32Array(atributo.count * atributo.itemSize);
  for (let i = 0; i < atributo.count; i++) {
    for (let c = 0; c < atributo.itemSize; c++) saida[i * atributo.itemSize + c] = atributo.getComponent(i, c);
  }
  return new Float32BufferAttribute(saida, atributo.itemSize);
}

export function geometriasDosMoldes(raiz: Object3D) {
  raiz.updateMatrixWorld(true);
  const moldes = new Map<string, BufferGeometry>();
  raiz.traverse((o) => {
    const malha = o as Mesh;
    if (!malha.isMesh) return;
    const g = new BufferGeometry();
    for (const nome of ['position', 'normal', '_cor', '_ef']) {
      g.setAttribute(nome, emFloat(malha.geometry.getAttribute(nome) as BufferAttribute));
    }
    g.setIndex(malha.geometry.index);
    g.applyMatrix4(malha.matrixWorld);
    moldes.set(malha.name, g);
  });
  return moldes;
}

function parte(g: BufferGeometry, cor: string, pinta = 0) {
  const semIndice = g.index ? g.toNonIndexed() : g;
  semIndice.deleteAttribute('uv');
  const n = semIndice.getAttribute('position').count;
  const c = new Color(cor);
  const cores = new Float32Array(n * 3);
  const ef = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    cores.set([c.r, c.g, c.b], i * 3);
    ef[i * 2] = pinta;
  }
  semIndice.setAttribute('_cor', new Float32BufferAttribute(cores, 3));
  semIndice.setAttribute('_ef', new Float32BufferAttribute(ef, 2));
  return semIndice;
}

/** versão simples de um molde, do mesmo tamanho dele */
function simples(nome: string, completo: BufferGeometry): BufferGeometry | null {
  completo.computeBoundingBox();
  const b = completo.boundingBox!;
  const larguraX = b.max.x - b.min.x;
  const altura = b.max.y;
  const larguraZ = b.max.z - b.min.z;
  const partes: BufferGeometry[] = [];
  if (nome.startsWith('ARV')) {
    const palmeira = nome.includes('imperial') || nome.includes('jeriva');
    const copa = new IcosahedronGeometry(1, palmeira ? 0 : 1);
    copa.scale(larguraX * 0.46, palmeira ? altura * 0.11 : altura * 0.3, larguraZ * 0.46);
    copa.translate(0, palmeira ? altura * 0.9 : altura * 0.68, 0);
    const tronco = new CylinderGeometry(0.18, 0.28, altura * (palmeira ? 0.9 : 0.5), 5, 1, true);
    tronco.translate(0, altura * (palmeira ? 0.45 : 0.25), 0);
    partes.push(parte(copa, palmeira ? '#52702f' : '#3e5a2a', 1), parte(tronco, '#4a3b2d'));
  } else if (nome.startsWith('VEI') && !nome.includes('moto')) {
    const onibus = nome.includes('onibus');
    const corpo = new BoxGeometry(larguraX, altura * (onibus ? 0.78 : 0.45), larguraZ);
    corpo.translate(0, altura * (onibus ? 0.5 : 0.4), 0);
    const alto = new BoxGeometry(larguraX * (onibus ? 0.96 : 0.52), altura * 0.3, larguraZ * (onibus ? 1.02 : 0.9));
    alto.translate(0, altura * (onibus ? 0.64 : 0.76), 0);
    partes.push(parte(corpo, nome.includes('taxi') ? '#ecebe8' : '#e9e9e7', nome.includes('taxi') ? 0 : 1), parte(alto, '#0c1114'));
  } else {
    return null;
  }
  return mergeGeometries(partes);
}

function tom(grupo: string, nome: string, i: number): Color {
  const r = sorte(i);
  if (grupo === 'veiculos') {
    const tabela = nome.includes('onibus') ? ONIBUS : PINTURAS;
    return new Color([...tabela].reverse().find(([t]) => r >= t)![1]);
  }
  if (grupo === 'arvores') {
    if (r > 0.92) return new Color(1.7, 1.45, 0.7);
    const k = 0.75 + r * 0.6;
    return new Color(k, k * 1.02, k * 0.95);
  }
  return new Color(1, 1, 1);
}

export function criarInstancias(
  moldes: Map<string, BufferGeometry>,
  dados: DadosInstancias,
  qualidade: Qualidade,
  materiais: { pintura: Material; folha: Material },
) {
  const malhas: InstancedMesh[] = [];
  const molde = new Object3D();
  const simplesPorNome = new Map<string, BufferGeometry | null>();

  for (const [grupo, { moldes: nomes, dados: d }] of Object.entries(dados)) {
    const [perto, longe] = ALCANCE[qualidade][grupo] ?? [0, 0];
    const lotes = new Map<string, { nome: string; detalhado: boolean; itens: number[] }>();
    for (let i = 0; i < d.length; i += 6) {
      const x = d[i];
      const z = d[i + 2];
      const raio = Math.hypot(x, z);
      const detalhado = raio < perto;
      if (!detalhado && raio >= longe) continue;
      const nome = nomes[d[i + 5]];
      // o que está longe é dividido em quadrantes, para a câmera poder descartar o que não vê
      const chave = detalhado ? `${nome}:perto` : `${nome}:${x > 0 ? 1 : 0}${z > 0 ? 1 : 0}`;
      let lote = lotes.get(chave);
      if (!lote) lotes.set(chave, (lote = { nome, detalhado, itens: [] }));
      lote.itens.push(i);
    }

    for (const { nome, detalhado, itens } of lotes.values()) {
      const completo = moldes.get(nome);
      if (!completo) continue;
      let base: BufferGeometry | null | undefined = completo;
      if (!detalhado) {
        base = simplesPorNome.get(nome);
        if (base === undefined) simplesPorNome.set(nome, (base = simples(nome, completo)));
      }
      if (!base) continue;
      const geometria = base.clone();
      const tons = new Float32Array(itens.length * 3);
      const malha = new InstancedMesh(geometria, grupo === 'arvores' ? materiais.folha : materiais.pintura, itens.length);
      itens.forEach((i, n) => {
        molde.position.set(d[i], d[i + 1], d[i + 2]);
        molde.rotation.set(0, d[i + 3], 0);
        molde.scale.setScalar(d[i + 4]);
        molde.updateMatrix();
        malha.setMatrixAt(n, molde.matrix);
        tom(grupo, nome, i).toArray(tons, n * 3);
      });
      geometria.setAttribute('aTom', new InstancedBufferAttribute(tons, 3));
      malha.computeBoundingSphere();
      malha.castShadow = detalhado && qualidade === 'alta';
      malha.receiveShadow = detalhado && qualidade === 'alta';
      malhas.push(malha);
    }
  }
  return malhas;
}
