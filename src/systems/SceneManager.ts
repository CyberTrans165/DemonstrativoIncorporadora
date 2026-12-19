// Modos da aplicação e liberação de memória ao sair de um deles.
import { Material, Mesh, Object3D, Texture } from 'three';

/** os modos "apartamento" e "visita" entram nas próximas etapas */
export type Modo = 'exterior' | 'apartamento' | 'visita';

export function liberar(raiz: Object3D) {
  raiz.traverse((objeto) => {
    const malha = objeto as Mesh;
    malha.geometry?.dispose();
    const materiais = ([] as Material[]).concat(malha.material ?? []);
    for (const material of materiais) {
      for (const valor of Object.values(material)) {
        if (valor instanceof Texture) valor.dispose();
      }
      material.dispose();
    }
  });
}
