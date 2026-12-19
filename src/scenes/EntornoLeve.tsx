// Entorno da versão leve (celular): ruas e calçadas em volta do prédio e a praça da frente,
// com as árvores dela. Sem rodovia, lago, parque, carros e pedalinhos, e sem sombras.
import { useGLTF } from '@react-three/drei';
import { useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { FileLoader, type Mesh } from 'three';
import type { DadosInstancias } from '../systems/instancias';
import { materiaisDoEntorno } from '../systems/materials/entorno';
import { ENTORNO, ENTORNO_LEVE, useModelo } from '../systems/ModelLoader';
import { criarNatureza, partesDaNatureza } from '../systems/natureza';

export default function EntornoLeve() {
  useGLTF.preload(ENTORNO_LEVE.fixo, false, true);
  useGLTF.preload(ENTORNO.natureza, false, true);
  useLoader.preload(FileLoader, ENTORNO_LEVE.instancias);
  const invalidate = useThree((s) => s.invalidate);
  const fixo = useModelo(ENTORNO_LEVE.fixo).scene;
  const natureza = useModelo(ENTORNO.natureza).scene;
  const texto = useLoader(FileLoader, ENTORNO_LEVE.instancias) as string;

  // só os materiais que estas peças usam: as texturas do resto nem são baixadas
  const materiais = useMemo(() => {
    const nomes = new Set<string>();
    fixo.traverse((o) => {
      const malha = o as Mesh;
      if (!malha.isMesh) return;
      (Array.isArray(malha.material) ? malha.material : [malha.material]).forEach((m) => nomes.add(m.name));
    });
    return materiaisDoEntorno(invalidate, nomes);
  }, [fixo, invalidate]);

  const arvores = useMemo(() => {
    const dados = JSON.parse(texto) as DadosInstancias;
    return criarNatureza(partesDaNatureza(natureza, 'leve', invalidate), dados, 'leve');
  }, [natureza, texto, invalidate]);

  useLayoutEffect(() => {
    fixo.traverse((objeto) => {
      const malha = objeto as Mesh;
      if (!malha.isMesh) return;
      const atual = Array.isArray(malha.material) ? malha.material[0] : malha.material;
      const novo = materiais[atual.name];
      if (novo) malha.material = novo;
      malha.receiveShadow = malha.castShadow = false;
    });
    invalidate();
  }, [fixo, materiais, invalidate]);

  useEffect(
    () => () => {
      arvores.forEach((malha) => {
        malha.geometry.dispose();
        malha.dispose();
      });
    },
    [arvores],
  );
  useEffect(() => () => Object.values(materiais).forEach((m) => m.dispose()), [materiais]);

  return (
    <>
      <primitive object={fixo} />
      {arvores.map((malha) => (
        <primitive key={malha.uuid} object={malha} />
      ))}
    </>
  );
}
