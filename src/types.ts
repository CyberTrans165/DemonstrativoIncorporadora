export interface Apartamento {
  id: string;
  codigo: string;
  numero: string;
  bloco: string;
  final: number;
  pavimento: number;
  tipologia: string;
  area_m2: number | null;
  quartos: number | null;
  banheiros: number | null;
  ambientes: string[];
  dimensoes: string | null;
  caracteristicas: string[];
  orientacao: string | null;
  /** desenho da planta desta posição, gerado a partir do modelo 3D */
  planta: string | null;
  /** qual das 39 posições do modelo esta unidade repete (planta e apartamento em 3D) */
  posicao: string;
  modelo_3d: string;
  disponivel: boolean;
  decoracao: string;
  planta_aproximada: boolean;
}

export interface Tipologia {
  nome: string;
  bloco: string;
  quartos: number;
  imagem_referencia: string | null;
  modelo_3d: string;
  divisoes_estimadas: boolean;
}

export interface Andar {
  pavimento: number;
  cota_m: number;
  unidades: number;
  sem_brise: boolean;
}

/** ponto no plano horizontal da cena: [x, z] */
export type Ponto = [number, number];

export interface Pegadas {
  poligonos: Ponto[][];
  /** id -> [índice do polígono, cota do piso, cota do teto] */
  unidades: Record<string, [number, number, number]>;
  oclusores: { nome: string; poligono: Ponto[]; z0: number; z1: number }[];
}

export type Qualidade = 'alta' | 'leve';

export interface ComandoCamera {
  serial: number;
  /** mergulho: voo de aproximação até a janela da unidade, antes de abrir o apartamento em 3D */
  tipo: 'centralizar' | 'pavimento' | 'unidade' | 'mergulho';
  pavimento?: number;
  id?: string;
}
