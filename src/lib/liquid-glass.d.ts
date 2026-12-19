// Tipos mínimos do motor liquid-glass.js (só o que o site usa).
export interface OpcoesVidro {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  refraction?: number;
  bezel?: number;
  curvature?: number;
  ior?: number;
  invert?: boolean;
  chroma?: number;
  blur?: number;
  specular?: number;
  specularWidth?: number;
  lightAngle?: number;
  mapScale?: number;
  mode?: 'content' | 'backdrop';
  fit?: boolean;
  clip?: boolean;
  fallback?: string;
  sync?: boolean;
  hidden?: boolean;
}

export interface Vidro {
  update(next?: OpcoesVidro): void;
  flush(): void;
  destroy(): void;
}

export const engine: 'blink' | 'webkit' | 'gecko' | 'unknown';
export function createGlass(target: HTMLElement, options?: OpcoesVidro): Vidro;
