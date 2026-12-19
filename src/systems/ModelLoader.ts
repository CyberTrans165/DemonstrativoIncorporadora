// Cada modo carrega só o seu arquivo. Aqui ficam os caminhos e o descarte do cache.
import { useGLTF } from '@react-three/drei';
import type { Qualidade } from '../types';

// em desenvolvimento, "?bruto" no endereço usa os arquivos ainda não comprimidos
const BASE = import.meta.env.DEV && new URLSearchParams(location.search).has('bruto') ? '/models-src' : '/models';

export const MODELO_EXTERIOR: Record<Qualidade, string> = {
  alta: `${BASE}/exterior/copan_exterior.glb`,
  leve: `${BASE}/exterior/copan_exterior_baixa.glb`,
};

export const CIDADE = {
  quarteirao: `${BASE}/environment/copan_quarteirao.glb`,
  distante: `${BASE}/environment/cidade_distante.glb`,
  modelos: `${BASE}/environment/cidade_modelos.glb`,
  instancias: `${BASE}/environment/cidade_instancias.json`,
};

/** entorno novo (01/12/2026): terreno, praça, rodovia, lago e parque; substitui a cidade */
export const ENTORNO = {
  fixo: `${BASE}/environment/entorno.glb`,
  modelos: `${BASE}/environment/entorno_modelos.glb`,
  /** árvores Jacaranda e Tree Small (3 níveis cada) e pedras Rock Moss */
  natureza: `${BASE}/environment/natureza.glb`,
  instancias: `${BASE}/environment/entorno_instancias.json`,
  animacao: `${BASE}/environment/entorno_animacao.json`,
};

/** versão leve (celular): só ruas, calçadas e a praça da frente (scripts/entorno_leve.mjs) */
export const ENTORNO_LEVE = {
  fixo: `${BASE}/environment/entorno_leve.glb`,
  instancias: `${BASE}/environment/entorno_leve_instancias.json`,
};

/** apartamento em 3D: geometria e índice; as texturas ficam em /textures/apartamentos */
export const APARTAMENTO = {
  indice: `${BASE}/apartamentos/apartamentos.json`,
  modelo: (posicao: string) => `${BASE}/apartamentos/${posicao}.glb`,
  cor: (posicao: string, qualidade: Qualidade) =>
    `/textures/apartamentos/${posicao}_cor${qualidade === 'leve' ? '_leve' : ''}.jpg`,
  /** luz assada (sol das 10h + lâmpadas), gravada como luz / max em sRGB */
  luz: (posicao: string) => `/textures/apartamentos/${posicao}_luz.jpg`,
  /** texturas dos materiais do .blend, compartilhadas entre os apartamentos */
  textura: (chave: string, qualidade: Qualidade) =>
    `/textures/materiais/${chave}${qualidade === 'leve' ? '_leve' : ''}.jpg`,
};

/** useDraco = false (não busca nada na internet); useMeshopt = true */
export function useModelo(url: string) {
  return useGLTF(url, false, true);
}

export function esquecerModelo(url: string) {
  useGLTF.clear(url);
}
