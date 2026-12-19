// Céu do Copan_Web.blend (Sky Texture do Blender, espalhamento múltiplo), renderizado por
// scripts/gerar_ceus.py em várias alturas do sol. O céu só depende da altura do sol: o site
// escolhe os dois céus mais próximos, mistura e gira pelo azimute. Vale para qualquer data.
import { useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import { Color, DataTexture, FileLoader, HalfFloatType, LinearFilter, RepeatWrapping, ClampToEdgeWrapping } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const PASTA = '/textures/ceu/';

interface Indice {
  /** força do Background no .blend (o HDR foi gravado com força 1) */
  forca: number;
  /** posição horizontal (0 a 1) do sol na imagem */
  sol_u: number;
  ceus: { elevacao: number; arquivo: string }[];
}

export interface CeusDoBlender {
  forca: number;
  solU: number;
  elevacoes: number[];
  mapas: DataTexture[];
  /** cor média do horizonte de cada céu (linear, já com a força) */
  horizontes: Color[];
}

/** média da faixa logo acima do horizonte (meio da imagem) */
function mediaDoHorizonte(t: DataTexture, forca: number) {
  const { width: w, height: h, data } = t.image as { width: number; height: number; data: Uint16Array };
  const c = new Color(0, 0, 0);
  let n = 0;
  for (let y = Math.floor(h * 0.42); y < Math.floor(h * 0.5); y++) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      c.r += halfParaFloat(data[i]);
      c.g += halfParaFloat(data[i + 1]);
      c.b += halfParaFloat(data[i + 2]);
      n++;
    }
  }
  return c.multiplyScalar(forca / n);
}

function halfParaFloat(h: number) {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}

export function useCeus(): CeusDoBlender {
  const texto = useLoader(FileLoader, PASTA + 'ceus.json') as string;
  const indice = useMemo(() => JSON.parse(texto) as Indice, [texto]);
  const urls = useMemo(() => indice.ceus.map((c) => PASTA + c.arquivo), [indice]);
  const mapas = useLoader(HDRLoader, urls, (l) => (l as HDRLoader).setDataType(HalfFloatType)) as DataTexture[];
  return useMemo(() => {
    for (const m of mapas) {
      m.wrapS = RepeatWrapping;
      m.wrapT = ClampToEdgeWrapping;
      m.magFilter = m.minFilter = LinearFilter;
      m.generateMipmaps = false;
      m.needsUpdate = true;
    }
    return {
      forca: indice.forca,
      solU: indice.sol_u,
      elevacoes: indice.ceus.map((c) => c.elevacao),
      mapas,
      horizontes: mapas.map((m) => mediaDoHorizonte(m, indice.forca)),
    };
  }, [mapas, indice]);
}

/** os dois céus em volta da elevação do sol e o peso do segundo */
export function ceusEmVolta(c: CeusDoBlender, elevacao: number) {
  const e = c.elevacoes;
  if (elevacao <= e[0]) return { a: 0, b: 0, t: 0 };
  for (let i = 1; i < e.length; i++) {
    if (elevacao <= e[i]) return { a: i - 1, b: i, t: (elevacao - e[i - 1]) / (e[i] - e[i - 1]) };
  }
  return { a: e.length - 1, b: e.length - 1, t: 0 };
}

export const VERTICE_CEU_BLENDER = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/**
 * Lê os dois céus do Blender na direção da vista. azSol = azimute do sol na cena (rad, horário a partir de -Z).
 * À noite (abaixo do céu mais escuro) entra o piso noturno (topo/horizonte) para a cena não ficar preta.
 * disco = 1 desenha o sol (só no fundo visível; o mapa de ambiente não leva o disco, que já é a luz direcional).
 */
export const FRAGMENTO_CEU_BLENDER = `
  uniform sampler2D ceuA;
  uniform sampler2D ceuB;
  uniform float mistura;
  uniform float forca;
  uniform float solU;
  uniform float azSol;
  uniform vec3 topoNoite;
  uniform vec3 horizonteNoite;
  uniform float noite;
  uniform vec3 corSol;
  uniform vec3 sol;
  uniform float disco;
  varying vec3 vDir;
  #define PI 3.141592653589793
  void main() {
    vec3 d = normalize(vDir);
    float az = atan(d.x, -d.z);
    vec2 uv = vec2(solU + (az - azSol) / (2.0 * PI), 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI);
    vec3 cor = mix(texture2D(ceuA, uv).rgb, texture2D(ceuB, uv).rgb, mistura) * forca;
    vec3 piso = mix(horizonteNoite, topoNoite, pow(max(d.y, 0.0), 0.55));
    piso = mix(piso, horizonteNoite * 0.94, smoothstep(0.0, -0.18, d.y));
    cor = max(cor, piso * noite);
    float perto = max(dot(d, sol), 0.0);
    float acima = smoothstep(-0.02, 0.02, sol.y);
    cor += corSol * pow(perto, 2400.0) * 40.0 * acima * disco;
    gl_FragColor = vec4(cor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
