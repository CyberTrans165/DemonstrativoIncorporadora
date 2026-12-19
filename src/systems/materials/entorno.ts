// Materiais do entorno (terreno, ruas, praça, rodovia, lago, parque e passarela), refeitos a partir dos do
// Blender (cr_paisagem.py, cr_parque.py, cr_texturas2.py). Os nomes são os do .glb: "ENT_" + nome sem "MAT_".
// Texturas com relevo (mapa normal "_n") e mistura em duas escalas onde o chão é grande, para não repetir.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { enxertar, numero, textura, vec3 } from './base';

/** tempo em segundos, para a água mexer; atualizado pela cena do entorno */
export const TEMPO = { value: 0 };

function padrao(nome: string, cor: string, rug = 0.85, met = 0) {
  const m = new MeshStandardMaterial({ roughness: rug, metalness: met, side: DoubleSide });
  m.color.set(cor);
  m.name = nome;
  return m;
}

/** cor lisa com variação leve em manchas */
function liso(nome: string, cor: string, rug = 0.85, met = 0, variacao = 0.08) {
  return enxertar(padrao(nome, cor, rug, met), {
    chave: 'entorno-liso-' + nome,
    cor: `diffuseColor.rgb *= mix(${numero(1 - variacao)}, ${numero(1 + variacao)}, rampa(fbm(vMundo.xz * 0.6 + vMundo.y * 0.3), 0.35, 0.65));`,
  });
}

/** tinta no chão: rente à superfície, empurrada para a frente para não piscar */
function pintura(nome: string, cor: string) {
  const m = liso(nome, cor, 0.6, 0, 0.06);
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -4;
  return m;
}

/** textura de imagem projetada pelos três eixos (o .glb não tem UV), `tam` metros por repetição */
export function triplanar(
  nome: string,
  arquivo: string,
  tam: number,
  tinta: string,
  brilho: number,
  macro: number,
  rug: number,
  aoCarregar: () => void,
  extra = '',
) {
  const m = new MeshStandardMaterial({ roughness: rug, side: DoubleSide });
  m.name = nome;
  const [r, g, b] = [1, 3, 5].map((i) => Math.pow(parseInt(tinta.slice(i, i + 2), 16) / 255, 2.2) * brilho);
  return enxertar(m, {
    chave: 'entorno-imagem-' + nome,
    uniforms: { uMapa: { value: textura(arquivo, aoCarregar) } },
    decl: 'uniform sampler2D uMapa;',
    cor: `
      vec3 nf = normalDaFace();
      vec3 peso = pow(abs(nf), vec3(6.0));
      peso /= peso.x + peso.y + peso.z;
      vec3 p = vMundo * ${numero(1 / tam)};
      vec3 c = texture2D(uMapa, p.zy).rgb * peso.x
             + texture2D(uMapa, p.xz).rgb * peso.y
             + texture2D(uMapa, p.xy).rgb * peso.z;
      float mm = rampa(fbm(vec2(vMundo.x + vMundo.z, vMundo.y) * 0.08 + 3.0), 0.3, 0.7);
      diffuseColor.rgb = c * vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) * mix(${numero(1 - macro)}, ${numero(1 + macro * 0.6)}, mm);
      ${extra}
    `,
  });
}

export interface OpcoesPbr {
  /** metros por repetição */
  tam: number;
  tinta?: string;
  brilho?: number;
  /** variação de tom em grande escala */
  macro?: number;
  rug?: number;
  /** força do relevo (0 = sem) */
  relevo?: number;
  /** mistura a textura em duas escalas (chão grande) */
  duplo?: boolean;
  /** saturação da cor (1 = como está) */
  satur?: number;
  /** código extra que altera diffuseColor (tem nf, p, c) */
  extra?: string;
  /** soma em totalEmissiveRadiance */
  luz?: string;
  /** deslocamento por paralaxe com o mapa de altura "_d": profundidade em metros (0 = sem) */
  deslocamento?: number;
}

/** textura de imagem com relevo, projetada pelos três eixos (o .glb não tem UV) */
export function pbr(nome: string, arquivo: string, op: OpcoesPbr, aoCarregar: () => void) {
  const { tam, tinta = '#ffffff', brilho = 1, macro = 0.12, rug = 0.85, relevo = 1, duplo = false, satur = 1 } = op;
  if (op.deslocamento) return pbrDeslocado(nome, arquivo, op, aoCarregar);
  const m = new MeshStandardMaterial({ roughness: rug, side: DoubleSide });
  m.name = nome;
  const [r, g, b] = [1, 3, 5].map((i) => Math.pow(parseInt(tinta.slice(i, i + 2), 16) / 255, 2.2) * brilho);
  const esc = numero(1 / tam);
  // duplo: segunda escala maior, girada e deslocada; manchas grandes escolhem uma ou outra
  return enxertar(m, {
    chave: 'entorno-pbr-' + nome,
    uniforms: {
      uMapa: { value: textura(arquivo, aoCarregar) },
      ...(relevo > 0 ? { uRelevo: { value: textura(arquivo + '_n', aoCarregar, true) } } : {}),
    },
    decl: `
      uniform sampler2D uMapa;
      ${relevo > 0 ? 'uniform sampler2D uRelevo;' : ''}
    `,
    cor: `
      vec3 nf = normalDaFace();
      vec3 w = pesos(nf);
      vec3 p = vMundo * ${esc};
      vec3 p2 = vec3(p.z, p.y, -p.x) * 0.42 + vec3(0.37, 0.71, 0.13);
      #define COR(q) triCor(uMapa, q, w)
      vec3 c = ${duplo ? 'mix(COR(p), COR(p2), rampa(fbm(vMundo.xz * 0.035 + 11.0), 0.35, 0.65))' : 'COR(p)'};
      #undef COR
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, ${numero(satur)});
      float mm = rampa(fbm(vec2(vMundo.x + vMundo.z, vMundo.y) * 0.08 + 3.0), 0.3, 0.7);
      diffuseColor.rgb = c * vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) * mix(${numero(1 - macro)}, ${numero(1 + macro * 0.6)}, mm);
      ${op.extra ?? ''}
    `,
    normal:
      relevo > 0
        ? `
      vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      vec3 w = pesos(nW);
      vec3 p = vMundo * ${esc};
      vec3 p2 = vec3(p.z, p.y, -p.x) * 0.42 + vec3(0.37, 0.71, 0.13);
      #define REL(q) triRelevo(uRelevo, q, w, nW, ${numero(relevo)})
      vec3 n2 = ${duplo ? 'normalize(mix(REL(p), REL(p2), rampa(fbm(vMundo.xz * 0.035 + 11.0), 0.35, 0.65)))' : 'REL(p)'};
      #undef REL
      normal = normalize((viewMatrix * vec4(n2, 0.0)).xyz);
    `
        : undefined,
    luz: op.luz,
  });
}

/** como pbr(), com deslocamento por paralaxe: as juntas e as placas ganham profundidade de verdade na vista,
 * não só luz. Calcula a coordenada deslocada de cada eixo na cor e usa a mesma no relevo. Some aos poucos de 60 a 110 m
 * da câmera, onde não se nota e só custaria. */
function pbrDeslocado(nome: string, arquivo: string, op: OpcoesPbr, aoCarregar: () => void) {
  const { tam, tinta = '#ffffff', brilho = 1, macro = 0.12, rug = 0.85, relevo = 1, satur = 1 } = op;
  const m = new MeshStandardMaterial({ roughness: rug, side: DoubleSide });
  m.name = nome;
  const [r, g, b] = [1, 3, 5].map((i) => Math.pow(parseInt(tinta.slice(i, i + 2), 16) / 255, 2.2) * brilho);
  const esc = numero(1 / tam);
  return enxertar(m, {
    chave: 'entorno-pbr-desl-' + nome,
    uniforms: {
      uMapa: { value: textura(arquivo, aoCarregar) },
      uRelevo: { value: textura(arquivo + '_n', aoCarregar, true) },
      uAltura: { value: textura(arquivo + '_d', aoCarregar, true) },
    },
    decl: `
      uniform sampler2D uMapa;
      uniform sampler2D uRelevo;
      uniform sampler2D uAltura;
      vec2 gUx, gUy, gUz;   // coordenadas já deslocadas (cor -> relevo)
    `,
    cor: `
      vec3 nf = normalDaFace();
      vec3 w = pesos(nf);
      vec3 p = vMundo * ${esc};
      gUx = p.zy; gUy = p.xz; gUz = p.xy;
      vec3 V = cameraPosition - vMundo;
      float dist = length(V);
      V /= dist;
      float prof = ${numero(op.deslocamento! / tam)} * smoothstep(110.0, 60.0, dist);
      if (prof > 0.0) {
        // por eixo: deslocamento = -(vista no plano) / (vista na normal), em unidades da textura;
        // o lado visto de cada eixo é sempre o virado para a câmera
        float sx = abs(V.x), sy = abs(V.y), sz = abs(V.z);
        if (w.x > 0.01 && sx > 0.05) gUx = paralaxe(uAltura, gUx, -vec2(V.z, V.y) / max(sx, 0.2) * prof);
        if (w.y > 0.01 && sy > 0.05) gUy = paralaxe(uAltura, gUy, -vec2(V.x, V.z) / max(sy, 0.2) * prof);
        if (w.z > 0.01 && sz > 0.05) gUz = paralaxe(uAltura, gUz, -vec2(V.x, V.y) / max(sz, 0.2) * prof);
      }
      vec3 c = triCorUV(uMapa, gUx, gUy, gUz, w);
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, ${numero(satur)});
      float mm = rampa(fbm(vec2(vMundo.x + vMundo.z, vMundo.y) * 0.08 + 3.0), 0.3, 0.7);
      diffuseColor.rgb = c * vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)}) * mix(${numero(1 - macro)}, ${numero(1 + macro * 0.6)}, mm);
      // fundo das juntas mais escuro (a luz entra pouco)
      float h = triCorUV(uAltura, gUx, gUy, gUz, w).r;
      diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.02, 0.25, h));
      ${op.extra ?? ''}
    `,
    normal: `
      vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      vec3 w = pesos(nW);
      vec3 n2 = triRelevoUV(uRelevo, gUx, gUy, gUz, w, nW, ${numero(relevo)});
      normal = normalize((viewMatrix * vec4(n2, 0.0)).xyz);
    `,
    luz: op.luz,
  });
}

/** material do .blend (BlenderKit, 16/12/2026): as imagens são assadas do próprio material, já com todos
 * os nós, num ladrilho de `tam` metros (scripts/texturas_site_exterior.py -> /textures/<chave>.jpg e _n.jpg).
 * Sem tinta, manchas ou escorridos por cima: fica igual ao .blend. */
export function doBlend(
  nome: string,
  chave: string,
  tam: number,
  rug: number,
  aoCarregar: () => void,
  extra: Partial<OpcoesPbr> & { met?: number } = {},
) {
  const { met = 0, ...op } = extra;
  const m = pbr(nome, chave, { tam, tinta: '#ffffff', brilho: 1, macro: 0, rug, relevo: 1, satur: 1, ...op }, aoCarregar);
  m.metalness = met;
  return m;
}

/** metros por repetição de cada textura do exterior (escala real do material no .blend) */
export const TAM = {
  fachada: 1.5,
  concretoBase: 2.0,
  calcada: 1.79,
  calcadao: 2.0,
  pisoPraca: 1.2,
  pisoParque: 1.8,
  quadra: 2.0,
  grama: 2.0,
  madeira: 2.0,
  lambri: 1.0,
  acoGalv: 2.0,
  casca: 0.2,
  pedra: 2.0,
};

/** concreto do prédio e das estruturas: Poliigon (placas com juntas finas), manchas e escorridos (antes do BlenderKit) */
export function concretoBrutalista(nome: string, aoCarregar: () => void) {
  return pbr(
    nome,
    'concreto_pol',
    {
      tam: 6.0,
      tinta: '#d3cec6',
      brilho: 1.3,
      macro: 0.14,
      rug: 0.9,
      relevo: 1.0,
      deslocamento: 0.06,
      extra: `
      bool deitada = abs(nf.y) > 0.7;
      if (!deitada) {
        float h = vMundo.x * 0.83 + vMundo.z * 0.61;
        float esc = rampa(fbm(vec2(h * 3.1, vMundo.y * 0.12) + 7.0), 0.5, 0.8);
        diffuseColor.rgb *= mix(1.0, 0.82, esc);
      }
      float mancha = rampa(fbm(vec2(vMundo.x + vMundo.z, vMundo.y) * 0.25 + 19.0), 0.45, 0.75);
      diffuseColor.rgb *= mix(1.0, 0.88, mancha);
    `,
    },
    aoCarregar,
  );
}

/** piso visto de cima (asfalto, calçada), com a luz dos postes à noite */
const LUZ_POSTES = `
      float poste = rampa(fbm(vMundo.xz * 0.07 + 9.0), 0.42, 0.72);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.3) * uNoite * (0.25 + 1.2 * poste);
    `;

/** canteiro de flores: pontos coloridos sobre folhagem */
function flores(nome: string) {
  const m = padrao(nome, '#ffffff', 0.8);
  return enxertar(m, {
    chave: 'entorno-flores',
    cor: `
      vec2 p = vMundo.xz * 6.0;
      vec2 cel = floor(p);
      float s = sorteio(cel.x * 17.0 + cel.y * 131.0);
      float d = length(fract(p) - 0.5);
      vec3 flor = s < 0.3 ? ${vec3('#c0174a')} : s < 0.55 ? ${vec3('#f0b412')} : s < 0.8 ? ${vec3('#e46fa0')} : ${vec3('#f1ede4')};
      vec3 folha = ${vec3('#2f5420')} * mix(0.7, 1.2, ruido(vMundo.xz * 9.0));
      diffuseColor.rgb = mix(flor, folha, smoothstep(0.28, 0.42, d));
    `,
  });
}

/** tela com furos (alambrado, redes): fios desenhados pela posição, o resto recortado */
function tela(nome: string, cor: string, passo: number, fio: number, diagonal: boolean) {
  const m = padrao(nome, cor, 0.45, diagonal ? 0.6 : 0);
  m.alphaTest = 0.5;
  return enxertar(m, {
    chave: 'entorno-tela-' + nome,
    cor: `
      vec3 nf = normalDaFace();
      vec2 t = normalize(vec2(-nf.z, nf.x) + 1e-5);
      vec2 uv = abs(nf.y) > 0.7 ? vMundo.xz : vec2(dot(vMundo.xz, t), vMundo.y);
      vec2 q = ${diagonal ? 'vec2(uv.x + uv.y, uv.x - uv.y)' : 'uv'} / ${numero(passo)};
      vec2 f = abs(fract(q) - 0.5);
      float w = ${numero(fio / passo / 2)} + fwidth(q.x) * 0.6;
      float linha = max(step(0.5 - w, f.x), step(0.5 - w, f.y));
      // ao longe os fios ficam mais finos que um pixel: vira uma trama meio transparente
      float longe = smoothstep(0.25, 0.6, fwidth(q.x));
      diffuseColor.a = mix(linha, step(0.5, fract(sorteio(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 7.0) * 3.0)) * 0.9, longe);
    `,
  });
}

/** luminárias: acendem à noite */
function luminaria(nome: string) {
  const m = padrao(nome, '#fff1d6', 0.4);
  return enxertar(m, {
    chave: 'entorno-luz',
    luz: 'totalEmissiveRadiance += vec3(1.0, 0.78, 0.5) * (0.1 + uNoite * 7.0);',
  });
}

/** água do lago: escura, lisa e com ondas pequenas que refletem o céu */
function agua(nome: string) {
  const m = new MeshStandardMaterial({ roughness: 0.05, metalness: 0.0, side: DoubleSide });
  m.color.set('#0e2c30');
  m.name = nome;
  m.envMapIntensity = 1.35;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = TEMPO;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec2 p = vMundo.xz;
          float t = uTempo;
          vec2 g = vec2(cos(p.x * 0.31 + t * 0.9) * 0.31, cos(p.y * 0.37 - t * 0.7) * 0.37) * 0.05;
          g += (vec2(ruido(p * 2.3 + t * 1.7), ruido(p.yx * 2.1 - t * 1.3)) - 0.5) * 0.08;
          normal = normalize(normal + (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz);
        }`,
      );
  };
  return enxertar(m, {
    chave: 'entorno-agua',
    cor: 'diffuseColor.rgb *= mix(0.85, 1.1, rampa(fbm(vMundo.xz * 0.03), 0.3, 0.7));',
  });
}

/**
 * Materiais do entorno. Com `so`, cria só os desses nomes (a versão leve usa poucos e assim
 * não baixa as texturas dos outros).
 */
export function materiaisDoEntorno(aoCarregar: () => void, so?: Set<string>): Record<string, MeshStandardMaterial> {
  const fabricas: [string, () => MeshStandardMaterial][] = [
    // terreno de 1,6 km: a mesma grama do .blend em duas escalas, senão vira um xadrez visto de cima
    ['ENT_Terreno_Grama', () => doBlend('ENT_Terreno_Grama', 'ext_grama', TAM.grama, 0.95, aoCarregar, { duplo: true })],
    ['ENT_Grama', () => doBlend('ENT_Grama', 'ext_grama', TAM.grama, 0.95, aoCarregar)],
    ['ENT_Agua_Lago', () => agua('ENT_Agua_Lago')],
    ['ENT_Asfalto', () => pbr('ENT_Asfalto', 'asfalto', { tam: 4.0, brilho: 0.9, macro: 0.22, rug: 0.92, relevo: 0.9, duplo: true, luz: LUZ_POSTES }, aoCarregar)],
    ['ENT_Calcada', () => doBlend('ENT_Calcada', 'ext_calcada', TAM.calcada, 0.9, aoCarregar, { luz: LUZ_POSTES })],
    ['ENT_Concreto_Aparente_Claro', () => doBlend('ENT_Concreto_Aparente_Claro', 'ext_concreto_base', TAM.concretoBase, 0.85, aoCarregar)],
    ['ENT_Concreto_Brutalista', () => doBlend('ENT_Concreto_Brutalista', 'ext_fachada', TAM.fachada, 0.9, aoCarregar)],
    ['ENT_Piso_Praca', () => doBlend('ENT_Piso_Praca', 'ext_piso_praca', TAM.pisoPraca, 0.6, aoCarregar, { luz: LUZ_POSTES })],
    ['ENT_Piso_Parque', () => doBlend('ENT_Piso_Parque', 'ext_piso_parque', TAM.pisoParque, 0.85, aoCarregar, { luz: LUZ_POSTES })],
    ['ENT_Calcadao', () => doBlend('ENT_Calcadao', 'ext_calcadao', TAM.calcadao, 0.85, aoCarregar, { duplo: true, luz: LUZ_POSTES })],
    ['ENT_Madeira_Exterior', () => doBlend('ENT_Madeira_Exterior', 'ext_madeira', TAM.madeira, 0.6, aoCarregar)],
    ['ENT_Madeira_Freijo', () => triplanar('ENT_Madeira_Freijo', 'madeira', 1.2, '#ffffff', 0.9, 0.1, 0.6, aoCarregar)],
    ['ENT_Faixa_Pedestre', () => pintura('ENT_Faixa_Pedestre', '#e6e5de')],
    ['ENT_Pintura_Amarela', () => pintura('ENT_Pintura_Amarela', '#d8a019')],
    ['ENT_Aco_Galvanizado', () => doBlend('ENT_Aco_Galvanizado', 'ext_aco_galv', TAM.acoGalv, 0.35, aoCarregar, { met: 0.8 })],
    ['ENT_Guarda_Corpo_Metal', () => liso('ENT_Guarda_Corpo_Metal', '#3a3b3d', 0.4, 0.7)],
    ['ENT_Inox_Escovado', () => liso('ENT_Inox_Escovado', '#c8cacc', 0.3, 0.9)],
    ['ENT_Lixeira_Laranja', () => liso('ENT_Lixeira_Laranja', '#d9531e', 0.5)],
    ['ENT_Luz_Poste_Praca', () => luminaria('ENT_Luz_Poste_Praca')],
    ['ENT_Parede_Reboco_Branco', () => liso('ENT_Parede_Reboco_Branco', '#e8e5de', 0.85)],
    ['ENT_Placa_Azul', () => liso('ENT_Placa_Azul', '#0b3f8f', 0.5)],
    ['ENT_Placa_Preto', () => liso('ENT_Placa_Preto', '#111111', 0.6)],
    ['ENT_Placa_Verde', () => liso('ENT_Placa_Verde', '#0b5a33', 0.5)],
    ['ENT_Placa_Vermelha', () => liso('ENT_Placa_Vermelha', '#b51a1a', 0.5)],
    ['ENT_Poste_Branco', () => liso('ENT_Poste_Branco', '#dcdcd8', 0.4)],
    ['ENT_Flutuante', () => liso('ENT_Flutuante', '#b5b7b5', 0.6)],
    ['ENT_Vidro_Preto', () => liso('ENT_Vidro_Preto', '#0d1114', 0.1, 0.3, 0.02)],
    ['ENT_Quadra_Cimento', () => doBlend('ENT_Quadra_Cimento', 'ext_quadra', TAM.quadra, 0.7, aoCarregar)],
    ['ENT_Quadra_Verde', () => liso('ENT_Quadra_Verde', '#2c6b44', 0.75)],
    ['ENT_Quadra_Azul', () => liso('ENT_Quadra_Azul', '#1d4e8f', 0.75)],
    ['ENT_Flores', () => flores('ENT_Flores')],
    ['ENT_Alambrado', () => tela('ENT_Alambrado', '#8d9093', 0.07, 0.009, true)],
    ['ENT_Rede_Branca', () => tela('ENT_Rede_Branca', '#e6e6e2', 0.12, 0.012, false)],
    ['ENT_Rede_Preta', () => tela('ENT_Rede_Preta', '#0a0a0a', 0.1, 0.01, false)],
  ];
  return Object.fromEntries(fabricas.filter(([nome]) => !so || so.has(nome)).map(([nome, criar]) => [nome, criar()]));
}
