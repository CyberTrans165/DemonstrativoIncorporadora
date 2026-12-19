// A cidade em volta do Copan, como no Blender. Carrega depois do prédio, em arquivos separados.
import { useGLTF } from '@react-three/drei';
import { useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { FileLoader, Mesh } from 'three';
import { criarInstancias, geometriasDosMoldes, type DadosInstancias } from '../systems/instancias';
import { materiaisDaCidade, materialDosMoldes } from '../systems/materials/cidade';
import { CIDADE, useModelo } from '../systems/ModelLoader';
import { OCLUSORES_DA_CIDADE } from '../systems/oclusao';
import type { Qualidade } from '../types';

export default function CityScene({ qualidade }: { qualidade: Qualidade }) {
  // pede os quatro arquivos de uma vez; sem isto eles chegariam um depois do outro
  useGLTF.preload(CIDADE.distante, false, true);
  useGLTF.preload(CIDADE.modelos, false, true);
  useLoader.preload(FileLoader, CIDADE.instancias);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const quarteirao = useModelo(CIDADE.quarteirao).scene;
  const distante = useModelo(CIDADE.distante).scene;
  const modelos = useModelo(CIDADE.modelos).scene;
  const texto = useLoader(FileLoader, CIDADE.instancias) as string;

  const materiais = useMemo(() => {
    const m = materiaisDaCidade(invalidate);
    // os .glb da cidade não têm normais: o sombreamento é por face
    Object.values(m).forEach((material) => (material.flatShading = true));
    return { cidade: m, pintura: materialDosMoldes('pintura'), folha: materialDosMoldes('folha') };
  }, [invalidate]);

  const instancias = useMemo(
    () => criarInstancias(geometriasDosMoldes(modelos), JSON.parse(texto) as DadosInstancias, qualidade, materiais),
    [modelos, texto, qualidade, materiais],
  );

  useLayoutEffect(() => {
    const alta = qualidade === 'alta';
    const preparar = (cena: typeof quarteirao, perto: boolean) => {
      cena.traverse((objeto) => {
        const malha = objeto as Mesh;
        if (!malha.isMesh) return;
        const atual = Array.isArray(malha.material) ? malha.material[0] : malha.material;
        const novo = materiais.cidade[atual.name];
        if (novo) malha.material = novo;
        const predio = /Fachada|Empena|Cobertura/.test(atual.name);
        malha.castShadow = alta && perto && predio;
        malha.receiveShadow = alta && perto;
        // meio-fio e pintura são detalhe: fora da qualidade leve
        if (/Meio_Fio|Tinta_Viaria/.test(atual.name)) malha.visible = alta;
        if (perto && predio) OCLUSORES_DA_CIDADE.add(malha);
      });
    };
    preparar(quarteirao, true);
    preparar(distante, false);
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => OCLUSORES_DA_CIDADE.clear();
  }, [quarteirao, distante, materiais, qualidade, gl, invalidate]);

  useEffect(
    () => () => {
      instancias.forEach((malha) => {
        malha.geometry.dispose();
        malha.dispose();
      });
    },
    [instancias],
  );

  useEffect(
    () => () => {
      [...Object.values(materiais.cidade), materiais.pintura, materiais.folha].forEach((m) => m.dispose());
    },
    [materiais],
  );

  return (
    <>
      <primitive object={quarteirao} />
      <primitive object={distante} />
      {instancias.map((malha) => (
        <primitive key={malha.uuid} object={malha} />
      ))}
    </>
  );
}
