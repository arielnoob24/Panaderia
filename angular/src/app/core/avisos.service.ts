import { Injectable, signal } from '@angular/core';

// ---- Los avisos para el lector de pantalla ------------------------------
// Como frontend/src/comun/Avisos.jsx: una sola región role="status" (en el
// marco de la tienda) dice lo que cambia sin mover el foco: "Ordenado por
// precio", "Pan de yuca grande, $0.50". "vez" cuenta los avisos para que el
// mismo texto dos veces seguidas se vuelva a leer.
@Injectable({ providedIn: 'root' })
export class AvisosService {
  readonly aviso = signal({ texto: '', vez: 0 });

  avisar(texto: string): void {
    this.aviso.update((a) => ({ texto, vez: a.vez + 1 }));
  }
}
