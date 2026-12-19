// Luz indireta do céu assada no Cycles (scripts/assar_luz_exterior.py, opção B de 17/12/2026).
// O mapa guarda quanto de céu cada ponto enxerga, já com a luz rebatida entre as superfícies.
// Ele escurece a luz ambiente do céu do Blender (mapa de ambiente) onde há obstáculo: embaixo
// dos blocos, entre os brises, nos cantos. O sol direto continua em tempo real.
import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, TextureLoader, type Material, type Mesh, type Object3D, type Texture } from 'three';

/** o mapa vai de 0 a LUZ_MAX (o mesmo valor do script) */
const LUZ_MAX = 1.5;

export type GrupoLuz = 'predio' | 'entorno' | 'terreno';

const mapas = new Map<GrupoLuz, Texture>();

export function mapaDeLuz(grupo: GrupoLuz, aoCarregar?: () => void) {
  let t = mapas.get(grupo);
  if (!t) {
    t = new TextureLoader().load(`/textures/ext_luz_${grupo}.jpg`, () => aoCarregar?.());
    t.colorSpace = SRGBColorSpace;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
    mapas.set(grupo, t);
  }
  return t;
}

const comLuz = new WeakSet<Material>();

/** liga o mapa de luz a um material já pronto (encadeia com o onBeforeCompile que ele tiver) */
function enxertarLuz(material: Material, mapa: Texture, grupo: GrupoLuz) {
  if (comLuz.has(material)) return;
  comLuz.add(material);
  const antes = material.onBeforeCompile.bind(material);
  const chave = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    antes(shader, renderer);
    shader.uniforms.uLuzAssada = { value: mapa };
    shader.uniforms.uLuzMax = { value: LUZ_MAX };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 _luzuv;\nvarying vec2 vLuzUV;\nvarying vec3 vLuzN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLuzUV = _luzuv;\nvLuzN = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uLuzAssada;\nuniform float uLuzMax;\nvarying vec2 vLuzUV;\nvarying vec3 vLuzN;',
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        {
          // o bake viu só o céu de cima (chão preto); num chão plano e sem obstáculos uma face
          // nesta direção veria (1 + n.y) / 2 do céu: a razão é o quanto falta ou sobra (luz rebatida)
          vec3 assada = texture2D(uLuzAssada, vLuzUV).rgb * uLuzMax;
          float livre = max(0.5 + 0.5 * normalize(vLuzN).y, 0.12);
          vec3 fator = clamp(assada / livre, 0.0, 1.6);
          reflectedLight.indirectDiffuse *= fator;
          float f = clamp(dot(fator, vec3(0.3333)), 0.0, 1.0);
          reflectedLight.indirectSpecular *= mix(f * f, 1.0, 0.25);
        }`,
      );
  };
  material.customProgramCacheKey = () => chave() + '-luzext-' + grupo;
  material.needsUpdate = true;
}

/** percorre um modelo e liga o mapa de luz em toda malha que tem a UV do atlas (_luzuv) */
export function aplicarLuzAssada(raiz: Object3D, grupoDe: (nomeMaterial: string) => GrupoLuz, aoCarregar?: () => void) {
  raiz.traverse((o) => {
    const malha = o as Mesh;
    if (!malha.isMesh || !malha.geometry.getAttribute('_luzuv')) return;
    const lista = Array.isArray(malha.material) ? malha.material : [malha.material];
    for (const m of lista) {
      const grupo = grupoDe(m.name);
      enxertarLuz(m, mapaDeLuz(grupo, aoCarregar), grupo);
    }
  });
}
