// Modo apartamento: uma unidade isolada, igual ao .blend. Cada material usa as próprias texturas
// (assadas do Blender por scripts/materiais_web.py, com todos os nós aplicados) e a LUZ vem
// assada (scripts/assar_apartamentos.py): sol das 10h do equinócio pelas janelas, com a sombra
// dos brises, e as lâmpadas e eletrodomésticos acesos. Não há luz em tempo real aqui; o horário
// do site não muda o apartamento.
import { OrbitControls, useTexture } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from 'react';
import {
  BackSide,
  Box3,
  Color,
  LinearSRGBColorSpace,
  DoubleSide,
  FileLoader,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  PerspectiveCamera,
  Plane,
  PMREMGenerator,
  RepeatWrapping,
  ShaderChunk,
  ShaderMaterial,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { iluminacao } from '../systems/LightingSystem';
import { APARTAMENTO, esquecerModelo, useModelo } from '../systems/ModelLoader';
import { liberar } from '../systems/SceneManager';
import type { DataCivil } from '../systems/sun';
import type { Qualidade } from '../types';
import { FRAGMENTO_CEU, VERTICE_CEU } from './ExteriorScene';

export type Vista = 'orbita' | 'cima' | 'planta';
export type Paredes = 'inteiras' | 'baixas' | 'ocultas';

interface Luminaria {
  tipo: string;
  pos: [number, number, number];
  dir: [number, number, number];
  cor: [number, number, number];
  watts: number;
  angulo?: number;
}

/** material do .blend, como o exportador descreve (valores lineares) */
interface MaterialWeb {
  /** tile/unico: texturas próprias; simples: só valores; atlas: cor do atlas do apartamento */
  modo: 'simples' | 'tile' | 'unico' | 'atlas';
  cor?: [number, number, number];
  rug: number;
  met: number;
  mapa?: string;
  mapaRug?: string;
  mapaMet?: string;
  mapaNormal?: string;
  mapaAlfa?: string;
  opacidade?: number;
}

interface Info {
  origem: [number, number, number];
  fora: [number, number];
  luzes: Luminaria[];
  /** luz assada: o JPEG guarda luz / max */
  luz?: { max: number; media?: number; data: string; hora: string };
  materiais?: Record<string, MaterialWeb>;
}

export interface PropsApartamento {
  posicao: string;
  data: DataCivil;
  minutos: number;
  qualidade: Qualidade;
  vista: Vista;
  paredes: Paredes;
  /** muda quando o usuário pede para centralizar */
  reenquadrar: number;
  aoPronto?: () => void;
}

/** altura do corte das paredes, a partir do piso */
const CORTE: Record<Paredes, number> = { inteiras: 99, baixas: 1.1, ocultas: 0.04 };
/** horário da luz assada (igual ao Blender): 10h de 20/03 */
const HORA_FIXA = 10 * 60;
/** luz padrão, se o índice for de uma exportação antiga */
const LUZ_MAX_PADRAO = 8;
/** exposição da luz assada: sobe/desce o brilho do apartamento sem assar de novo */
const EXPOSICAO = 1;
/** brilho dos reflexos do ambiente (a luz difusa vem toda da textura assada) */
const REFLEXOS = 0.45;
/** luz mínima dos móveis, em fração da luz média do apartamento: as frestas finas
 * (portas de armário, bordas) ficam menores que um pixel da luz assada e sairiam pretas */
const PISO_MOVEIS = 0.35;
/** brilho das lâmpadas e visores acesos */
const BRILHO_LAMPADAS = 3;

/** iluminação indireta só da textura assada: o ambiente entra apenas nos reflexos */
const SO_LUZ_ASSADA = ShaderChunk.lights_fragment_maps.replace(
  'iblIrradiance += getIBLIrradiance( geometryNormal );',
  '',
);

// ------------------------------------------------------------------ materiais
/** sem a luz difusa do ambiente: ela já está na luz assada. piso > 0: luz mínima (móveis) */
function soLuzAssada(m: MeshStandardMaterial, piso = 0) {
  const trecho =
    piso > 0
      ? SO_LUZ_ASSADA.replace(
          'irradiance += lightMapIrradiance;',
          `lightMapIrradiance = max( lightMapIrradiance, vec3( ${piso.toFixed(5)} ) );\n\t\tirradiance += lightMapIrradiance;`,
        )
      : SO_LUZ_ASSADA;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', trecho);
  };
  m.customProgramCacheKey = () => `apartamento-luz-assada:${piso.toFixed(5)}`;
}

/** material do .blend: texturas próprias (UV 0) x luz assada (UV 1) */
function materialWeb(
  d: MaterialWeb,
  textura: (chave: string) => Texture,
  atlas: Texture,
  luz: Texture,
  luzMax: number,
  piso: number,
): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    side: DoubleSide,
    roughness: Math.max(0.04, d.rug),
    metalness: d.met,
    lightMap: luz,
    // o Cycles guarda irradiância/π: o three divide a luz por π no difuso
    lightMapIntensity: luzMax * Math.PI * EXPOSICAO,
    envMapIntensity: REFLEXOS,
  });
  if (d.cor) m.color.setRGB(d.cor[0], d.cor[1], d.cor[2], LinearSRGBColorSpace);
  if (d.mapa) m.map = textura(d.mapa);
  else if (d.modo === 'atlas' && !d.cor) m.map = atlas;
  if (d.mapaRug) {
    m.roughnessMap = textura(d.mapaRug);
    m.roughness = 1;
  }
  if (d.mapaMet) {
    m.metalnessMap = textura(d.mapaMet);
    m.metalness = 1;
  }
  if (d.mapaNormal) {
    m.normalMap = textura(d.mapaNormal);
    // UV com a origem em cima (glTF): o verde do mapa do Blender inverte
    m.normalScale = new Vector2(1, -1);
  }
  if (d.mapaAlfa) {
    m.alphaMap = textura(d.mapaAlfa);
    m.alphaTest = 0.5;
  } else if (d.opacidade !== undefined && d.opacidade < 0.99) {
    m.transparent = true;
    m.opacity = d.opacidade;
    m.depthWrite = false;
  }
  soLuzAssada(m, piso);
  return m;
}

function materialEspecial(original: MeshStandardMaterial): MeshStandardMaterial {
  const cor = original.color.clone();
  switch (original.name) {
    case 'AP_vidro':
      return new MeshStandardMaterial({
        color: '#a9c2cc', transparent: true, opacity: 0.14, roughness: 0.04, depthWrite: false, side: DoubleSide,
      });
    case 'AP_vidro_claro':
      return new MeshStandardMaterial({
        color: '#e3ecef', transparent: true, opacity: 0.2, roughness: 0.04, depthWrite: false, side: DoubleSide,
      });
    case 'AP_cortina':
      return new MeshStandardMaterial({
        color: cor, transparent: true, opacity: 0.62, roughness: 1, depthWrite: false, side: DoubleSide,
      });
    case 'AP_espelho':
      return new MeshStandardMaterial({ color: '#e4e7ea', metalness: 1, roughness: 0.03 });
    case 'AP_luz': {
      const m = new MeshStandardMaterial({
        color: cor,
        emissive: '#ffcf8f',
        emissiveIntensity: BRILHO_LAMPADAS,
        roughness: 0.6,
      });
      m.name = 'luz';
      return m;
    }
    default:
      return new MeshStandardMaterial({ color: cor, roughness: 0.6 });
  }
}

/** categoria do objeto (piso, paredes, teto, janelas, moveis): nome do nó logo abaixo da raiz */
function categoria(objeto: Object3D, raiz: Object3D) {
  let o = objeto;
  while (o.parent && o.parent !== raiz) o = o.parent;
  return o.name.replace(/_\d+$/, '');
}

// ------------------------------------------------------------------ cena
export default function ApartmentScene({
  posicao,
  data,
  minutos,
  qualidade,
  vista,
  paredes,
  reenquadrar,
  aoPronto,
}: PropsApartamento) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);

  const texto = useLoader(FileLoader, APARTAMENTO.indice) as string;
  const info = useMemo(() => {
    const indice = JSON.parse(texto) as Record<string, Info>;
    const i = indice[posicao];
    if (!i) throw new Error(`O apartamento ${posicao} ainda não foi exportado do Blender.`);
    return i;
  }, [texto, posicao]);

  const urlModelo = APARTAMENTO.modelo(posicao);
  const { scene: modelo } = useModelo(urlModelo);
  const luzMax = info.luz?.max ?? LUZ_MAX_PADRAO;
  // texturas: atlas de cor e luz do apartamento + as de cada material (compartilhadas entre apartamentos)
  const chaves = useMemo(() => {
    const todas = new Set<string>();
    for (const d of Object.values(info.materiais ?? {})) {
      for (const k of [d.mapa, d.mapaRug, d.mapaMet, d.mapaNormal, d.mapaAlfa]) if (k) todas.add(k);
    }
    return [...todas].sort();
  }, [info]);
  const urls = useMemo(
    () => [
      APARTAMENTO.cor(posicao, qualidade),
      APARTAMENTO.luz(posicao),
      ...chaves.map((k) => APARTAMENTO.textura(k, qualidade)),
    ],
    [posicao, qualidade, chaves],
  );
  const texturas = useTexture(urls);
  const [cor, luzAssada] = texturas;

  // o modelo e as texturas deste apartamento saem da memória ao fechar
  useEffect(
    () => () => {
      liberar(modelo);
      esquecerModelo(urlModelo);
      useTexture.clear(urls);
    },
    [modelo, urlModelo, urls],
  );

  // o céu acompanha a luz assada: 10h do equinócio de março, qualquer que seja o horário do site
  void minutos;
  const luz = useMemo(() => iluminacao({ ano: data.ano, mes: 3, dia: 20 }, HORA_FIXA), [data.ano]);

  // ---------------------------------------------- materiais e corte das paredes
  const corte = useMemo(() => new Plane(new Vector3(0, -1, 0), CORTE.inteiras), []);
  const montagem = useMemo(() => {
    for (const t of [cor, luzAssada]) {
      t.flipY = false; // as coordenadas UV já vêm na convenção do glTF
      t.anisotropy = 8;
      t.colorSpace = SRGBColorSpace; // a luz também foi gravada em sRGB
      t.channel = 1; // atlas e luz usam o UV do bake
      t.needsUpdate = true;
    }
    const porChave = new Map<string, Texture>();
    chaves.forEach((k, i) => {
      const t = texturas[i + 2];
      t.flipY = false;
      t.anisotropy = 8;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.colorSpace = k.endsWith('_cor') ? SRGBColorSpace : NoColorSpace;
      t.channel = 0;
      t.needsUpdate = true;
      porChave.set(k, t);
    });
    const textura = (k: string) => porChave.get(k) as Texture;
    const descricoes = info.materiais ?? {};
    // luz mínima dos móveis, na mesma escala da luz do shader (luz x π x exposição)
    const pisoMoveis = (info.luz?.media ?? 0) * PISO_MOVEIS * Math.PI * EXPOSICAO;
    const reserva: MaterialWeb = { modo: 'atlas', rug: 0.6, met: 0 };
    const doBlend = new Map<string, MeshStandardMaterial>();
    const cortaveis: Material[] = [];
    const lampadas: MeshStandardMaterial[] = [];
    const especiais = new Map<string, MeshStandardMaterial>();
    const caixa = new Box3();

    modelo.traverse((objeto) => {
      const malha = objeto as Mesh;
      if (!malha.isMesh) return;
      const cat = categoria(malha, modelo);
      const original = malha.material as MeshStandardMaterial;
      const ehEspecial = original.name.startsWith('AP_');
      malha.receiveShadow = false;
      malha.castShadow = false;

      if (cat === 'teto') {
        // o teto não aparece (a câmera olha de cima); a sombra dele já está na luz assada
        malha.visible = false;
        return;
      }
      if (cat === 'piso' || cat === 'paredes') caixa.expandByObject(malha);

      const cortavel = cat === 'paredes' || cat === 'janelas';
      let material: MeshStandardMaterial;
      if (!ehEspecial) {
        // cada material do .blend; paredes e janelas têm cópia própria por causa do corte
        const movel = cat === 'moveis';
        const chave = `${cortavel ? 'corte' : movel ? 'movel' : 'livre'}:${original.name}`;
        let m = doBlend.get(chave);
        if (!m) {
          m = materialWeb(descricoes[original.name] ?? reserva, textura, cor, luzAssada, luzMax, movel ? pisoMoveis : 0);
          m.name = original.name;
          doBlend.set(chave, m);
          if (cortavel) cortaveis.push(m);
        }
        material = m;
      } else {
        const chave = `${cat}:${original.name}:${original.color.getHexString()}`;
        material = especiais.get(chave) ?? materialEspecial(original);
        especiais.set(chave, material);
        if (material.name === 'luz' && !lampadas.includes(material)) lampadas.push(material);
        if ((cat === 'paredes' || cat === 'janelas') && !cortaveis.includes(material)) cortaveis.push(material);
      }
      malha.material = material;
    });

    const centro = caixa.getCenter(new Vector3());
    const tamanho = caixa.getSize(new Vector3());
    return { doBlend, cortaveis, lampadas, especiais, centro, tamanho, caixa };
  }, [modelo, cor, luzAssada, luzMax, chaves, texturas, info]);

  useEffect(
    () => () => {
      const m = montagem;
      [...m.doBlend.values(), ...m.especiais.values()].forEach((x) => x.dispose());
    },
    [montagem],
  );

  useLayoutEffect(() => {
    gl.localClippingEnabled = true;
    corte.constant = montagem.caixa.min.y + CORTE[paredes];
    const planos = paredes === 'inteiras' ? [] : [corte];
    for (const m of montagem.cortaveis) {
      if (m.clippingPlanes?.length !== planos.length) m.needsUpdate = true;
      m.clippingPlanes = planos;
    }
    invalidate();
  }, [paredes, corte, montagem, gl, invalidate]);

  // ---------------------------------------------- ambiente: só reflexos (vidro, espelho, piso)
  const gerador = useMemo(() => new PMREMGenerator(gl), [gl]);
  const ambiente = useMemo(() => {
    const sala = new RoomEnvironment();
    const alvo = gerador.fromScene(sala, 0.04);
    sala.dispose();
    return alvo;
  }, [gerador]);
  useEffect(
    () => () => {
      ambiente.dispose();
      gerador.dispose();
    },
    [ambiente, gerador],
  );

  useLayoutEffect(() => {
    scene.environment = ambiente.texture;
    // vidro, cortina e espelho não têm luz assada: o ambiente ilumina só eles
    scene.environmentIntensity = 0.9;
    for (const m of montagem.lampadas) m.emissiveIntensity = BRILHO_LAMPADAS;
    invalidate();
    return () => {
      scene.environment = null;
    };
  }, [scene, ambiente, montagem, invalidate]);

  // ---------------------------------------------- céu
  const ceu = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTICE_CEU,
        fragmentShader: FRAGMENTO_CEU,
        side: BackSide,
        depthWrite: false,
        uniforms: {
          topo: { value: new Color() },
          horizonte: { value: new Color() },
          chao: { value: new Color() },
          corSol: { value: new Color() },
          sol: { value: new Vector3(0, 1, 0) },
        },
      }),
    [],
  );
  useEffect(() => () => ceu.dispose(), [ceu]);
  useLayoutEffect(() => {
    const u = ceu.uniforms;
    u.topo.value.copy(luz.ceuTopo);
    u.horizonte.value.copy(luz.ceuHorizonte);
    u.chao.value.copy(luz.luzChao).multiplyScalar(0.45);
    u.corSol.value.copy(luz.corSol);
    u.sol.value.set(...luz.direcaoSol);
    invalidate();
  }, [luz, ceu, invalidate]);

  // ---------------------------------------------- câmera
  const controles = useRef<ComponentRef<typeof OrbitControls>>(null);
  const destino = useRef<{ alvo: Vector3; orbita: Spherical } | null>(null);
  const enquadrado = useRef(false);
  const enquadramento = useMemo(() => {
    const { centro, tamanho } = montagem;
    const alvo = new Vector3(centro.x, montagem.caixa.min.y + 0.8, centro.z);
    const theta = Math.atan2(info.fora[0], info.fora[1]);
    const aspecto = Math.max(0.45, Math.min(1.8, gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight)));
    const distancia = (Math.hypot(tamanho.x, tamanho.z) * 1.25 + 3) / Math.min(1, aspecto);
    return { alvo, theta, distancia };
  }, [montagem, info, gl]);

  useLayoutEffect(() => {
    camera.near = 0.1;
    camera.far = 600;
    camera.updateProjectionMatrix();
    aoPronto?.();
  }, [camera, aoPronto]);

  useLayoutEffect(() => {
    const c = controles.current;
    if (!c) return;
    const { alvo, theta, distancia } = enquadramento;
    const orbita =
      vista === 'cima' ? new Spherical(distancia * 1.45, 0.0001, theta) : new Spherical(distancia, 0.95, theta + 0.35);
    if (!enquadrado.current) {
      // primeira vez: começa já enquadrado
      enquadrado.current = true;
      c.target.copy(alvo);
      camera.position.setFromSpherical(orbita).add(alvo);
      c.update();
    } else {
      destino.current = { alvo, orbita };
    }
    invalidate();
  }, [vista, reenquadrar, enquadramento, camera, invalidate]);

  useFrame((_, delta) => {
    const c = controles.current;
    const fim = destino.current;
    if (!c || !fim) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 6);
    const agora = new Spherical().setFromVector3(camera.position.clone().sub(c.target));
    const giro = Math.atan2(Math.sin(fim.orbita.theta - agora.theta), Math.cos(fim.orbita.theta - agora.theta));
    agora.theta += giro * k;
    agora.phi += (fim.orbita.phi - agora.phi) * k;
    agora.radius += (fim.orbita.radius - agora.radius) * k;
    agora.makeSafe();
    c.target.lerp(fim.alvo, k);
    camera.position.setFromSpherical(agora).add(c.target);
    c.update();
    const parado =
      c.target.distanceTo(fim.alvo) < 0.01 && Math.abs(giro) < 0.002 && Math.abs(agora.phi - fim.orbita.phi) < 0.002;
    if (parado) destino.current = null;
    else invalidate();
  });

  return (
    <>
      <mesh material={ceu} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[400, 32, 16]} />
      </mesh>
      {/* sem luzes em tempo real: toda a luz do apartamento está na textura assada */}
      <primitive object={modelo} />
      <OrbitControls
        ref={controles}
        makeDefault
        enableDamping
        dampingFactor={0.09}
        screenSpacePanning
        minDistance={2.5}
        maxDistance={60}
        maxPolarAngle={1.5}
        onStart={() => {
          destino.current = null;
        }}
        onChange={() => {
          // o centro da órbita fica dentro do apartamento
          const c = controles.current;
          if (!c) return;
          const antes = c.target.clone();
          const caixa = montagem.caixa.clone().expandByScalar(1);
          c.target.clamp(caixa.min, caixa.max);
          camera.position.add(c.target.clone().sub(antes));
        }}
      />
    </>
  );
}
