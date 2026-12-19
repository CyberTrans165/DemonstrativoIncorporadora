// A área 3D: Canvas, tela de carregamento e aviso de erro.
import { useProgress } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { AgXToneMapping } from 'three';
import type { PropsApartamento } from '../scenes/ApartmentScene';
import ExteriorScene, { type PropsExterior } from '../scenes/ExteriorScene';
import { posicaoInicial } from '../systems/CameraController';

// o apartamento só é baixado quando alguém abre um
const ApartmentScene = lazy(() => import('../scenes/ApartmentScene'));

class Falha extends Component<{ children: ReactNode; apartamento: boolean }, { erro: string | null }> {
  state = { erro: null as string | null };

  static getDerivedStateFromError(erro: Error) {
    return { erro: erro.message };
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="painel max-w-md p-5 text-sm">
          <p className="font-semibold">Não foi possível abrir a cena 3D.</p>
          <p className="mt-2 text-apoio">
            {this.props.apartamento
              ? 'Confira se este apartamento já foi assado (scripts/assar_apartamentos.py) e comprimido (npm run modelos).'
              : 'Confira se os modelos existem em public/models/exterior (npm run modelos) e se o navegador tem WebGL ativo.'}
          </p>
          <p className="mt-2 break-words text-xs text-[#8b857c]">{this.state.erro}</p>
        </div>
      </div>
    );
  }
}

function Carregando({ predioPronto, texto }: { predioPronto: boolean; texto: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  // com o prédio já na tela, o entorno chega ao fundo sem cobrir a vista
  if (predioPronto && texto === 'Carregando o edifício…') {
    return (
      <div className="painel pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 px-3 py-1.5 text-xs">
        Carregando o entorno… {Math.round(progress)}%
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="painel w-56 px-5 py-4 text-center text-xs tracking-wide">
        <p>{texto}</p>
        <div className="mt-3 h-1 overflow-hidden rounded bg-white/15">
          <div className="h-full bg-[#f3eee6] transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}

export type OpcoesApartamento = Pick<PropsApartamento, 'posicao' | 'vista' | 'paredes' | 'reenquadrar'>;

export default function Viewer3D({
  apartamento,
  aoCenaPronta,
  pausado = false,
  ...props
}: PropsExterior & {
  apartamento: OpcoesApartamento | null;
  aoCenaPronta?: (apartamento: boolean) => void;
  /** para de desenhar (ficha ou tour por cima, no celular) */
  pausado?: boolean;
}) {
  const [inicio] = useState(() => posicaoInicial(window.innerWidth / window.innerHeight));
  const alta = props.qualidade === 'alta';
  // trocar a qualidade ou o modo recria o renderizador: a memória de vídeo da cena anterior é liberada
  const chave = `${props.qualidade}:${apartamento ? apartamento.posicao : 'exterior'}`;
  const [prontoEm, setProntoEm] = useState<string | null>(null);
  const ehApartamento = !!apartamento;
  const aoPronto = useCallback(() => {
    setProntoEm(chave);
    aoCenaPronta?.(ehApartamento);
  }, [chave, aoCenaPronta, ehApartamento]);

  return (
    <div className="absolute inset-0">
      <Falha key={chave} apartamento={!!apartamento}>
        <Canvas
          key={chave}
          frameloop={pausado ? 'never' : 'demand'}
          shadows={alta ? 'percentage' : false}
          dpr={alta ? [1, 2] : 1}
          gl={{ antialias: alta, powerPreference: 'high-performance' }}
          camera={{ fov: 35, near: 2, far: 4000, position: inicio }}
          onCreated={({ gl }) => {
            if (apartamento) {
              gl.toneMappingExposure = 1.12;
            } else {
              // o exterior usa o céu e o sol do Copan_Web.blend: mesma curva de cor (AgX) e exposição 0 do Blender
              gl.toneMapping = AgXToneMapping;
              gl.toneMappingExposure = 1.0;
            }
          }}
        >
          <Suspense fallback={null}>
            {apartamento ? (
              <ApartmentScene
                {...apartamento}
                data={props.data}
                minutos={props.minutos}
                qualidade={props.qualidade}
                aoPronto={aoPronto}
              />
            ) : (
              <ExteriorScene {...props} aoPronto={aoPronto} />
            )}
          </Suspense>
        </Canvas>
        <Carregando
          predioPronto={prontoEm === chave}
          texto={apartamento ? 'Carregando o apartamento…' : 'Carregando o edifício…'}
        />
      </Falha>
    </div>
  );
}
