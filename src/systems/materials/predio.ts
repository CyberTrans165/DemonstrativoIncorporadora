// Materiais do prédio, refeitos a partir dos do Blender (cr_mats.py, cr_texturas.py e cr_texturas2.py).
// Os nomes são os do .glb: "WEB_" + nome do material no .blend sem o "MAT_".
import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import { enxertar, numero, vec3 } from './base';
import { doBlend, pbr, TAM } from './entorno';

/** concreto ou pastilha envelhecida: cor de base, variação, sujeira e escorridos */
function envelhecido(nome: string, base: string, sujeira: number, escorrido: number, corSujeira: string, rug: number) {
  const m = new MeshStandardMaterial({ roughness: rug, side: DoubleSide });
  m.color.set(base);
  m.name = nome;
  return enxertar(m, {
    chave: 'copan-envelhecido-' + nome,
    cor: `
      vec3 n = normalDaFace();
      bool deitada = abs(n.y) > 0.7;
      float h = vMundo.x * 0.83 + vMundo.z * 0.61;
      vec2 p = deitada ? vMundo.xz : vec2(h, vMundo.y);
      float variacao = rampa(fbm(p * 0.8 + 13.0), 0.35, 0.65);
      diffuseColor.rgb *= mix(0.86, 1.0, variacao);
      float s = rampa(fbm(p * 0.33 + 51.0), 0.46, 0.74);
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.0), ${vec3(corSujeira)}, s), ${numero(sujeira)});
      if (!deitada) {
        float e = rampa(fbm(vec2(h * 3.4, vMundo.y * 0.15) + 7.0), 0.45, 0.76);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.0), ${vec3(corSujeira)}, e), ${numero(escorrido)});
      }
    `,
  });
}

/**
 * vidro da fachada: reflete o céu do Blender e, atrás dele, um "interior falso" (interior mapping):
 * cada janela abre para uma sala calculada no shader (parede do fundo, laterais, piso e teto), com
 * cortina ou persiana em parte delas. De dia a sala recebe só a luz da janela; à noite as salas
 * sorteadas acendem (mesma fração de janelas acesas de antes, por horário).
 */
function vidro() {
  const m = new MeshPhysicalMaterial({ roughness: 0.04, metalness: 0.0, ior: 1.6, side: DoubleSide });
  m.name = 'WEB_Vidro_Fachada';
  m.envMapIntensity = 1.2;
  return enxertar(m, {
    chave: 'copan-vidro-interior',
    verticeDecl: 'attribute float _luz;\nvarying float vLuz;',
    vertice: 'vLuz = _luz;',
    decl: 'varying float vLuz;',
    // o vidro em si quase não tem cor própria: o que se vê é reflexo + sala
    cor: 'diffuseColor.rgb = vec3(0.015, 0.018, 0.02);',
    luz: `
      vec3 V = normalize(vMundo - cameraPosition);
      vec3 n = normalDaFace();
      if (dot(n, V) > 0.0) n = -n;                       // n aponta para fora (para a câmera)
      vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), n));
      if (dot(t, t) < 0.5) t = vec3(1.0, 0.0, 0.0);
      vec3 b = cross(n, t);
      // sala de 3,2 m de largura, pé-direito de 2,92 m e 5 m de fundo
      const vec3 SALA = vec3(3.2, 2.92, 5.0);
      vec3 p = vec3(dot(vMundo, t), vMundo.y + 0.35, 0.0) / SALA;
      vec3 d = vec3(dot(V, t), dot(V, b), dot(V, -n)) / SALA;
      vec2 cel = floor(p.xy);
      vec3 f = vec3(fract(p.xy), 0.0);
      vec3 dd = d + sign(d) * 1e-5 + vec3(equal(d, vec3(0.0))) * 1e-5;
      vec3 tt = (step(vec3(0.0), dd) - f) / dd;
      float tm = min(min(tt.x, tt.y), tt.z);
      vec3 h = f + dd * tm;                              // ponto atingido dentro da sala (0..1)
      float s1 = sorteio(cel.x * 7.31 + cel.y * 131.7 + 3.0);
      float s2 = sorteio(cel.x * 3.17 + cel.y * 57.3 + 11.0);
      float s3 = sorteio(cel.x * 1.93 + cel.y * 17.9 + 29.0);
      vec3 parede = mix(${vec3('#d8d0c1')}, ${vec3('#c3cdd0')}, s1);
      parede = mix(parede, ${vec3('#e3ddd2')}, step(0.7, s2));
      vec3 piso = mix(${vec3('#6a4a33')}, ${vec3('#9a8b78')}, s2);
      vec3 teto = ${vec3('#e9e7e1')};
      vec3 alb;
      float lado = 1.0;
      if (tm == tt.z) {
        alb = parede;
        // um móvel escuro (estante, sofá) em parte das salas
        float movel = step(0.45, s3) * step(h.y, 0.32) * step(0.15, h.x) * step(h.x, 0.15 + 0.5 * s3);
        alb = mix(alb, ${vec3('#3b342e')}, movel);
      } else if (tm == tt.y) {
        alb = dd.y < 0.0 ? piso : teto;
      } else {
        alb = parede;
        lado = 0.8;
      }
      // de dia: luz que entra pela janela, mais forte perto do vidro; à noite: lâmpada no teto
      float dia = 1.0 - uNoite;
      float perto = mix(1.0, 0.45, clamp(h.z, 0.0, 1.0));
      vec3 sala = alb * lado * perto * 0.22 * dia;
      if (vLuz > 0.002 && vLuz < uAcesas) {
        vec3 quente = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.85, 0.62), fract(vLuz * 37.0));
        float lamp = mix(0.55, 1.0, fract(vLuz * 53.0)) * mix(1.0, 0.6, abs(h.x - 0.5) * 2.0);
        sala += alb * lado * quente * uBrilho * lamp * 0.9;
      }
      // cortina (fechada em parte da largura) ou persiana, logo atrás do vidro
      float cortina = step(0.62, s1) * step(s3 > 0.5 ? f.x : 1.0 - f.x, mix(0.25, 0.7, s2));
      float persiana = step(0.86, s2) * step(1.0 - mix(0.3, 0.95, s1), f.y) * (0.75 + 0.25 * step(0.5, fract(f.y * 22.0)));
      vec3 tecido = mix(${vec3('#e6ddcb')}, ${vec3('#b9b4a9')}, s3);
      vec3 luzTecido = vec3(0.3 * dia);
      if (vLuz > 0.002 && vLuz < uAcesas) luzTecido += vec3(1.0, 0.7, 0.42) * uBrilho * 0.6;
      sala = mix(sala, tecido * luzTecido, max(cortina, persiana));
      // o reflexo (Fresnel) tira parte da sala
      float cosv = clamp(dot(n, -V), 0.0, 1.0);
      float fres = 0.053 + 0.947 * pow(1.0 - cosv, 5.0);
      totalEmissiveRadiance += sala * (1.0 - fres);
    `,
  });
}

function caixilho() {
  const m = new MeshStandardMaterial({ roughness: 0.38, metalness: 0.85, side: DoubleSide });
  m.color.set('#2d2e2f');
  m.name = 'WEB_Caixilho_Aluminio_Grafite';
  return m;
}

function simples(nome: string, cor: string, rug: number, met = 0) {
  const m = new MeshStandardMaterial({ roughness: rug, metalness: met, side: DoubleSide });
  m.color.set(cor);
  m.name = nome;
  return m;
}

export function materiaisDoPredio(aoCarregar: () => void): Record<string, MeshStandardMaterial> {
  const lista: MeshStandardMaterial[] = [
    // fachada, brises e lajes em concreto claro pintado e a base em concreto liso, como no .blend
    // (BlenderKit, Copan_Render/scripts/texturas_exterior.py, 16/12/2026)
    doBlend('WEB_Concreto_Brutalista', 'ext_fachada', TAM.fachada, 0.9, aoCarregar),
    doBlend('WEB_Concreto_Base', 'ext_concreto_base', TAM.concretoBase, 0.85, aoCarregar),
    doBlend('WEB_Lambri_Madeira', 'ext_lambri', TAM.lambri, 0.55, aoCarregar),
    simples('WEB_Guarda_Corpo_Metal', '#3a3b3d', 0.4, 0.7),
    simples('WEB_Folha_Planta', '#3d5f2a', 0.8),
    simples('WEB_Interior_Embasamento', '#3b342c', 0.9),
    envelhecido('WEB_Pastilha_Branca_Envelhecida', '#ebe7dd', 0.24, 0.3, '#6d675c', 0.35),
    envelhecido('WEB_Pastilha_Cinza_Envelhecida', '#bbb7ac', 0.35, 0.4, '#6d675c', 0.45),
    envelhecido('WEB_Peitoril_Pastilha', '#dcd7cc', 0.28, 0.35, '#6d675c', 0.45),
    envelhecido('WEB_Borda_Laje', '#d9d4ca', 0.22, 0.32, '#5e584f', 0.85),
    pbr('WEB_Concreto_Aparente', 'concreto_pol', { tam: 5.0, tinta: '#d3cec6', brilho: 1.3, macro: 0.16, rug: 0.88, deslocamento: 0.06 }, aoCarregar),
    doBlend('WEB_Concreto_Aparente_Claro', 'ext_concreto_base', TAM.concretoBase, 0.85, aoCarregar),
    pbr('WEB_Embasamento_Madeira_Tiles', 'tabuas', { tam: 1.4, brilho: 0.9, macro: 0.12, rug: 0.6, relevo: 1.2 }, aoCarregar),
    vidro(),
    caixilho(),
  ];
  return Object.fromEntries(lista.map((m) => [m.name, m]));
}
