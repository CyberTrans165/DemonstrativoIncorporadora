// Modo exterior: o prédio, o entorno (praça, rodovia, lago e parque) e o céu. Nenhum interior é carregado aqui.
import { OrbitControls } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  Component,
  lazy,
  memo,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  BackSide,
  Color,
  DirectionalLight,
  DoubleSide,
  FileLoader,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Spherical,
  Vector2,
  Vector3,
  type MeshStandardMaterial,
} from 'three';
import { alvoInicial, enquadrar, LIMITES, MERGULHO, type Enquadramento } from '../systems/CameraController';
import { contornos, criarAlvos, escolher, POR_ID, prisma, unidadesDoPavimento, volumeDe } from '../systems/ApartmentSelection';
import { iluminacao, type Iluminacao } from '../systems/LightingSystem';
import { GLOBAIS } from '../systems/materials/base';
import { materiaisDoPredio } from '../systems/materials/predio';
import { aplicarLuzAssada } from '../systems/luzAssada';
import { ENTORNO, MODELO_EXTERIOR, useModelo } from '../systems/ModelLoader';
import { NEBLINA } from '../systems/neblina';
import { OCLUSORES_DA_CIDADE } from '../systems/oclusao';
import { NORTE_VERDADEIRO_GRAUS, type DataCivil } from '../systems/sun';
import { ceusEmVolta, FRAGMENTO_CEU_BLENDER, useCeus, VERTICE_CEU_BLENDER } from '../systems/ceuBlender';
import { poseDaCinematica, type DadosAnimacao, type DadosCamera } from '../systems/trafego';
import type { ComandoCamera, Qualidade } from '../types';
// sob demanda: a versão leve nunca baixa o entorno nem o desfoque
const DesfoqueDistante = lazy(() => import('../components/DesfoqueDistante'));
const EntornoScene = lazy(() => import('./EntornoScene'));
const EntornoLeve = lazy(() => import('./EntornoLeve'));

/** cinemática de entrada: 'espera' (parada no primeiro quadro), 'toca' ou 'fim' */
export type ModoCinematica = 'espera' | 'toca' | 'fim';

const DESTAQUE = '#ffc36b';

// ------------------------------------------------------------------ prédio
function Predio({ qualidade, aoPronto }: { qualidade: Qualidade; aoPronto?: () => void }) {
  const { scene } = useModelo(MODELO_EXTERIOR[qualidade]);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const materiais = useMemo(() => materiaisDoPredio(invalidate), [invalidate]);

  useEffect(() => () => Object.values(materiais).forEach((m) => m.dispose()), [materiais]);

  useLayoutEffect(() => {
    scene.traverse((objeto) => {
      const malha = objeto as Mesh;
      if (!malha.isMesh) return;
      malha.castShadow = malha.receiveShadow = qualidade === 'alta';
      const atual = malha.material as MeshStandardMaterial;
      const novo = materiais[atual.name];
      if (novo) malha.material = novo;
    });
    // luz do céu assada no Cycles (oclusão e luz rebatida)
    aplicarLuzAssada(scene, () => 'predio', invalidate);
    gl.shadowMap.needsUpdate = true;
    invalidate();
    aoPronto?.();
  }, [scene, materiais, qualidade, gl, invalidate, aoPronto]);

  return <primitive object={scene} />;
}

// ------------------------------------------------------------------ céu, sol e ambiente
export const VERTICE_CEU = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

export const FRAGMENTO_CEU = `
  uniform vec3 topo;
  uniform vec3 horizonte;
  uniform vec3 chao;
  uniform vec3 corSol;
  uniform vec3 sol;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    vec3 cor = mix(horizonte, topo, pow(max(d.y, 0.0), 0.55));
    cor = mix(cor, chao, smoothstep(0.0, -0.18, d.y));
    float perto = max(dot(d, sol), 0.0);
    float acima = smoothstep(-0.05, 0.03, sol.y);
    cor += corSol * (pow(perto, 900.0) * 3.0 + pow(perto, 12.0) * 0.16) * acima;
    gl_FragColor = vec4(cor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function Ambiente({ luz, qualidade }: { luz: Iluminacao; qualidade: Qualidade }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const sol = useRef<DirectionalLight>(null);
  // céu do Copan_Web.blend (scripts/gerar_ceus.py): fundo, luz ambiente, reflexos e névoa
  const ceus = useCeus();
  const corNevoa = useMemo(() => new Color(), []);
  const ceu = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTICE_CEU_BLENDER,
        fragmentShader: FRAGMENTO_CEU_BLENDER,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          ceuA: { value: null },
          ceuB: { value: null },
          mistura: { value: 0 },
          forca: { value: 1 },
          solU: { value: 0.25 },
          azSol: { value: 0 },
          topoNoite: { value: new Color() },
          horizonteNoite: { value: new Color() },
          noite: { value: 0 },
          corSol: { value: new Color() },
          sol: { value: new Vector3(0, 1, 0) },
          disco: { value: 1 },
        },
      }),
    [],
  );
  useEffect(() => () => ceu.dispose(), [ceu]);

  // o próprio céu vira o mapa de ambiente: é o que os vidros e metais refletem
  const gerador = useMemo(() => new PMREMGenerator(gl), [gl]);
  const cenaDoCeu = useMemo(() => {
    const cena = new Scene();
    cena.add(new Mesh(new SphereGeometry(100, 32, 16), ceu));
    return cena;
  }, [ceu]);
  useEffect(() => () => gerador.dispose(), [gerador]);

  useLayoutEffect(() => {
    const u = ceu.uniforms;
    const { a, b, t } = ceusEmVolta(ceus, luz.elevacao);
    u.ceuA.value = ceus.mapas[a];
    u.ceuB.value = ceus.mapas[b];
    u.mistura.value = t;
    u.forca.value = ceus.forca;
    u.solU.value = ceus.solU;
    u.azSol.value = MathUtils.degToRad(luz.azimute + NORTE_VERDADEIRO_GRAUS);
    // piso noturno: abaixo do céu mais escuro do Blender a cena não fica preta
    u.topoNoite.value.copy(luz.ceuTopo).multiplyScalar(0.35);
    u.horizonteNoite.value.copy(luz.ceuHorizonte).multiplyScalar(0.35);
    u.noite.value = luz.noite;
    u.corSol.value.copy(luz.corSol);
    u.sol.value.set(...luz.direcaoSol);

    // a névoa tem a cor do horizonte do céu do Blender
    corNevoa.copy(ceus.horizontes[a]).lerp(ceus.horizontes[b], t);
    corNevoa.r = Math.max(corNevoa.r, u.horizonteNoite.value.r * luz.noite);
    corNevoa.g = Math.max(corNevoa.g, u.horizonteNoite.value.g * luz.noite);
    corNevoa.b = Math.max(corNevoa.b, u.horizonteNoite.value.b * luz.noite);
    if (scene.fog) scene.fog.color.copy(corNevoa);

    GLOBAIS.uNoite.value = luz.noite;
    GLOBAIS.uAcesas.value = luz.janelasAcesas;
    GLOBAIS.uBrilho.value = luz.brilhoJanelas;

    // o mapa de ambiente não leva o disco do sol: a luz direcional já é o sol
    u.disco.value = 0;
    const alvo = gerador.fromScene(cenaDoCeu, 0, 0.1, 500);
    u.disco.value = 1;
    scene.environment = alvo.texture;
    invalidate();
    return () => {
      scene.environment = null;
      alvo.dispose();
    };
  }, [luz, ceu, ceus, corNevoa, gerador, cenaDoCeu, scene, invalidate]);

  useLayoutEffect(() => {
    const l = sol.current;
    if (!l) return;
    l.target.position.set(0, 20, 0);
    l.target.updateMatrixWorld();
    l.position.set(...luz.direcaoSol).multiplyScalar(450).add(l.target.position);
    // a sombra só é recalculada quando o sol anda
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [luz, gl]);

  return (
    <>
      <mesh material={ceu} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[1800, 32, 16]} />
      </mesh>
      <fog attach="fog" args={['#000000', NEBLINA.inicio, NEBLINA.fim]} />
      {/* a luz ambiente do dia vem do céu do Blender (mapa de ambiente); à noite entra um resto de céu */}
      <hemisphereLight color={luz.luzCeu} groundColor={luz.luzChao} intensity={luz.intensidadeAmbiente * 0.55 * luz.noite} />
      <directionalLight
        ref={sol}
        color={luz.corSol}
        intensity={luz.intensidadeSol}
        castShadow={qualidade === 'alta'}
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-270}
        shadow-camera-right={270}
        shadow-camera-top={270}
        shadow-camera-bottom={-270}
        shadow-camera-near={50}
        shadow-camera-far={950}
        shadow-bias={-0.0003}
        shadow-normalBias={0.25}
      />
    </>
  );
}

/** chão simples enquanto o entorno não chega (ou se ele falhar) */
function ChaoNeutro({ y = -0.08, cor = '#75766f' }: { y?: number; cor?: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y} receiveShadow>
      <circleGeometry args={[1700, 64]} />
      <meshStandardMaterial color={cor} roughness={1} />
    </mesh>
  );
}

class LimiteDoEntorno extends Component<{ children: ReactNode; aoFalhar?: () => void }, { erro: boolean }> {
  state = { erro: false };

  static getDerivedStateFromError() {
    return { erro: true };
  }

  componentDidCatch(erro: Error) {
    console.error('O entorno não carregou (rode "npm run modelos" e reinicie):', erro.message);
    this.props.aoFalhar?.();
  }

  render() {
    return this.state.erro ? <ChaoNeutro /> : this.props.children;
  }
}

// ------------------------------------------------------------------ seleção
function Realce({ ids, opacidade, contorno }: { ids: string[]; opacidade: number; contorno: number }) {
  const geometrias = useMemo(
    () => ({
      faces: ids.map((id) => {
        const v = volumeDe(id);
        return prisma(v.poligono, v.z0, v.z1);
      }),
      linhas: contornos(ids),
    }),
    [ids],
  );
  useEffect(
    () => () => {
      geometrias.faces.forEach((g) => g.dispose());
      geometrias.linhas.dispose();
    },
    [geometrias],
  );

  return (
    <group>
      {geometrias.faces.map((g) => (
        <mesh key={g.uuid} geometry={g} renderOrder={10}>
          <meshBasicMaterial
            color={DESTAQUE}
            transparent
            opacity={opacidade}
            depthTest={false}
            depthWrite={false}
            side={DoubleSide}
            toneMapped={false}
          />
        </mesh>
      ))}
      <lineSegments geometry={geometrias.linhas} renderOrder={11}>
        <lineBasicMaterial color={DESTAQUE} transparent opacity={contorno} depthTest={false} toneMapped={false} />
      </lineSegments>
    </group>
  );
}

function Selecao({
  pavimento,
  selecionado,
  dica,
  aoEscolher,
}: {
  pavimento: number | null;
  selecionado: string | null;
  dica: RefObject<HTMLDivElement | null>;
  aoEscolher: (id: string) => void;
}) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const alvos = useMemo(criarAlvos, []);
  const [sobre, setSobre] = useState<string | null>(null);
  const escolherRef = useRef(aoEscolher);
  escolherRef.current = aoEscolher;

  useEffect(() => () => alvos.forEach((a) => a.geometry.dispose()), [alvos]);

  useEffect(() => {
    const tela = gl.domElement;
    const raio = new Raycaster();
    const ponteiro = new Vector2();
    let inicio: { x: number; y: number; id: number } | null = null;
    let dedos = 0;

    const unidadeEm = (e: PointerEvent) => {
      const r = tela.getBoundingClientRect();
      ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raio.setFromCamera(ponteiro, camera);
      const alvo = escolher(raio, alvos);
      if (!alvo) return null;
      // um prédio vizinho na frente esconde a unidade
      raio.far = alvo.distancia;
      const escondida = raio.intersectObjects([...OCLUSORES_DA_CIDADE], false).length > 0;
      raio.far = Infinity;
      return escondida ? null : alvo.id;
    };
    const mostrar = (id: string | null, e?: PointerEvent) => {
      setSobre(id);
      tela.style.cursor = id ? 'pointer' : 'grab';
      const caixa = dica.current;
      if (!caixa) return;
      caixa.style.display = id && e ? 'block' : 'none';
      if (id && e) {
        const a = POR_ID.get(id)!;
        caixa.textContent = `${a.codigo} · ${a.pavimento}º pavimento · bloco ${a.bloco}`;
        caixa.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
      }
    };

    const mover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.buttons) return mostrar(null);
      mostrar(unidadeEm(e), e);
    };
    const apertar = (e: PointerEvent) => {
      dedos += 1;
      inicio = dedos === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    };
    const soltar = (e: PointerEvent) => {
      dedos = Math.max(0, dedos - 1);
      if (!inicio || inicio.id !== e.pointerId) return;
      // arrastar gira a câmera; só um toque parado seleciona
      const parado = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 7;
      inicio = null;
      if (!parado) return;
      const id = unidadeEm(e);
      if (id) escolherRef.current(id);
    };
    const cancelar = () => {
      dedos = 0;
      inicio = null;
    };
    const sair = () => mostrar(null);

    tela.addEventListener('pointermove', mover);
    tela.addEventListener('pointerdown', apertar);
    tela.addEventListener('pointerleave', sair);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    return () => {
      tela.removeEventListener('pointermove', mover);
      tela.removeEventListener('pointerdown', apertar);
      tela.removeEventListener('pointerleave', sair);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', cancelar);
    };
  }, [gl, camera, alvos, dica]);

  const doPavimento = useMemo(() => (pavimento ? unidadesDoPavimento(pavimento).map((a) => a.id) : []), [pavimento]);
  const escolhido = useMemo(() => (selecionado ? [selecionado] : []), [selecionado]);
  const apontado = useMemo(() => (sobre && sobre !== selecionado ? [sobre] : []), [sobre, selecionado]);

  return (
    <>
      {doPavimento.length > 0 && <Realce ids={doPavimento} opacidade={0.07} contorno={0.55} />}
      {apontado.length > 0 && <Realce ids={apontado} opacidade={0.28} contorno={0.9} />}
      {escolhido.length > 0 && <Realce ids={escolhido} opacidade={0.5} contorno={1} />}
    </>
  );
}

// ------------------------------------------------------------------ câmera
interface Voo {
  inicio: number | null;
  alvo0: Vector3;
  alvo1: Vector3;
  orbita0: Spherical;
  orbita1: Spherical;
}

const suave = (t: number) => t * t * (3 - 2 * t);

function Camera({
  comando,
  cinematica,
  modo,
  aoTerminar,
  aoFimMergulho,
}: {
  comando: ComandoCamera | null;
  cinematica: DadosCamera | null;
  modo: ModoCinematica;
  aoTerminar: () => void;
  aoFimMergulho?: () => void;
}) {
  const voo = useRef<Voo | null>(null);
  const fimMergulho = useRef(aoFimMergulho);
  fimMergulho.current = aoFimMergulho;
  const controles = useRef<ComponentRef<typeof OrbitControls>>(null);
  const destino = useRef<Enquadramento | null>(null);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const aspecto = useRef(size.width / size.height);
  aspecto.current = size.width / size.height;
  const inicio = useRef<number | null>(null);
  const emCena = useRef(false);
  const olho = useMemo(() => new Vector3(), []);
  const mira = useMemo(() => new Vector3(), []);
  const terminar = useRef(aoTerminar);
  terminar.current = aoTerminar;

  /** põe a câmera num instante da cinemática; devolve true no último quadro */
  const pousar = (t: number) => {
    if (!cinematica) return true;
    const fim = poseDaCinematica(cinematica, t, olho, mira);
    camera.position.copy(olho);
    camera.lookAt(mira);
    const cam = camera as PerspectiveCamera;
    if (cam.isPerspectiveCamera) {
      // a abertura horizontal é a do viewport do Blender; a vertical depende da tela
      const meia = Math.tan(MathUtils.degToRad(cinematica.hfov / 2));
      cam.fov = MathUtils.clamp(MathUtils.radToDeg(2 * Math.atan(meia / Math.max(aspecto.current, 0.3))), 25, 75);
      cam.updateProjectionMatrix();
    }
    const c = controles.current;
    if (c) c.target.copy(mira);
    return fim;
  };

  useEffect(() => {
    const c = controles.current;
    if (!c) return;
    if (modo !== 'fim' && cinematica) {
      c.enabled = false;
      pousar(0);
      emCena.current = true;
    } else {
      c.target.copy(alvoInicial());
      c.update();
      // sem quadros gravados não há apresentação
      if (modo !== 'fim') terminar.current();
    }
    invalidate();
    // só na montagem: a cinemática assume a câmera daqui em diante
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidate]);

  // fim da cinemática (ou "Pular"): vai direto para o último quadro e devolve o controle
  useEffect(() => {
    if (modo !== 'fim' || !emCena.current) return;
    emCena.current = false;
    inicio.current = null;
    pousar(1e6);
    const c = controles.current;
    if (c) {
      c.enabled = true;
      c.update();
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, invalidate]);

  useFrame((state) => {
    if (!emCena.current || !cinematica) return;
    if (modo === 'espera') {
      pousar(0);
      return;
    }
    if (inicio.current === null) inicio.current = state.clock.elapsedTime;
    const acabou = pousar(state.clock.elapsedTime - inicio.current);
    invalidate();
    if (acabou) terminar.current();
  });

  useEffect(() => {
    const c = controles.current;
    if (!comando || !c) return;
    const fim = enquadrar(comando, camera.position, c.target, aspecto.current);
    if (comando.tipo === 'mergulho') {
      // voo próprio, com aceleração: a órbita normal não deixa chegar a menos de 70 m
      destino.current = null;
      c.enabled = false;
      c.minDistance = 0; // a órbita normal pararia a 70 m
      voo.current = {
        inicio: null,
        alvo0: c.target.clone(),
        alvo1: fim.alvo,
        orbita0: new Spherical().setFromVector3(camera.position.clone().sub(c.target)),
        orbita1: fim.orbita,
      };
    } else {
      voo.current = null;
      destino.current = fim;
    }
    invalidate();
  }, [comando, camera, invalidate]);

  // o mergulho: começa devagar e acelera em direção à janela; a distância cai em escala
  // logarítmica, então a aproximação parece contínua até o fim
  useFrame((state) => {
    const v = voo.current;
    const c = controles.current;
    if (!v || !c) return;
    if (v.inicio === null) v.inicio = state.clock.elapsedTime;
    const t = Math.min((state.clock.elapsedTime - v.inicio) / MERGULHO.duracao, 1);
    const giro = suave(Math.min(t * 1.6, 1)); // alinha com a fachada na primeira parte
    const zoom = t * t * t; // e só depois cai de vez sobre a janela
    c.target.lerpVectors(v.alvo0, v.alvo1, giro);
    const dTheta = Math.atan2(Math.sin(v.orbita1.theta - v.orbita0.theta), Math.cos(v.orbita1.theta - v.orbita0.theta));
    const orbita = new Spherical(
      v.orbita0.radius * Math.pow(v.orbita1.radius / v.orbita0.radius, zoom),
      v.orbita0.phi + (v.orbita1.phi - v.orbita0.phi) * giro,
      v.orbita0.theta + dTheta * giro,
    );
    camera.position.setFromSpherical(orbita).add(c.target);
    camera.lookAt(c.target);
    if (t >= 1) {
      voo.current = null;
      fimMergulho.current?.();
    } else {
      invalidate();
    }
  });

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
    c.target.lerp(fim.alvo, k);
    camera.position.setFromSpherical(agora).add(c.target);
    c.update();
    if (c.target.distanceTo(fim.alvo) < 0.15 && Math.abs(giro) < 0.003 && Math.abs(agora.radius - fim.orbita.radius) < 0.3) {
      destino.current = null;
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controles}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      screenSpacePanning
      minDistance={LIMITES.distanciaMin}
      maxDistance={LIMITES.distanciaMax}
      minPolarAngle={LIMITES.polarMin}
      maxPolarAngle={LIMITES.polarMax}
      onStart={() => {
        destino.current = null;
        // mexer na câmera durante a cinemática encerra a apresentação
        if (emCena.current) terminar.current();
      }}
      onChange={() => {
        // o centro da órbita não sai das imediações do prédio
        const c = controles.current;
        if (!c || voo.current) return;
        const antes = c.target.clone();
        c.target.clamp(LIMITES.alvoMin, LIMITES.alvoMax);
        camera.position.add(c.target.clone().sub(antes));
        // nem para dentro dos prédios vizinhos
        if (camera.position.y < LIMITES.alturaMin) camera.position.y = LIMITES.alturaMin;
      }}
    />
  );
}

// ------------------------------------------------------------------ cena
export interface PropsExterior {
  data: DataCivil;
  minutos: number;
  qualidade: Qualidade;
  pavimento: number | null;
  selecionado: string | null;
  comando: ComandoCamera | null;
  dica: RefObject<HTMLDivElement | null>;
  aoEscolher: (id: string) => void;
  cinematica: ModoCinematica;
  /** o entorno terminou de carregar (ou falhou): a cinemática pode começar */
  aoEntornoPronto: () => void;
  aoFimCinematica: () => void;
  /** o voo de aproximação até a unidade terminou: hora de abrir o apartamento */
  aoFimMergulho?: () => void;
}

function ExteriorScene(p: PropsExterior & { aoPronto?: () => void }) {
  const luz = useMemo(() => iluminacao(p.data, p.minutos), [p.data, p.minutos]);
  const texto = useLoader(FileLoader, ENTORNO.animacao) as string;
  const animacao = useMemo(() => JSON.parse(texto) as DadosAnimacao, [texto]);
  return (
    <>
      <Ambiente luz={luz} qualidade={p.qualidade} />
      <Predio qualidade={p.qualidade} aoPronto={p.aoPronto} />
      {/* versão leve (celular): ruas, calçadas e a praça da frente com as árvores, sobre um chão simples */}
      {p.qualidade === 'leve' ? (
        <>
          <ChaoNeutro y={-0.6} cor="#6c7064" />
          <Suspense fallback={null}>
            <EntornoLeve />
          </Suspense>
        </>
      ) : (
        <LimiteDoEntorno aoFalhar={p.aoEntornoPronto}>
          <Suspense fallback={<ChaoNeutro />}>
            <EntornoScene qualidade={p.qualidade} animacao={animacao} aoPronto={p.aoEntornoPronto} />
          </Suspense>
        </LimiteDoEntorno>
      )}
      <Selecao pavimento={p.pavimento} selecionado={p.selecionado} dica={p.dica} aoEscolher={p.aoEscolher} />
      <Camera
        comando={p.comando}
        cinematica={animacao.camera}
        modo={p.cinematica}
        aoTerminar={p.aoFimCinematica}
        aoFimMergulho={p.aoFimMergulho}
      />
      {p.qualidade === 'alta' && (
        <Suspense fallback={null}>
          <DesfoqueDistante />
        </Suspense>
      )}
    </>
  );
}

export default memo(ExteriorScene);
