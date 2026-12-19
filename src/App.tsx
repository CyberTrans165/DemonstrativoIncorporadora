import { useCallback, useEffect, useRef, useState } from 'react';
import Abertura from './components/Abertura';
import ApartmentPanel from './components/ApartmentPanel';
import ApartmentSelector from './components/ApartmentSelector';
import ApartmentToolbar from './components/ApartmentToolbar';
import AvisoDemo from './components/AvisoDemo';
import AvisoQualidade from './components/AvisoQualidade';
import FloorSelector from './components/FloorSelector';
import Navigation from './components/Navigation';
import TimeController from './components/TimeController';
import Tour360, { useTours } from './components/Tour360';
import ToursProntos, { nomePosicao } from './components/ToursProntos';
import Viewer3D from './components/Viewer3D';
import { useHorario } from './hooks/useHorario';
import { useVidroLiquido } from './hooks/useVidroLiquido';
import { useQualidade } from './hooks/useQualidade';
import type { Paredes, Vista } from './scenes/ApartmentScene';
import type { ModoCinematica } from './scenes/ExteriorScene';
import { POR_ID } from './systems/ApartmentSelection';
import { comBase } from './systems/base';
import { esquecerModelo, MODELO_EXTERIOR } from './systems/ModelLoader';
import { hojeEmSaoPaulo } from './systems/sun';
import type { ComandoCamera, Qualidade } from './types';

const HORA_INICIAL = 15 * 60 + 30;

export default function App() {
  const [data] = useState(() => hojeEmSaoPaulo());
  const horario = useHorario(HORA_INICIAL);
  const [qualidade, setQualidade] = useQualidade();
  const tours = useTours();
  // posição (planta) cujo tour 360° está aberto
  const [tourAberto, setTourAberto] = useState<string | null>(null);
  useVidroLiquido();
  // abertura: lettering e animação; 3d: o prédio no navegador
  const [tela, setTela] = useState<'abertura' | '3d'>('abertura');
  const [aviso, setAviso] = useState(false);
  // aviso de demonstração: aparece ao abrir o 3D do prédio, uma vez por sessão
  const [demoCiente, setDemoCiente] = useState(() => {
    try {
      return sessionStorage.getItem('demo-ciente') === '1';
    } catch {
      return false;
    }
  });
  const confirmarDemo = () => {
    setDemoCiente(true);
    try {
      sessionStorage.setItem('demo-ciente', '1');
    } catch {
      /* sem armazenamento: o aviso volta na próxima visita */
    }
  };
  const [pavimento, setPavimento] = useState<number | null>(null);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [comando, setComando] = useState<ComandoCamera | null>(null);
  const [ajuda, setAjuda] = useState(false);
  // modo apartamento: a unidade selecionada aberta em 3D
  const [aberto, setAberto] = useState(false);
  const [vista, setVista] = useState<Vista>('orbita');
  const [paredes, setParedes] = useState<Paredes>('inteiras');
  const [fichaAberta, setFichaAberta] = useState(true);
  const [reenquadrar, setReenquadrar] = useState(0);
  const dica = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  // cinemática de entrada (feita no Blender): começa quando o entorno termina de carregar
  // a apresentação de entrada (cinemática do Blender) foi retirada: a visão 3D abre direto no prédio
  const [cinematica, setCinematica] = useState<ModoCinematica>('fim');
  const entornoPronto = useCallback(() => {}, []);
  const fimCinematica = useCallback(() => setCinematica('fim'), []);
  const apresentando = cinematica !== 'fim';

  const mover = useCallback((c: Omit<ComandoCamera, 'serial'>) => {
    serial.current += 1;
    setComando({ ...c, serial: serial.current });
  }, []);

  // só o modelo em uso fica na memória
  useEffect(() => {
    esquecerModelo(MODELO_EXTERIOR[qualidade === 'alta' ? 'leve' : 'alta']);
  }, [qualidade]);

  const entrarNo3D = (q: Qualidade) => {
    setQualidade(q);
    setAviso(false);
    setCinematica('fim');
    setComando(null);
    setTela('3d');
  };

  const voltarAoInicio = useCallback(() => {
    setAberto(false);
    setSelecionado(null);
    setPavimento(null);
    setTela('abertura');
  }, []);

  // passagem do prédio para o apartamento: voo até a janela, escurece, abre o apartamento e clareia
  const [passagem, setPassagem] = useState<'nada' | 'voando' | 'abrindo'>('nada');

  const abrirApartamento = useCallback(() => {
    setVista('orbita');
    setParedes('inteiras');
    setFichaAberta(window.innerWidth >= 1024);
    setAberto(true);
  }, []);

  /** voo até a unidade e abre o apartamento em 3D */
  const mergulharEm = (id: string) => {
    if (passagem !== 'nada') return;
    setSelecionado(id);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return abrirApartamento();
    setPassagem('voando');
    mover({ tipo: 'mergulho', id });
  };

  const abrir3D = () => {
    if (selecionado) mergulharEm(selecionado);
  };

  const fimMergulho = useCallback(() => {
    setPassagem('abrindo');
    abrirApartamento();
  }, [abrirApartamento]);

  const cenaPronta = useCallback((ehApartamento: boolean) => {
    if (ehApartamento) setPassagem('nada');
  }, []);

  // se o apartamento não carregar, a tela não fica escura para sempre
  useEffect(() => {
    if (passagem !== 'abrindo') return;
    const t = setTimeout(() => setPassagem('nada'), 12000);
    return () => clearTimeout(t);
  }, [passagem]);

  const voltarAoEdificio = useCallback(() => {
    setAberto(false);
    setFichaAberta(true);
    if (selecionado) mover({ tipo: 'unidade', id: selecionado });
  }, [selecionado, mover]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || tourAberto || (tela === '3d' && !demoCiente)) return;
      if (aviso) setAviso(false);
      else if (tela !== '3d') return;
      else if (cinematica !== 'fim') setCinematica('fim');
      else if (aberto) voltarAoEdificio();
      else setSelecionado(null);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberto, voltarAoEdificio, cinematica, aviso, tela, tourAberto, demoCiente]);

  /** clique direto na fachada: seleciona sem mexer na câmera */
  const escolherNaFachada = useCallback((id: string) => setSelecionado(id), []);

  /** escolha pela lista: a câmera vai até a unidade */
  const escolherNaLista = (id: string) => {
    setSelecionado(id);
    mover({ tipo: 'unidade', id });
  };

  const mudarPavimento = (p: number | null) => {
    setPavimento(p);
    mover(p === null ? { tipo: 'centralizar' } : { tipo: 'pavimento', pavimento: p });
  };

  const apartamento = selecionado ? POR_ID.get(selecionado) : undefined;
  const emApartamento = aberto && apartamento !== undefined;
  const resumo = apartamento
    ? [
        `Bloco ${apartamento.bloco}`,
        `${apartamento.pavimento}º`,
        apartamento.area_m2 !== null ? `${apartamento.area_m2.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} m²` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  if (tela === 'abertura') {
    return (
      <>
        <Abertura aoEntrar={() => setAviso(true)} />
        {aviso && <AvisoQualidade aoEscolher={entrarNo3D} aoFechar={() => setAviso(false)} />}
      </>
    );
  }

  const tour = tourAberto ? tours?.[tourAberto] : undefined;

  return (
    <>
    <main className="cena-3d relative h-full w-full select-none">
      <Viewer3D
        data={data}
        minutos={horario.minutos}
        qualidade={qualidade}
        pavimento={pavimento}
        selecionado={selecionado}
        comando={comando}
        dica={dica}
        aoEscolher={escolherNaFachada}
        apartamento={emApartamento ? { posicao: apartamento.posicao, vista, paredes, reenquadrar } : null}
        cinematica={cinematica}
        aoEntornoPronto={entornoPronto}
        aoFimCinematica={fimCinematica}
        aoFimMergulho={fimMergulho}
        aoCenaPronta={cenaPronta}
      />

      {/* escurece no fim do voo e clareia quando o apartamento está pronto */}
      <div
        aria-hidden={passagem === 'nada'}
        className={`pointer-events-none absolute inset-0 z-[25] flex items-center justify-center bg-[#0b0906] transition-opacity ease-in-out ${
          passagem === 'voando'
            ? 'opacity-100 delay-[1300ms] duration-[800ms]'
            : passagem === 'abrindo'
              ? 'opacity-100 duration-0'
              : 'opacity-0 duration-[900ms]'
        }`}
      >
        {passagem === 'abrindo' && (
          <p className="anim-aparecer m-0 font-titulo text-[11px] font-medium uppercase tracking-[0.3em] text-[#e9e3d9]">
            Entrando no apartamento {apartamento?.codigo}
          </p>
        )}
      </div>

      <Navigation
        qualidade={qualidade}
        ajuda={ajuda}
        apartamento={
          emApartamento
            ? {
                codigo: apartamento.codigo,
                resumo,
                fichaAberta,
                aoAlternarFicha: () => setFichaAberta((v) => !v),
              }
            : null
        }
        aoVoltar={emApartamento ? voltarAoEdificio : voltarAoInicio}
        aoCentralizar={() => {
          if (!emApartamento) return mover({ tipo: 'centralizar' });
          setVista('orbita');
          setReenquadrar((n) => n + 1);
        }}
        aoTrocarQualidade={(q) => {
          setQualidade(q);
          setComando(null);
        }}
        aoAlternarAjuda={() => setAjuda((v) => !v)}
      />

      {emApartamento ? (
        <ApartmentToolbar
          codigo={apartamento.codigo}
          vista={vista}
          paredes={paredes}
          aoMudarVista={setVista}
          aoMudarParedes={setParedes}
        />
      ) : apresentando ? null : (
        <div className="vidro anim-subir absolute left-3 top-[86px] z-20 w-[min(22rem,calc(100vw-1.5rem))] rounded-[20px] p-4 text-xs sm:left-7 sm:top-[100px]">
          <FloorSelector pavimento={pavimento} aoMudar={mudarPavimento} />
          {pavimento !== null && (
            <ApartmentSelector pavimento={pavimento} selecionado={selecionado} aoEscolher={escolherNaLista} />
          )}
        </div>
      )}

      {emApartamento && vista === 'planta' && apartamento.planta && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[rgba(20,13,8,0.82)] p-4 pb-40 pt-56 sm:p-8 sm:pb-36 sm:pl-[25rem] sm:pr-[23rem]">
          <img
            src={comBase(apartamento.planta)}
            alt={`Planta do apartamento ${apartamento.codigo}`}
            className="max-h-full max-w-full rounded-xl bg-white object-contain p-2 shadow-2xl"
          />
        </div>
      )}

      {/* dentro do apartamento a luz é assada às 10h: o horário só vale para o edifício */}
      {!emApartamento && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3 transition-opacity duration-700 sm:p-7 ${
            apartamento ? 'sm:pr-[24rem]' : ''
          } ${apresentando ? 'invisible opacity-0' : 'opacity-100'}`}
        >
          <div className="pointer-events-auto flex w-full max-w-2xl justify-center">
            <TimeController
              data={data}
              minutos={horario.minutos}
              aoArrastar={horario.definir}
              aoEscolherPeriodo={horario.irPara}
            />
          </div>
        </div>
      )}

      {!emApartamento && !apartamento && passagem === 'nada' && tours && (
        <ToursProntos tours={tours} aoVer3D={mergulharEm} aoTour={setTourAberto} />
      )}

      {apartamento && (!emApartamento || fichaAberta) && (
        <ApartmentPanel
          apartamento={apartamento}
          emApartamento={emApartamento}
          aoAbrir3D={abrir3D}
          aoTour={tours?.[apartamento.posicao] ? () => setTourAberto(apartamento.posicao) : undefined}
          aoVoltar={voltarAoEdificio}
          aoFechar={() => (emApartamento ? setFichaAberta(false) : setSelecionado(null))}
        />
      )}

      <div ref={dica} className="vidro pointer-events-none fixed left-0 top-0 z-30 hidden rounded-lg px-3 py-1.5 text-xs" />
    </main>

    {tourAberto && tour && (
      <Tour360
        key={tourAberto}
        pontos={tour.pontos}
        titulo={nomePosicao(tourAberto)}
        aoFechar={() => setTourAberto(null)}
      />
    )}

    {!demoCiente && <AvisoDemo aoConfirmar={confirmarDemo} />}
    </>
  );
}
