// Tela inicial no layout da referência (Amali / Villa Aurora): render frontal ao
// entardecer, título fino centrado logo abaixo do prédio e peças de vidro nas bordas.
import { useEffect, useState } from 'react';
import { comBase } from '../systems/base';
import { CONTATO, LANDING_PAGE, MARCA } from '../systems/marca';
import { Cubo, Email, Instagram, Seta, WhatsApp } from './Icones';

/** entrada do prédio: aparece do escuro com um leve recuo quando a imagem carrega */
const ENTRADA = 'transition-[opacity,transform] duration-[1800ms] ease-out motion-reduce:transition-none';
function classeEntrada(pronto: boolean) {
  return `${ENTRADA} ${pronto ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04]'}`;
}

/** véu: só escurece o alto (logo) e a base (título e barra); o prédio fica limpo */
const VEU =
  'absolute inset-0 bg-[linear-gradient(180deg,rgba(8,12,24,0.30)_0%,rgba(8,12,24,0)_18%,rgba(8,12,24,0)_58%,rgba(8,12,24,0.58)_100%)]';

/**
 * Fundo da abertura. Tenta, nesta ordem:
 *   public/videos/abertura.mp4  (animação curta renderizada no Blender)
 *   public/images/abertura.jpg  (render frontal: scripts/render_abertura_frontal.py)
 *   degradê azul do entardecer, desenhado aqui
 */
function Fundo({ pronto, aoPronto }: { pronto: boolean; aoPronto: () => void }) {
  const [semVideo, setSemVideo] = useState(false);
  const [semFoto, setSemFoto] = useState(false);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#2f4f9a_0%,#5d5f9c_45%,#c98a8f_68%,#141a26_72%,#0d1218_100%)]">
      <div className={`h-full w-full ${classeEntrada(pronto)}`}>
        {!semVideo && (
          <video
            className="h-full w-full object-cover"
            src={comBase('/videos/abertura.mp4')}
            autoPlay
            muted
            playsInline
            onCanPlay={aoPronto}
            onError={() => setSemVideo(true)}
          />
        )}
        {semVideo && !semFoto && (
          <img
            className="h-full w-full object-cover"
            src={comBase('/images/abertura.jpg')}
            alt=""
            onLoad={aoPronto}
            onError={() => setSemFoto(true)}
          />
        )}
      </div>
      <div className={VEU} />
    </div>
  );
}

const MENU = [
  { rotulo: 'O prédio', href: '#predio' },
  { rotulo: 'Plantas', href: '#plantas' },
  { rotulo: 'Localização', href: '#localizacao' },
  { rotulo: 'Condições', href: '#condicoes' },
];

/** título com as letras entrando uma a uma (sobem, saem do desfoque) */
function Titulo() {
  const texto = `${MARCA.nome} ${MARCA.nomeScript.toUpperCase()}`;
  return (
    <h1
      aria-label={texto}
      className="m-0 whitespace-nowrap font-titulo text-[clamp(34px,6.6vw,108px)] font-light leading-none tracking-[0.06em] text-[#fbf8f2] [text-shadow:0_10px_40px_rgba(0,0,0,0.45)]"
    >
      {[...texto].map((letra, i) => (
        <span
          key={i}
          aria-hidden
          className="anim-letra inline-block"
          style={{ animationDelay: `${0.45 + i * 0.055}s` }}
        >
          {letra === ' ' ? '\u00a0' : letra}
        </span>
      ))}
    </h1>
  );
}

function IconeCama() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M6.5 11.5a1.5 1.5 0 1 0 0-.01" />
    </svg>
  );
}
function IconeArea() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M4 20 20 4M4 20v-5M4 20h5M20 4v5M20 4h-5" />
    </svg>
  );
}
function IconePredio() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M5 21V4h10v17M15 9h4v12M3 21h18M8 8h4M8 12h4M8 16h4" />
    </svg>
  );
}

export default function Abertura({ aoEntrar }: { aoEntrar: () => void }) {
  const [fundoPronto, setFundoPronto] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!menu) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [menu]);

  return (
    <main className="relative h-full w-full overflow-hidden text-[#fbf8f2]">
      <Fundo pronto={fundoPronto} aoPronto={() => setFundoPronto(true)} />

      {/* moldura fina, como na referência */}
      <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-white/25 sm:inset-3.5 sm:rounded-[24px]" />

      {/* ---------------- topo ---------------- */}
      <div className="movel-compacto anim-subir absolute left-5 top-5 z-20 sm:left-8 sm:top-8" style={{ animationDelay: '0.2s' }}>
        <div className="vidro flex h-11 items-center gap-1 rounded-full p-1">
          <button
            type="button"
            className="aperta flex h-9 w-9 items-center justify-center rounded-full"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="M2 5h12M2 11h12" />
            </svg>
          </button>
          <a
            href={CONTATO.whatsapp()}
            target="_blank"
            rel="noreferrer"
            className="acao aperta h-9 rounded-full px-4 font-titulo text-[11px] font-medium uppercase tracking-[0.16em]"
          >
            Agendar visita
          </a>
        </div>
        {menu && (
          <nav className="vidro anim-aparecer mt-2 flex w-56 flex-col rounded-[18px] p-2">
            {MENU.map((m) => (
              <a
                key={m.href}
                href={m.href}
                onClick={() => setMenu(false)}
                className="rounded-xl px-3 py-2.5 font-titulo text-[13px] uppercase tracking-[0.14em] hover:bg-white/10"
              >
                {m.rotulo}
              </a>
            ))}
          </nav>
        )}
      </div>

      <div
        className="movel-compacto anim-subir pointer-events-none absolute left-1/2 top-[78px] z-10 -translate-x-1/2 text-center font-titulo sm:top-8"
        style={{ animationDelay: '0.1s' }}
      >
        <div className="pl-[0.45em] text-[20px] font-light leading-none tracking-[0.45em] sm:text-[26px]">{MARCA.curto}</div>
        <div className="mt-1.5 pl-[0.5em] text-[8px] font-medium uppercase tracking-[0.5em] text-[#e2ddd4] sm:text-[9px]">
          {MARCA.assinatura}
        </div>
      </div>

      <a
        href={CONTATO.email()}
        className="movel-compacto vidro aperta anim-subir absolute right-5 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full sm:right-8 sm:top-8"
        style={{ animationDelay: '0.2s' }}
        aria-label="Contato por e-mail"
      >
        <svg width="16" height="4" viewBox="0 0 16 4" fill="currentColor" aria-hidden>
          <circle cx="2" cy="2" r="1.4" />
          <circle cx="8" cy="2" r="1.4" />
          <circle cx="14" cy="2" r="1.4" />
        </svg>
      </a>

      {/* Visão 3D: o "Island view" da referência */}
      <button
        type="button"
        onClick={aoEntrar}
        className="movel-compacto vidro aperta anim-subir absolute right-5 top-[134px] z-10 flex h-12 items-center gap-4 rounded-full pl-5 pr-1.5 font-titulo sm:right-8 sm:top-[112px]"
        style={{ animationDelay: '0.35s' }}
      >
        <span className="text-[11px] font-medium uppercase tracking-[0.2em]">Visão 3D</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fbf8f2] text-[#14130f]">
          <Cubo t={17} />
        </span>
      </button>

      {/* contato: landing page */}
      <a
        href={LANDING_PAGE}
        target="_blank"
        rel="noreferrer"
        className="movel-compacto vidro aperta anim-subir absolute right-5 top-[192px] z-10 flex h-12 items-center gap-4 rounded-full pl-5 pr-1.5 font-titulo sm:right-8 sm:top-[170px]"
        style={{ animationDelay: '0.45s' }}
      >
        <span className="text-[11px] font-medium uppercase tracking-[0.2em]">Contato</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fbf8f2] text-[#14130f]">
          <Seta l={16} />
        </span>
      </a>

      {/* texto vertical na borda direita */}
      <div
        className="anim-aparecer pointer-events-none absolute right-[22px] top-1/2 z-10 hidden -translate-y-1/2 rotate-90 whitespace-nowrap font-titulo text-[10px] font-medium uppercase tracking-[0.32em] text-[#e2ddd4] lg:block"
        style={{ animationDelay: '1.6s' }}
      >
        {MARCA.local} · Entrega {MARCA.entrega}
      </div>

      {/* ---------------- título, logo abaixo do prédio ---------------- */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[150px] z-10 flex flex-col items-center px-4 sm:bottom-[118px]">
        <Titulo />
        <p
          className="anim-subir m-0 mt-3 font-titulo text-[11px] font-medium uppercase tracking-[0.42em] text-[#ebe6dd] sm:mt-4 sm:text-[13px]"
          style={{ animationDelay: '1.5s' }}
        >
          {MARCA.assinatura}
        </p>
      </div>

      {/* ---------------- barra de baixo ---------------- */}
      <div
        className="movel-compacto anim-subir absolute inset-x-5 bottom-5 z-10 flex items-end justify-between gap-3 font-titulo sm:inset-x-8 sm:bottom-8"
        style={{ animationDelay: '1.7s' }}
      >
        {/* esquerda: redes (o "previous villa" da referência) */}
        <div className="vidro flex h-12 items-center gap-1 rounded-full p-1.5 pr-4">
          <a href={CONTATO.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="aperta flex h-9 w-9 items-center justify-center rounded-full">
            <Instagram t={16} />
          </a>
          <a href={CONTATO.whatsapp()} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="aperta flex h-9 w-9 items-center justify-center rounded-full">
            <WhatsApp t={16} />
          </a>
          <a href={CONTATO.email()} aria-label="E-mail" className="aperta flex h-9 w-9 items-center justify-center rounded-full">
            <Email t={16} />
          </a>
          <span className="ml-1 hidden text-[10px] font-medium uppercase leading-tight tracking-[0.16em] sm:block">
            <span className="block text-[#d9d4cb]">Fale</span>conosco
          </span>
        </div>

        {/* meio: dados do empreendimento */}
        <div className="vidro hidden h-12 items-center gap-6 rounded-full px-6 text-[11px] font-medium uppercase tracking-[0.14em] lg:flex">
          <span className="flex items-center gap-2"><IconeCama /> 1 a 3 dormitórios</span>
          <span className="flex items-center gap-2"><IconeArea /> {MARCA.areas}</span>
          <span className="flex items-center gap-2"><IconePredio /> {MARCA.unidades.split(' · ')[0]} unidades</span>
        </div>

        {/* direita: condições (o "next villa" da referência) */}
        <a
          href={CONTATO.whatsapp()}
          target="_blank"
          rel="noreferrer"
          className="vidro aperta flex h-12 items-center gap-4 rounded-full pl-5 pr-1.5"
        >
          <span className="text-right text-[10px] font-medium uppercase leading-tight tracking-[0.16em]">
            <span className="hidden text-[#d9d4cb] sm:block">Condição de lançamento</span>
            Quero as condições
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fbf8f2] text-[#14130f]">
            <Seta l={16} />
          </span>
        </a>
      </div>
    </main>
  );
}
