// Materiais da cidade, refeitos a partir de cr_cidade.py e cr_texturas.py.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { enxertar, numero, textura, vec3 } from './base';

const PAREDES: [number, string][] = [
  [0.0, '#d6d0c3'], [0.11, '#c7b99b'], [0.21, '#b4b2ab'], [0.31, '#9a968d'], [0.39, '#d2c088'],
  [0.46, '#a66e58'], [0.52, '#9cadb5'], [0.58, '#cba596'], [0.64, '#8a5442'], [0.7, '#a5bba4'],
  [0.76, '#dedcd6'], [0.83, '#7c7871'], [0.9, '#c5bba6'], [0.95, '#6c7b82'],
];

/** função GLSL equivalente a um ColorRamp "constant" do Blender */
function degraus(nome: string, paradas: [number, string][]) {
  return `vec3 ${nome}(float x) {
    vec3 c = ${vec3(paradas[0][1])};
    ${paradas.slice(1).map(([t, hex]) => `c = mix(c, ${vec3(hex)}, step(${numero(t)}, x));`).join('\n    ')}
    return c;
  }`;
}

/** à noite o chão devolve a luz dos postes, em manchas */
const LUZ_DA_RUA = `
  float poste = rampa(fbm(vMundo.xz * 0.07 + 9.0), 0.42, 0.72);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.3) * uNoite * (0.35 + 1.6 * poste);
`;

const PREDIO_VERTICE = {
  verticeDecl: 'attribute vec2 _uvm;\nattribute vec3 _bld;\nvarying vec2 vUvm;\nvarying vec3 vBld;',
  vertice: 'vUvm = _uvm;\nvBld = _bld;',
};

function padrao(nome: string, rug: number) {
  const m = new MeshStandardMaterial({ roughness: rug, side: DoubleSide });
  m.name = nome;
  return m;
}

function liso(nome: string, cor: string, variacao = 0.12, rug = 0.9) {
  const m = padrao(nome, rug);
  m.color.set(cor);
  return enxertar(m, {
    chave: 'cidade-liso-' + nome,
    cor: `diffuseColor.rgb *= mix(${numero(1 - variacao)}, ${numero(1 + variacao)}, rampa(fbm(vMundo.xz * 0.9), 0.35, 0.65));`,
  });
}

/** piso com textura de imagem vista de cima */
function piso(nome: string, arquivo: string, tam: number, brilho: number, macro: number, aoCarregar: () => void) {
  const m = padrao(nome, 0.9);
  return enxertar(m, {
    chave: 'cidade-piso-' + nome,
    uniforms: { uMapa: { value: textura(arquivo, aoCarregar) } },
    decl: 'uniform sampler2D uMapa;',
    cor: `
      float m = rampa(fbm(vMundo.xz * 0.08 + 3.0), 0.3, 0.7);
      diffuseColor.rgb = texture2D(uMapa, vMundo.xz * ${numero(1 / tam)}).rgb * ${numero(brilho)}
        * mix(${numero(1 - macro)}, ${numero(1 + macro * 0.6)}, m);
    `,
    luz: LUZ_DA_RUA,
  });
}

const FACHADA_FUNCOES = `
  ${degraus('corParede', PAREDES)}
  ${degraus('corJanela', [[0, '#1c2328'], [0.4, '#2b3740'], [0.62, '#49565e'], [0.78, '#7a7062'], [0.9, '#a7a39b'], [0.96, '#c7ab78']])}
  ${degraus('corLetreiro', [[0, '#9a3a31'], [0.15, '#c9a64a'], [0.28, '#2f5a8a'], [0.4, '#3c7458'], [0.52, '#ece9e2'], [0.64, '#b9683a'], [0.74, '#5d4170'], [0.84, '#1e1e1e'], [0.92, '#b8bcc0']])}
  ${degraus('corLoja', [[0, '#1b2328'], [0.3, '#2a2f2c'], [0.45, '#5a4a36'], [0.55, '#20262a']])}
`;

/** fachada dos prédios vizinhos: parede, janelas, lojas no térreo e luzes à noite */
function fachada() {
  const m = padrao('CID_Cidade_Fachada', 0.86);
  return enxertar(m, {
    chave: 'cidade-fachada',
    ...PREDIO_VERTICE,
    decl: `varying vec2 vUvm;\nvarying vec3 vBld;\nfloat gVidro; float gAcesa;\n${FACHADA_FUNCOES}`,
    cor: `
      float U = vUvm.x, V = vUvm.y;
      float bv = vBld.x, gf = max(vBld.y, 0.1), fh = max(vBld.z, 0.1);
      vec3 parede = corParede(bv);
      float suja = rampa(fbm(vUvm * vec2(1.8, 0.12) + bv * 40.0), 0.38, 0.74);
      parede *= mix(vec3(1.0), mix(vec3(1.0), ${vec3('#8d877e')}, suja), 0.55);

      // pavimentos
      float px = fract(bv * 7.31) * 1.6 + 2.7;
      float ux = U / px;
      float lf = fract(bv * 3.77) * 0.36 + 0.40;
      if (fract(bv * 11.3) < 0.22) lf = 0.94;
      float vv = V - gf;
      float ly = vv / fh;
      float fy = fract(ly);
      float ax = fwidth(ux) + 1e-4;
      float ay = fwidth(ly) + 1e-4;
      float longe = smoothstep(0.3, 0.7, max(ax, ay));
      float jx = 1.0 - smoothstep(lf * 0.5 - ax, lf * 0.5 + ax, abs(fract(ux) - 0.5));
      float jy = smoothstep(0.30 - ay, 0.30 + ay, fy) * (1.0 - smoothstep(0.86 - ay, 0.86 + ay, fy));
      float alto = step(0.2, vv);
      float janela = mix(jx * jy, lf * 0.56, longe) * alto;
      float cinta = (1.0 - step(0.05, fy)) * alto * (1.0 - longe);
      float celula = floor(ux) + floor(ly) * 57.0 + floor(bv * 1000.0 + 0.5);
      float sj = sorteio(celula);
      vec3 vidro = mix(corJanela(sj), ${vec3('#3d474e')}, longe);
      vec3 cor = mix(parede * mix(vec3(1.0), ${vec3('#b5b1aa')}, cinta), vidro, janela);
      gVidro = janela;
      gAcesa = (1.0 - step(uAcesas * 0.75, sorteio(celula + 17.3))) * janela;

      // térreo: lojas, portas de enrolar e letreiros
      if (V < gf) {
        float pb = fract(bv * 5.19) * 1.8 + 3.6;
        float ub = U / pb;
        float vao = floor(ub) + floor(bv * 777.0 + 0.5);
        float s1 = sorteio(vao), s2 = sorteio(vao + 31.7);
        float pilar = step(0.43, abs(fract(ub) - 0.5));
        vec3 terreo = parede;
        float aberto = step(V, gf - 1.05);
        vec3 enrolar = mix(${vec3('#8e9297')}, ${vec3('#767a7f')}, step(0.5, fract(V * 9.0)));
        vec3 vitrine = s1 > 0.62 ? enrolar : corLoja(s1);
        terreo = mix(terreo, vitrine, aberto);
        float letreiro = step(gf - 0.95, V) * step(V, gf - 0.25);
        terreo = mix(terreo, corLetreiro(s2), letreiro);
        cor = mix(terreo, parede, pilar);
        gVidro = aberto * (1.0 - pilar) * (1.0 - step(0.62, s1));
        gAcesa = max(gVidro, letreiro * (1.0 - pilar)) * step(0.5, s2) * uNoite * 0.6;
      }
      if (V < 0.0) { cor = ${vec3('#4b4845')}; gVidro = 0.0; gAcesa = 0.0; }
      diffuseColor.rgb = cor;
    `,
    rugosidade: 'roughnessFactor = mix(0.86, 0.12, gVidro);',
    luz: `
      float quente = sorteio(floor(vUvm.x * 0.7) + floor(vUvm.y * 0.33) * 31.0);
      totalEmissiveRadiance += mix(vec3(1.0, 0.55, 0.22), vec3(0.95, 0.88, 0.7), quente) * gAcesa * uBrilho * 0.75;
      // paredes baixas recebem a luz da rua
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.6, 0.3) * uNoite * 0.8 * exp(-max(vUvm.y, 0.0) / 6.0);
    `,
  });
}

function empena() {
  const m = padrao('CID_Cidade_Empena', 0.93);
  return enxertar(m, {
    chave: 'cidade-empena',
    ...PREDIO_VERTICE,
    decl: `varying vec2 vUvm;\nvarying vec3 vBld;\n${degraus('corEmpena', [[0, '#cfc9bd'], [0.3, '#b9b3a8'], [0.55, '#d8d3c9'], [0.75, '#a7a197'], [0.9, '#c4b7a3']])}`,
    cor: `
      float suja = rampa(fbm(vUvm * vec2(1.1, 0.09) + vBld.x * 90.0), 0.42, 0.8);
      diffuseColor.rgb = corEmpena(fract(vBld.x * 3.3)) * mix(vec3(1.0), mix(vec3(1.0), ${vec3('#8d867c')}, suja), 0.45);
    `,
  });
}

function cobertura(aoCarregar: () => void) {
  const m = padrao('CID_Cidade_Cobertura', 0.9);
  return enxertar(m, {
    chave: 'cidade-cobertura',
    ...PREDIO_VERTICE,
    uniforms: { uMapa: { value: textura('telha', aoCarregar) } },
    decl: `uniform sampler2D uMapa;\nvarying vec2 vUvm;\nvarying vec3 vBld;\n${degraus('corLaje', [[0, '#7a7771'], [0.3, '#5f5d58'], [0.5, '#8c8880'], [0.66, '#393836'], [0.8, '#8a503c'], [0.9, '#a39f96'], [0.96, '#4c4f52']])}`,
    cor: `
      float suja = rampa(fbm(vMundo.xz * 0.35 + vBld.x * 70.0), 0.34, 0.72);
      vec3 cor = corLaje(fract(vBld.x * 13.7)) * mix(vec3(1.0), mix(vec3(1.0), ${vec3('#77726a')}, suja), 0.6);
      vec3 telha = texture2D(uMapa, vMundo.xz / 3.0).rgb;
      diffuseColor.rgb = fract(vBld.x * 29.3) < 0.18 ? telha : cor;
    `,
  });
}

export function materiaisDaCidade(aoCarregar: () => void): Record<string, MeshStandardMaterial> {
  const tinta = liso('CID_Cidade_Tinta_Viaria', '#e6e5de', 0.1, 0.6);
  // a pintura fica rente ao asfalto: sem isto ela pisca ao longe
  tinta.polygonOffset = true;
  tinta.polygonOffsetFactor = -2;
  tinta.polygonOffsetUnits = -4;
  const lista = [
    piso('CID_Cidade_Asfalto', 'asfalto', 4.0, 0.95, 0.22, aoCarregar),
    piso('CID_Calcada_Concreto', 'calcada', 2.2, 1.0, 0.15, aoCarregar),
    piso('CID_Cidade_Piso_Lote', 'piso_lote', 2.6, 1.0, 0.15, aoCarregar),
    piso('CID_Cidade_Canteiro', 'piso_lote', 2.6, 1.0, 0.15, aoCarregar),
    liso('CID_Gramado', '#4b5f2e', 0.3, 0.95),
    liso('CID_Cidade_Meio_Fio', '#bdb9b0', 0.15),
    tinta,
    liso('CID_Cidade_Chao_Distante', '#5a5955', 0.25, 0.95),
    ...['#9e2b25', '#1f5e8c', '#2d6b3a', '#c9a227', '#5a3c2e', '#d9d4c7'].map((c, i) =>
      liso(`CID_Cidade_Toldo_${i}`, c, 0.06, 0.8),
    ),
    fachada(),
    empena(),
    cobertura(aoCarregar),
  ];
  return Object.fromEntries(lista.map((m) => [m.name, m]));
}

/**
 * Material único dos moldes repetidos (árvores, carros, postes...). A cor está nos vértices
 * (_cor); aTom muda de instância para instância na pintura dos carros e na folhagem.
 */
export function materialDosMoldes(modo: 'pintura' | 'folha') {
  const m = new MeshStandardMaterial({
    roughness: modo === 'pintura' ? 0.38 : 0.82,
    metalness: modo === 'pintura' ? 0.25 : 0,
    side: DoubleSide,
  });
  m.name = 'CID_Molde_' + modo;
  const varia =
    modo === 'pintura'
      ? 'diffuseColor.rgb = vEf.x > 0.5 ? vTom : vCorM;'
      : `float tufo = rampa(fbm(vMundo.xz * 1.9 + vMundo.y * 1.3), 0.36, 0.64);
         diffuseColor.rgb = vEf.x > 0.5 ? vCorM * vTom * mix(0.6, 1.35, tufo) : vCorM;`;
  return enxertar(m, {
    chave: 'cidade-molde-' + modo,
    verticeDecl: 'attribute vec3 _cor;\nattribute vec2 _ef;\nattribute vec3 aTom;\nvarying vec3 vCorM;\nvarying vec2 vEf;\nvarying vec3 vTom;',
    vertice: 'vCorM = _cor;\nvEf = _ef;\nvTom = aTom;',
    decl: 'varying vec3 vCorM;\nvarying vec2 vEf;\nvarying vec3 vTom;',
    cor: varia,
    luz: 'totalEmissiveRadiance += vCorM * vEf.y * uNoite * 5.0;',
  });
}
