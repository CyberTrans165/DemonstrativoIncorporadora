// Ícones do site: traço de 1,5 px, herdam a cor do texto.
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function Instagram({ t = 19 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsApp({ t = 19 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} aria-hidden="true">
      <path d="M21 11.6a8.6 8.6 0 0 1-12.9 7.5L3.2 20.6l1.6-4.8A8.6 8.6 0 1 1 21 11.6z" />
      <path d="M8.9 8.3c.3-.1.7 0 .9.3l.8 1.2c.2.3.1.6-.1.8l-.5.5c.5 1.1 1.4 2 2.5 2.5l.5-.5c.2-.2.6-.3.9-.1l1.2.7c.3.2.4.6.3.9-.3.7-1 1.2-1.8 1.2-2.9-.2-5.3-2.6-5.5-5.5 0-.8.4-1.6 1.1-1.9z" />
    </svg>
  );
}

export function Email({ t = 19 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} aria-hidden="true">
      <rect x="2.6" y="5" width="18.8" height="14" rx="2.4" />
      <path d="M3.4 6.6L12 12.8l8.6-6.2" />
    </svg>
  );
}

export function Cubo({ t = 20 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.4} aria-hidden="true">
      <path d="M12 2.6l8.4 4.7v9.4L12 21.4 3.6 16.7V7.3z" />
      <path d="M3.6 7.3L12 12l8.4-4.7M12 12v9.4" />
    </svg>
  );
}

export function Seta({ l = 26 }: { l?: number }) {
  return (
    <svg width={l} height="9" viewBox="0 0 26 9" {...base} strokeWidth={1.3} aria-hidden="true">
      <path d="M0 4.5h24M20 1l4 3.5-4 3.5" />
    </svg>
  );
}

export function Chevron({ lado = 'esquerda', t = 13 }: { lado?: 'esquerda' | 'cima' | 'baixo'; t?: number }) {
  const d =
    lado === 'cima' ? 'M6 15l6-6 6 6' : lado === 'baixo' ? 'M6 9l6 6 6-6' : 'M15 6l-6 6 6 6';
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={2} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Fechar({ t = 13 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.9} aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function Mira({ t = 17 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.6} aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
    </svg>
  );
}

export function Interrogacao({ t = 17 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.6} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.7-.9 1.4v.4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function Sol({ t = 15 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.6} aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </svg>
  );
}

export function Ficha({ t = 15 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" {...base} strokeWidth={1.6} aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2.4" />
      <path d="M14 4v16" />
    </svg>
  );
}

/** grade 3x3 da marca */
export function Grade({ t = 24 }: { t?: number }) {
  const q = [0, 9, 18];
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor">
        {q.map((y) => q.map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="6" />))}
      </g>
    </svg>
  );
}
