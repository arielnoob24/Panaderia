import { Injectable, inject } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of, timer } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { AuthService } from './auth/auth.service';

// ---- Precarga de las páginas ---------------------------------------------------
// Cuando la primera página ya se ve, el navegador baja en segundo plano el
// código de las demás: así abrir la tienda, la canasta o la cuenta no espera
// a la red. El panel (el trozo más grande) solo se baja para el personal: un
// cliente nunca lo abre. Se espera un momento para no competir con las fotos
// de la primera página.
@Injectable({ providedIn: 'root' })
export class Precarga implements PreloadingStrategy {
  private readonly auth = inject(AuthService);

  preload(ruta: Route, cargar: () => Observable<unknown>): Observable<unknown> {
    if (ruta.data?.['soloPersonal'] && !this.auth.esPersonal()) return of(null);
    return timer(1200).pipe(mergeMap(() => cargar()));
  }
}
