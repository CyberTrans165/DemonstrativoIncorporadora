// Árvores (Jacaranda, Tree Small) e pedras (Rock Moss) da pasta assets, em versões leves feitas no Blender
// (Copan Render/scripts/gerar_natureza.py -> natureza.glb). Cada árvore tem três níveis de detalhe: _L0 perto,
// _L1 no meio e _L2 longe; o nível de cada árvore é escolhido pela distância ao Copan (elas não se mexem).
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type Material,
} from 'three';
import type { DadosInstancias } from './instancias';
import { doBlend, TAM } from './materials/entorno';
import type { Qualidade } from '../types';

interface Parte {
  geometria: BufferGeometry;
  material: MeshStandardMaterial;
  folhas: boolean;
}

/** até onde (m, a partir do centro do Copan) vai cada nível: [L0, L1, L2] */
// além de ~470 m a névoa já cobriu tudo (neblina.ts): nada é desenhado lá
const NIVEIS: Record<Qualidade, { arvores: [number, number, number]; pedras: number }> = {
  alta: { arvores: [150, 300, 480], pedras: 480 },
  leve: { arvores: [0, 200, 470], pedras: 350 },
};

const sorte = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** a compressão guarda os vértices como inteiros: volta tudo para float antes de transformar */
function emFloat(a: BufferAttribute) {
  const saida = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) {
    for (let c = 0; c < a.itemSize; c++) saida[i * a.itemSize + c] = a.getComponent(i, c);
  }
  return new Float32BufferAttribute(saida, a.itemSize);
}

/** copa feita de cartões: a luz fica como a de uma bola de folhas (normal para fora do centro e um pouco para cima) */
function normaisDaCopa(g: BufferGeometry) {
  g.computeBoundingBox();
  const c = new Vector3();
  g.boundingBox!.getCenter(c);
  const pos = g.getAttribute('position');
  const n = new Float32Array(pos.count * 3);
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) - c.x, (pos.getY(i) - c.y) * 1.3, pos.getZ(i) - c.z).normalize().multiplyScalar(0.7);
    v.y += 0.4;
    v.normalize().toArray(n, i * 3);
  }
  g.setAttribute('normal', new Float32BufferAttribute(n, 3));
}

/** normais com NaN (faces degeneradas) deixam a malha preta: refaz se precisar */
function consertarNormais(g: BufferGeometry) {
  const n = g.getAttribute('normal');
  if (!n) return g.computeVertexNormals();
  for (let i = 0; i < n.count * 3; i++) {
    if (!Number.isFinite((n.array as Float32Array)[i])) return g.computeVertexNormals();
  }
}

/** partes (uma por material) de cada objeto do natureza.glb, já na posição do objeto */
export function partesDaNatureza(raiz: Object3D, qualidade: Qualidade, aoCarregar: () => void = () => {}) {
  raiz.updateMatrixWorld(true);
  const materiais = new Map<Material, MeshStandardMaterial>();
  const objetos = new Map<string, Parte[]>();
  raiz.traverse((o) => {
    const malha = o as Mesh;
    if (!malha.isMesh) return;
    // nome do objeto do Blender: o nó com o nome ARV_.../PED_... acima da malha
    let dono: Object3D | null = malha;
    while (dono && !/^(ARV_[A-Za-z]+_L\d|PED_\d\d)$/.test(dono.name)) dono = dono.parent;
    if (!dono) return;
    const g = new BufferGeometry();
    for (const nome of ['position', 'normal', 'uv']) {
      const a = malha.geometry.getAttribute(nome) as BufferAttribute | undefined;
      if (a) g.setAttribute(nome, emFloat(a));
    }
    g.setIndex(malha.geometry.index);
    g.applyMatrix4(malha.matrixWorld);
    const original = (Array.isArray(malha.material) ? malha.material[0] : malha.material) as MeshStandardMaterial;
    let m = materiais.get(original);
    const folhas = !!original.map && /Copa|Folha/i.test(original.name);
    if (!m && /tronco|bark/i.test(original.name)) {
      // casca do .blend (BlenderKit), pelos três eixos: o UV do tronco leve era da textura antiga
      m = doBlend(original.name, 'ext_casca', TAM.casca, 0.95, aoCarregar);
      materiais.set(original, m);
    } else if (!m && /pedra|rock/i.test(original.name)) {
      m = doBlend(original.name, 'ext_pedra', TAM.pedra, 0.9, aoCarregar);
      materiais.set(original, m);
    }
    if (!m) {
      m = original.clone();
      // a cor de vértice do Blender não vem junto (só posição, normal e UV)
      m.vertexColors = false;
      m.side = folhas ? DoubleSide : m.side;
      if (folhas) {
        m.transparent = false;
        m.alphaTest = 0.45;
        m.depthWrite = true;
        m.roughness = 0.8;
        m.metalness = 0;
      }
      if (qualidade === 'leve') m.normalMap = null;
      m.needsUpdate = true;
      materiais.set(original, m);
    }
    if (folhas) normaisDaCopa(g);
    else consertarNormais(g);
    const lista = objetos.get(dono.name) ?? [];
    lista.push({ geometria: g, material: m, folhas });
    objetos.set(dono.name, lista);
  });
  return objetos;
}

/** instâncias das árvores e das pedras; perto o nível detalhado, longe o simples, agrupadas por quadrante */
export function criarNatureza(objetos: Map<string, Parte[]>, dados: DadosInstancias, qualidade: Qualidade) {
  const malhas: InstancedMesh[] = [];
  const molde = new Object3D();
  const tom = new Color();
  const lim = NIVEIS[qualidade];

  const grupos: [string, (raio: number) => number][] = [
    // nível de detalhe pela distância; -1 = não desenha
    ['arvores', (r) => (r < lim.arvores[0] ? 0 : r < lim.arvores[1] ? 1 : r < lim.arvores[2] ? 2 : -1)],
    ['pedras', (r) => (r < lim.pedras ? -2 : -1)],
  ];
  for (const [grupo, nivelDe] of grupos) {
    const g = dados[grupo];
    if (!g) continue;
    const lotes = new Map<string, { objeto: string; itens: number[]; perto: boolean }>();
    for (let i = 0; i < g.dados.length; i += 6) {
      const x = g.dados[i];
      const z = g.dados[i + 2];
      const nivel = nivelDe(Math.hypot(x, z));
      if (nivel === -1) continue;
      const nome = g.moldes[g.dados[i + 5]];
      const objeto = nivel === -2 ? nome : `${nome}_L${nivel}`;
      const chave = `${objeto}:${x > 0 ? 1 : 0}${z > 0 ? 1 : 0}`;
      let lote = lotes.get(chave);
      if (!lote) lotes.set(chave, (lote = { objeto, itens: [], perto: nivel === 0 || nivel === -2 }));
      lote.itens.push(i);
    }
    for (const { objeto, itens, perto } of lotes.values()) {
      const partes = objetos.get(objeto);
      if (!partes) continue;
      for (const parte of partes) {
        const malha = new InstancedMesh(parte.geometria, parte.material, itens.length);
        itens.forEach((i, n) => {
          molde.position.set(g.dados[i], g.dados[i + 1], g.dados[i + 2]);
          molde.rotation.set(0, g.dados[i + 3], 0);
          molde.scale.setScalar(g.dados[i + 4]);
          molde.updateMatrix();
          malha.setMatrixAt(n, molde.matrix);
          // cada árvore com um tom um pouco diferente; o tronco e as pedras quase iguais
          const r = sorte(i);
          const k = parte.folhas ? 0.82 + r * 0.32 : 0.9 + r * 0.15;
          tom.setRGB(k * (parte.folhas ? 0.97 + sorte(i + 7) * 0.08 : 1), k, k * (parte.folhas ? 0.9 + sorte(i + 3) * 0.1 : 1));
          malha.setColorAt(n, tom);
        });
        malha.computeBoundingSphere();
        malha.castShadow = qualidade === 'alta' && (perto || objeto.endsWith('_L1'));
        malha.receiveShadow = qualidade === 'alta' && perto;
        malha.name = `${objeto}:${parte.material.name}`;
        malhas.push(malha);
      }
    }
  }
  return malhas;
}
