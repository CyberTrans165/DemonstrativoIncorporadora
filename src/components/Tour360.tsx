// Tour 360° de um apartamento: panoramas renderizados no Cycles (scripts/render_tour.py),
// um por cômodo, ligados por marcas no piso. Arrastar olha em volta; a roda (ou pinça) aproxima.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type Texture,
} from 'three';
import { Fechar } from './Icones';

export interface LigacaoTour {
  id: string;
  u: number;
  v: number;
}
export interface PontoTour {
  id: string;
  nome: string;
  img: string;
  u0: number;
  links: LigacaoTour[];
}
export type Tours = Record<string, { pontos: PontoTour[] }>;

// o manifesto é gerado por scripts/publicar_tour.py, que roda a cada apartamento pronto;
// relido a cada 30 s, os tours novos aparecem sem recarregar a página
export function useTours() {
  const [tours, setTours] = useState<Tours | null>(null);
  useEffect(() => {
    let vivo = true;
    let ultimo = '';
    const ler = () =>
      fetch(`/tour/tour.json?t=${Date.now()}`)
        .then((r) => (r.ok ? r.text() : '{}'))
        .catch(() => '{}')
        .then((texto) => {
          if (!vivo || texto === ultimo) return;
          ultimo = texto;
          try {
            setTours(JSON.parse(texto) as Tours);
          } catch {
            setTours({});
          }
        });
    ler();
    const t = setInterval(ler, 30000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
  return tours;
}

/** direção, na cena, de um ponto (u, v) do panorama equiretangular */
function direcao(u: number, v: number, alvo: Vector3) {
  const phi = 2 * Math.PI * u;
  const theta = Math.PI * v;
  return alvo.set(Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
}

export default function Tour360({
  pontos,
  titulo,
  aoFechar,
}: {
  pontos: PontoTour[];
  titulo: string;
  aoFechar: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const marcas = useRef(new Map<string, HTMLButtonElement>());
  const [atual, setAtual] = useState(pontos[0]?.id ?? '');
  const [carregando, setCarregando] = useState(true);
  const motor = useRef<{
    renderer: WebGLRenderer;
    camera: PerspectiveCamera;
    material: MeshBasicMaterial;
    desenhar: () => void;
    olhar: { u: number; v: number };
  } | null>(null);
  const ponto = pontos.find((p) => p.id === atual) ?? pontos[0];

  // ---------------------------------------------------------------- cena
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const renderer = new WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    el.prepend(renderer.domElement);
    renderer.domElement.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';

    const scene = new Scene();
    const camera = new PerspectiveCamera(75, 1, 0.1, 1000);
    const geo = new SphereGeometry(500, 96, 48);
    geo.scale(-1, 1, 1); // vista de dentro da esfera, sem espelhar
    const material = new MeshBasicMaterial();
    scene.add(new Mesh(geo, material));

    const olhar = { u: 0.5, v: 0.5 };
    const alvo = new Vector3();
    const tmp = new Vector3();
    let pedidoQuadro = 0;

    const desenhar = () => {
      if (pedidoQuadro) return;
      pedidoQuadro = requestAnimationFrame(() => {
        pedidoQuadro = 0;
        camera.lookAt(direcao(olhar.u, olhar.v, alvo));
        renderer.render(scene, camera);
        // marcas de passagem: HTML posicionado sobre a direção de cada cômodo vizinho
        const w = el.clientWidth;
        const h = el.clientHeight;
        for (const [, b] of marcas.current) {
          const u = Number(b.dataset.u);
          const v = Number(b.dataset.v);
          direcao(u, v, tmp).multiplyScalar(400).project(camera);
          const visivel = tmp.z < 1 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2;
          b.style.opacity = visivel ? '1' : '0';
          b.style.pointerEvents = visivel ? 'auto' : 'none';
          b.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px) translate(-50%, -50%)`;
        }
      });
    };

    const ajustar = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      desenhar();
    };
    const obs = new ResizeObserver(ajustar);
    obs.observe(el);

    // arrastar para olhar em volta
    let arrastando: { x: number; y: number } | null = null;
    const tela = renderer.domElement;
    const baixo = (e: PointerEvent) => {
      arrastando = { x: e.clientX, y: e.clientY };
      tela.setPointerCapture(e.pointerId);
    };
    const mover = (e: PointerEvent) => {
      if (!arrastando) return;
      const grausPorPx = camera.fov / el.clientHeight;
      olhar.u = (olhar.u - ((e.clientX - arrastando.x) * grausPorPx) / 360 + 1) % 1;
      olhar.v = Math.min(0.92, Math.max(0.08, olhar.v - ((e.clientY - arrastando.y) * grausPorPx) / 180));
      arrastando = { x: e.clientX, y: e.clientY };
      desenhar();
    };
    const cima = () => {
      arrastando = null;
    };
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      camera.fov = Math.min(90, Math.max(35, camera.fov + e.deltaY * 0.04));
      camera.updateProjectionMatrix();
      desenhar();
    };
    tela.addEventListener('pointerdown', baixo);
    tela.addEventListener('pointermove', mover);
    tela.addEventListener('pointerup', cima);
    tela.addEventListener('pointercancel', cima);
    tela.addEventListener('wheel', roda, { passive: false });

    motor.current = { renderer, camera, material, desenhar, olhar };
    ajustar();

    return () => {
      cancelAnimationFrame(pedidoQuadro);
      obs.disconnect();
      tela.removeEventListener('pointerdown', baixo);
      tela.removeEventListener('pointermove', mover);
      tela.removeEventListener('pointerup', cima);
      tela.removeEventListener('pointercancel', cima);
      tela.removeEventListener('wheel', roda);
      material.map?.dispose();
      material.dispose();
      geo.dispose();
      renderer.dispose();
      tela.remove();
      motor.current = null;
    };
  }, []);

  // ---------------------------------------------------------------- troca de cômodo
  const ir = useCallback(
    (id: string, olharPara?: number) => {
      const m = motor.current;
      if (m && olharPara !== undefined) m.olhar.u = olharPara;
      setAtual(id);
    },
    [],
  );

  useEffect(() => {
    const m = motor.current;
    if (!m || !ponto) return;
    let vivo = true;
    setCarregando(true);
    new TextureLoader().load(ponto.img, (tex: Texture) => {
      if (!vivo) return tex.dispose();
      tex.colorSpace = SRGBColorSpace;
      tex.minFilter = LinearFilter;
      tex.generateMipmaps = false;
      tex.anisotropy = m.renderer.capabilities.getMaxAnisotropy();
      const antiga = m.material.map;
      m.material.map = tex;
      m.material.needsUpdate = true;
      antiga?.dispose();
      setCarregando(false);
      m.desenhar();
    });
    return () => {
      vivo = false;
    };
  }, [ponto]);

  // primeiro cômodo: começa olhando para o lado mais aberto
  useEffect(() => {
    const m = motor.current;
    if (m && pontos[0]) {
      m.olhar.u = pontos[0].u0;
      m.desenhar();
    }
  }, [pontos]);

  // marcas novas precisam ser posicionadas
  useEffect(() => {
    motor.current?.desenhar();
  }, [atual, carregando]);

  // teclado: setas olham, Esc fecha
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const m = motor.current;
      if (e.key === 'Escape') return aoFechar();
      if (!m) return;
      const passo = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
      if (!passo) return;
      e.preventDefault();
      m.olhar.u = (m.olhar.u + passo[0] + 1) % 1;
      m.olhar.v = Math.min(0.92, Math.max(0.08, m.olhar.v + passo[1]));
      m.desenhar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  const nomeDe = (id: string) => pontos.find((p) => p.id === id)?.nome ?? id;

  return (
    <div
      ref={caixa}
      role="dialog"
      aria-modal="true"
      aria-label={`Tour 360° ${titulo}`}
      className="anim-aparecer fixed inset-0 z-50 overflow-hidden bg-[#0b0906] font-titulo text-[#fbf8f2] select-none"
    >
      {/* marcas de passagem para os outros cômodos */}
      {ponto?.links.map((l) => (
        <button
          key={`${ponto.id}-${l.id}`}
          ref={(b) => {
            if (b) marcas.current.set(l.id, b);
            else marcas.current.delete(l.id);
          }}
          data-u={l.u}
          data-v={l.v}
          type="button"
          onClick={() => ir(l.id, l.u)}
          className="vidro aperta absolute left-0 top-0 flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[11px] font-medium uppercase tracking-[0.16em] opacity-0 transition-opacity"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fbf8f2] text-[#14130f]">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
            </svg>
          </span>
          {nomeDe(l.id)}
        </button>
      ))}

      {/* topo */}
      <div className="movel-compacto pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 sm:p-8">
        <div className="vidro pointer-events-auto rounded-[18px] px-5 py-3">
          <div className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#e2ddd4]">Tour 360° · {titulo}</div>
          <div className="mt-1 text-[22px] font-light leading-none tracking-[0.06em]">{ponto?.nome}</div>
        </div>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar o tour"
          className="vidro aperta pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full"
        >
          <Fechar t={15} />
        </button>
      </div>

      {carregando && (
        <div className="vidro pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-5 py-2.5 text-[11px] uppercase tracking-[0.2em]">
          Carregando {ponto?.nome}…
        </div>
      )}

      {/* cômodos */}
      <div className="movel-compacto absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 sm:p-8">
        <p className="m-0 text-[10px] uppercase tracking-[0.28em] text-[#e2ddd4] [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
          Arraste para olhar em volta · role para aproximar
        </p>
        <nav className="vidro flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5" aria-label="Cômodos">
          {pontos.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === atual}
              onClick={() => ir(p.id, p.u0)}
              className={`aperta shrink-0 rounded-full px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] ${
                p.id === atual ? 'bg-[#fbf8f2] text-[#14130f]' : ''
              }`}
            >
              {p.nome}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
