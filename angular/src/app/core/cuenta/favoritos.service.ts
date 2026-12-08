import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '../almacenamiento/storage.service';
import { AvisosService } from '../avisos.service';
import { AuthService } from '../auth/auth.service';

// ---- Los favoritos de cada cuenta ------------------------------------------------
// Como frontend/src/servicios/favoritos.js y estado/FavoritosProvider.jsx: una
// lista de nombres de producto, guardada en este navegador por correo (la
// misma clave que React), y solo con la sesión abierta. Sin sesión, tocar el
// corazón abre la hoja que pide entrar (pide).
const PREFIJO = 'tradicional:favoritos:';
export const MAX_FAVORITOS = 50;

const claveDe = (correo: string) => `${PREFIJO}${correo.trim().toLowerCase()}`;

// Lo guardado lo puede tocar cualquiera: solo textos, sin repetir, hasta el tope.
export function limpiarFavoritos(dato: unknown): string[] {
  if (!Array.isArray(dato)) return [];
  const vistos = new Set<string>();
  for (const n of dato) {
    if (typeof n === 'string' && n.trim()) vistos.add(n);
    if (vistos.size >= MAX_FAVORITOS) break;
  }
  return [...vistos];
}

@Injectable({ providedIn: 'root' })
export class FavoritosService {
  private readonly almacen = inject(StorageService);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);

  // El correo de la sesión abierta, o '' sin sesión.
  private readonly correo = computed(() => (this.auth.dentro() ? this.auth.cuenta()?.correo ?? '' : ''));
  private readonly cambios = signal(0);
  // Se vuelve a leer al cambiar de cuenta y cada vez que se guarda.
  readonly lista = computed(() => {
    this.cambios();
    const correo = this.correo();
    return correo ? limpiarFavoritos(this.almacen.leer(claveDe(correo))) : [];
  });
  // La hoja "Inicia sesión para guardar favoritos", con el corazón que se tocó.
  readonly pide = signal<{ origen: HTMLElement | null } | null>(null);

  esFavorito(nombre: string): boolean {
    return this.lista().includes(nombre);
  }

  /** La reemplaza entera, sin avisos (lo que llega de la cuenta). Sin sesión no hace nada. */
  poner(lista: string[]): void {
    const correo = this.correo();
    if (!correo) return;
    this.almacen.guardar(claveDe(correo), limpiarFavoritos(lista));
    this.cambios.update((n) => n + 1);
  }

  alternar(nombre: string, origen: HTMLElement | null = null): void {
    const correo = this.correo();
    if (!correo) {
      this.pide.set({ origen });
      return;
    }
    const lista = this.lista();
    const esta = lista.includes(nombre);
    if (!esta && lista.length >= MAX_FAVORITOS) {
      this.avisos.avisar(`Ya tienes ${MAX_FAVORITOS} favoritos, que es el máximo. Quita alguno para añadir otro.`);
      return;
    }
    const nueva = esta ? lista.filter((n) => n !== nombre) : [...lista, nombre];
    this.almacen.guardar(claveDe(correo), limpiarFavoritos(nueva));
    this.cambios.update((n) => n + 1);
    this.avisos.avisar(esta ? `${nombre} ya no está en tus favoritos.` : `${nombre} guardado en tus favoritos.`);
  }
}
