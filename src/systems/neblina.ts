// Névoa em volta do Copan: some com o fim das ruas, do lago e do terreno.
// A névoa padrão do three.js depende da distância até a câmera; esta depende da distância até o
// centro do prédio (origem da cena), então o entorno próximo fica nítido de qualquer ângulo e
// tudo o que passa de NEBLINA.fim vira cor do horizonte.
import { ShaderChunk } from 'three';

/** metros a partir do centro da lâmina: começo e fim da névoa */
export const NEBLINA = { inicio: 300, fim: 470 };

ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vNeblinaMundo;
#endif
`;

ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vNeblinaMundo = ( inverse( viewMatrix ) * vec4( mvPosition.xyz, 1.0 ) ).xyz;
#endif
`;

ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vNeblinaMundo;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`;

ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, length( vNeblinaMundo.xz ) );
    // um pouco de perspectiva aérea quando a câmera está muito longe
    fogFactor = max( fogFactor, 0.22 * smoothstep( 700.0, 2400.0, vFogDepth ) );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;
