import { useCallback, useEffect, useRef, useState } from 'react';

/** horário do dia em minutos, com transição suave ao pular para um período */
export function useHorario(inicial: number) {
  const [minutos, setMinutos] = useState(inicial);
  const quadro = useRef(0);
  const atual = useRef(inicial);
  atual.current = minutos;

  const parar = () => cancelAnimationFrame(quadro.current);
  useEffect(() => parar, []);

  const definir = useCallback((m: number) => {
    parar();
    setMinutos(m);
  }, []);

  const irPara = useCallback((destino: number) => {
    parar();
    const origem = atual.current;
    // pelo caminho mais curto no relógio (21h -> 02h passa pela meia-noite)
    const passo = ((destino - origem + 2160) % 1440) - 720;
    const comeco = performance.now();
    const animar = (agora: number) => {
      const t = Math.min(1, (agora - comeco) / 1400);
      const suave = t * t * (3 - 2 * t);
      setMinutos((origem + passo * suave + 1440) % 1440);
      if (t < 1) quadro.current = requestAnimationFrame(animar);
    };
    quadro.current = requestAnimationFrame(animar);
  }, []);

  return { minutos, definir, irPara };
}
