import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';

// ---- Pedirle algo a la API ---------------------------------------------------
// Como frontend/src/servicios/api.js: una ruta ("/cuenta") y su JSON. Si la
// API no contesta a tiempo se deja de esperar. Un fallo lanza FalloApi con el
// código HTTP (0 si ni siquiera contestó) y el texto que manda la API.
// El token no se pone aquí: lo pone el interceptor (core/auth/auth.interceptor.ts).

const ESPERA_MS = 4000;

export class FalloApi extends Error {
  // datos: el cuerpo de la respuesta, por si trae algo más que el texto
  // (como { sinVerificar: true } al entrar).
  constructor(mensaje: string, readonly estado: number, readonly datos?: unknown) {
    super(mensaje);
  }
}

export interface OpcionesApi {
  metodo?: 'GET' | 'POST' | 'PUT';
  cuerpo?: unknown;
  espera?: number;
}

export const SIN_RED = 'No pudimos conectar con el servidor. Revisa tu internet e inténtalo otra vez.';

export async function pedirApi<T>(http: HttpClient, ruta: string, { metodo = 'GET', cuerpo, espera = ESPERA_MS }: OpcionesApi = {}): Promise<T> {
  try {
    return await firstValueFrom(
      http.request<T>(metodo, `${environment.apiUrl}${ruta}`, { body: cuerpo }).pipe(timeout(espera)),
    );
  } catch (e) {
    if (e instanceof HttpErrorResponse && e.status) {
      const texto = (e.error as { error?: string } | null)?.error;
      throw new FalloApi(texto || `la API respondió ${e.status}`, e.status, e.error);
    }
    throw new FalloApi('la API no contestó', 0);
  }
}
