// Peças comuns aos materiais: ruído, texturas e o "enxerto" de código no MeshStandardMaterial.
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type IUniform,
  type Texture,
} from 'three';

/** quanto está escuro (0 de dia, 1 à noite) e fração de janelas acesas: valem para toda a cena */
export const GLOBAIS = {
  uNoite: { value: 0 },
  uAcesas: { value: 0 },
  uBrilho: { value: 0 },
};

let ruidoCache: DataTexture | null = null;

/** ruído aleatório 256 x 256; com filtro linear vira um "value noise" barato e sem serrilhado ao longe */
function ruido() {
  if (ruidoCache) return ruidoCache;
  const lado = 256;
  const dados = new Uint8Array(lado * lado * 4);
  let semente = 12345;
  for (let i = 0; i < dados.length; i++) {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    dados[i] = semente >>> 24;
  }
  const t = new DataTexture(dados, lado, lado);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  ruidoCache = t;
  return t;
}

const texturas = new Map<string, Texture>();

/** texturas do Blender (public/textures); carregadas uma vez só. dado = mapa de relevo (sem conversão de cor) */
export function textura(nome: string, aoCarregar?: () => void, dado = false) {
  let t = texturas.get(nome);
  if (!t) {
    t = new TextureLoader().load(`/textures/${nome}.jpg`, () => aoCarregar?.());
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = dado ? NoColorSpace : SRGBColorSpace;
    t.anisotropy = 8;
    texturas.set(nome, t);
  }
  return t;
}

/** cor hex (sRGB) escrita como vec3 linear em GLSL */
export function vec3(hex: string, ganho = 1) {
  const c = new Color(hex);
  return `vec3(${(c.r * ganho).toFixed(4)}, ${(c.g * ganho).toFixed(4)}, ${(c.b * ganho).toFixed(4)})`;
}

export function numero(v: number) {
  return Number.isInteger(v) ? `${v}.0` : String(v);
}

const COMUM = `
uniform sampler2D uRuido;
uniform float uNoite;
uniform float uAcesas;
uniform float uBrilho;
varying vec3 vMundo;
float ruido(vec2 p) { return texture2D(uRuido, p / 256.0).r; }
float fbm(vec2 p) {
  return 0.55 * texture2D(uRuido, p / 256.0).r
       + 0.30 * texture2D(uRuido, p * 2.03 / 256.0 + 0.37).g
       + 0.15 * texture2D(uRuido, p * 4.01 / 256.0 + 0.71).b;
}
float rampa(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
float sorteio(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec3 normalDaFace() { return normalize(cross(dFdx(vMundo), dFdy(vMundo))); }
// textura projetada pelos três eixos (o .glb do entorno não tem UV); w = pesos de cada eixo
vec3 triCor(sampler2D t, vec3 p, vec3 w) {
  vec3 c = vec3(0.0);
  if (w.x > 0.01) c += texture2D(t, p.zy).rgb * w.x;
  if (w.y > 0.01) c += texture2D(t, p.xz).rgb * w.y;
  if (w.z > 0.01) c += texture2D(t, p.xy).rgb * w.z;
  return c;
}
// relevo (mapa normal OpenGL) pelos três eixos, mistura "whiteout"; n = normal no mundo
vec3 triRelevo(sampler2D t, vec3 p, vec3 w, vec3 n, float forca) {
  vec3 r = vec3(0.0);
  if (w.x > 0.01) { vec3 a = texture2D(t, p.zy).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.zy, abs(a.z) * n.x); r += a.zyx * w.x; }
  if (w.y > 0.01) { vec3 a = texture2D(t, p.xz).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.xz, abs(a.z) * n.y); r += a.xzy * w.y; }
  if (w.z > 0.01) { vec3 a = texture2D(t, p.xy).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.xy, abs(a.z) * n.z); r += a.xyz * w.z; }
  return normalize(r + n * 0.001);
}
vec3 pesos(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
// mesmas leituras, com a coordenada de cada eixo já pronta (para o deslocamento por paralaxe)
vec3 triCorUV(sampler2D t, vec2 ux, vec2 uy, vec2 uz, vec3 w) {
  vec3 c = vec3(0.0);
  if (w.x > 0.01) c += texture2D(t, ux).rgb * w.x;
  if (w.y > 0.01) c += texture2D(t, uy).rgb * w.y;
  if (w.z > 0.01) c += texture2D(t, uz).rgb * w.z;
  return c;
}
vec3 triRelevoUV(sampler2D t, vec2 ux, vec2 uy, vec2 uz, vec3 w, vec3 n, float forca) {
  vec3 r = vec3(0.0);
  if (w.x > 0.01) { vec3 a = texture2D(t, ux).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.zy, abs(a.z) * n.x); r += a.zyx * w.x; }
  if (w.y > 0.01) { vec3 a = texture2D(t, uy).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.xz, abs(a.z) * n.y); r += a.xzy * w.y; }
  if (w.z > 0.01) { vec3 a = texture2D(t, uz).xyz * 2.0 - 1.0; a.xy *= forca; a = vec3(a.xy + n.xy, abs(a.z) * n.z); r += a.xyz * w.z; }
  return normalize(r + n * 0.001);
}
// deslocamento por paralaxe (parallax occlusion mapping) num eixo: anda pelo raio da vista dentro do mapa de altura
// (branco = alto) até achar a superfície. uv = coordenada na textura; desl = quanto a uv anda por unidade de profundidade
vec2 paralaxe(sampler2D alt, vec2 uv, vec2 desl) {
  const int N = 16;
  vec2 gx = dFdx(uv);
  vec2 gy = dFdy(uv);
  float passo = 1.0 / float(N);
  vec2 d = desl * passo;
  float camada = 0.0;
  vec2 c = uv;
  float prof = 1.0 - textureGrad(alt, c, gx, gy).r;
  vec2 cAnt = c;
  float profAnt = prof;
  float camAnt = 0.0;
  for (int i = 0; i < N; i++) {
    if (camada >= prof) break;
    cAnt = c; profAnt = prof; camAnt = camada;
    c += d;
    camada += passo;
    prof = 1.0 - textureGrad(alt, c, gx, gy).r;
  }
  float a = prof - camada;
  float b = profAnt - camAnt;
  return mix(c, cAnt, clamp(a / (a - b - 1e-5), 0.0, 1.0));
}
`;

export interface Enxerto {
  /** nome único do programa */
  chave: string;
  uniforms?: Record<string, IUniform>;
  /** declarações extras do vértice e o código que as preenche */
  verticeDecl?: string;
  vertice?: string;
  /** declarações extras do fragmento */
  decl?: string;
  /** altera diffuseColor */
  cor?: string;
  /** altera roughnessFactor */
  rugosidade?: string;
  /** altera a normal (espaço da câmera), depois dos mapas de relevo do three */
  normal?: string;
  /** soma em totalEmissiveRadiance */
  luz?: string;
}

export function enxertar<M extends MeshStandardMaterial>(material: M, e: Enxerto): M {
  const antes = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    antes(shader, renderer);
    Object.assign(shader.uniforms, GLOBAIS, { uRuido: { value: ruido() } }, e.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${e.verticeDecl ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 posMundo = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          posMundo = instanceMatrix * posMundo;
        #endif
        vMundo = (modelMatrix * posMundo).xyz;
        ${e.vertice ?? ''}`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n${COMUM}\n${e.decl ?? ''}`,
    );
    if (e.cor) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{\n${e.cor}\n}`,
      );
    }
    if (e.rugosidade) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n{\n${e.rugosidade}\n}`,
      );
    }
    if (e.normal) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n{\n${e.normal}\n}`,
      );
    }
    if (e.luz) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n{\n${e.luz}\n}`,
      );
    }
  };
  material.customProgramCacheKey = () => e.chave;
  return material;
}
