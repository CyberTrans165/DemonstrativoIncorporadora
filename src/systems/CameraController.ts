// Enquadramentos e limites da câmera orbital.
import { Spherical, Vector3 } from 'three';
import type { ComandoCamera } from '../types';
import { ANDARES, centroDaUnidade, direcaoDaUnidade } from './ApartmentSelection';

export const LIMITES = {
  distanciaMin: 70,
  distanciaMax: 650,
  polarMin: 0.08,
  polarMax: Math.PI / 2 - 0.01, // nunca abaixo do chão
  alturaMin: 24, // altura mínima da câmera, em metros
  // folga para o fim da cinemática de entrada (o alvo dela fica sobre a praça)
  alvoMin: new Vector3(-95, 0, -95),
  alvoMax: new Vector3(95, 122, 95),
};

/** voo de aproximação até o apartamento (botão "Ver o apartamento em 3D") */
export const MERGULHO = {
  duracao: 2.1, // segundos
  distanciaFinal: 9, // metros da fachada no último quadro
};

const ALVO_PADRAO = new Vector3(0, 55, 0);
// de frente para a fachada dos brises
const DIRECAO_PADRAO = new Vector3(-0.5, 0.2, -0.87).normalize();

/** a janela pode ainda não ter tamanho (aba escondida): 0/0 deixaria a câmera sem posição */
function aspectoValido(aspecto: number) {
  return Number.isFinite(aspecto) && aspecto > 0.2 ? aspecto : 1.6;
}

/** telas estreitas (celular em pé) precisam de mais distância */
function distanciaPadrao(aspecto: number) {
  return 320 * Math.max(1, 0.68 / aspectoValido(aspecto));
}

export function posicaoInicial(aspecto: number): [number, number, number] {
  return DIRECAO_PADRAO.clone().multiplyScalar(distanciaPadrao(aspecto)).add(ALVO_PADRAO).toArray();
}

export function alvoInicial() {
  return ALVO_PADRAO.clone();
}

export interface Enquadramento {
  alvo: Vector3;
  orbita: Spherical;
}

export function enquadrar(
  comando: ComandoCamera,
  posicao: Vector3,
  alvoAtual: Vector3,
  aspecto: number,
): Enquadramento {
  const atual = new Spherical().setFromVector3(posicao.clone().sub(alvoAtual));

  if (comando.tipo === 'mergulho' && comando.id) {
    // termina a poucos metros da janela, quase na altura do piso, olhando para dentro
    const [x, y, z] = centroDaUnidade(comando.id);
    const [dx, dz] = direcaoDaUnidade(comando.id);
    const orbita = new Spherical().setFromVector3(new Vector3(dx, 0.04, dz).normalize());
    orbita.radius = MERGULHO.distanciaFinal;
    return { alvo: new Vector3(x, y, z), orbita };
  }

  if (comando.tipo === 'unidade' && comando.id) {
    const [x, y, z] = centroDaUnidade(comando.id);
    const [dx, dz] = direcaoDaUnidade(comando.id);
    const orbita = new Spherical().setFromVector3(new Vector3(dx, 0.22, dz).normalize());
    orbita.radius = 125 * Math.max(1, 0.68 / aspectoValido(aspecto));
    return { alvo: new Vector3(x, y, z), orbita };
  }

  if (comando.tipo === 'pavimento' && comando.pavimento) {
    const andar = ANDARES.find((a) => a.pavimento === comando.pavimento);
    return {
      alvo: new Vector3(0, (andar?.cota_m ?? 55) + 1.5, 0),
      orbita: new Spherical(Math.min(atual.radius, distanciaPadrao(aspecto)), 1.12, atual.theta),
    };
  }

  const orbita = new Spherical().setFromVector3(DIRECAO_PADRAO);
  orbita.radius = distanciaPadrao(aspecto);
  return { alvo: alvoInicial(), orbita };
}
