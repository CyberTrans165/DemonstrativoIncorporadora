// Desfoque do que fica longe do Copan (qualidade alta): a cena é desenhada numa imagem com profundidade e,
// na tela, cada ponto é borrado conforme a distância dele até o centro do prédio. Junto com a névoa
// (systems/neblina.ts), esconde o fim das ruas, do lago e do terreno.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  DepthTexture,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
} from 'three';
import { NEBLINA } from '../systems/neblina';

const VERTICE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const FRAGMENTO = /* glsl */ `
  uniform sampler2D tCor;
  uniform sampler2D tProf;
  uniform mat4 projInv;
  uniform mat4 camMundo;
  uniform vec2 texel;
  uniform float inicio;
  uniform float fim;
  uniform float raio;
  varying vec2 vUv;

  float quanto(vec2 uv) {
    float d = texture2D(tProf, uv).r;
    if (d >= 0.9999) return 1.0;                     // céu
    vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    vec3 p = (camMundo * vec4(v.xyz / v.w, 1.0)).xyz;
    return smoothstep(inicio, fim, length(p.xz));
  }

  void main() {
    vec4 cor = texture2D(tCor, vUv);
    float k = quanto(vUv);
    if (k > 0.002) {
      vec3 soma = cor.rgb;
      float peso = 1.0;
      for (int i = 1; i < 18; i++) {
        float a = float(i) * 2.39996;
        float r = sqrt(float(i) / 17.0) * k * raio;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
        // o que está perto (e nítido) não vaza para o fundo borrado
        float w = quanto(uv);
        soma += texture2D(tCor, uv).rgb * w;
        peso += w;
      }
      cor.rgb = soma / peso;
    }
    gl_FragColor = vec4(cor.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export default function DesfoqueDistante() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;

  const recursos = useMemo(() => {
    const alvo = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4 });
    alvo.depthTexture = new DepthTexture(2, 2);
    alvo.depthTexture.type = UnsignedIntType;
    const material = new ShaderMaterial({
      vertexShader: VERTICE,
      fragmentShader: FRAGMENTO,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tCor: { value: alvo.texture },
        tProf: { value: alvo.depthTexture },
        projInv: { value: camera.projectionMatrixInverse },
        camMundo: { value: camera.matrixWorld },
        texel: { value: new Vector2(1, 1) },
        inicio: { value: NEBLINA.inicio * 0.8 },
        fim: { value: NEBLINA.fim },
        raio: { value: 9.0 },
      },
    });
    const tela = new Scene();
    const quadro = new Mesh(new PlaneGeometry(2, 2), material);
    quadro.frustumCulled = false;
    tela.add(quadro);
    return { alvo, material, tela, quadro, camTela: new OrthographicCamera(-1, 1, 1, -1, 0, 1), tamanho: new Vector2() };
  }, [camera]);

  useEffect(
    () => () => {
      recursos.alvo.dispose();
      recursos.material.dispose();
      recursos.quadro.geometry.dispose();
    },
    [recursos],
  );

  // prioridade 1: este quadro desenha a cena no lugar do R3F
  useFrame(() => {
    const { alvo, material, tela, camTela, tamanho } = recursos;
    gl.getDrawingBufferSize(tamanho);
    if (alvo.width !== tamanho.x || alvo.height !== tamanho.y) alvo.setSize(tamanho.x, tamanho.y);
    const u = material.uniforms;
    u.texel.value.set(1 / tamanho.x, 1 / tamanho.y);
    u.projInv.value = camera.projectionMatrixInverse;
    u.camMundo.value = camera.matrixWorld;
    // a escala do borrão acompanha a resolução (o mesmo tamanho aparente em telas finas e grossas)
    u.raio.value = 9.0 * Math.max(1, tamanho.y / 900);
    gl.setRenderTarget(alvo);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.render(tela, camTela);
  }, 1);

  return null;
}
