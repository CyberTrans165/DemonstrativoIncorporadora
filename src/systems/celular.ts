/** celular ou tablet: tela estreita ou toque como entrada principal */
export function ehCelular() {
  return window.matchMedia('(max-width: 640px), (pointer: coarse)').matches;
}
