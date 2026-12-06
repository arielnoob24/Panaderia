import { Injectable, signal } from '@angular/core';
import { Horario, horarioDeHoy } from './horario';

// ---- El horario de hoy, al día cada minuto -------------------------------------
// Como frontend/src/comun/useHorario.js: un solo reloj para todo el sitio, y
// no uno por cada sitio que lo pinta. Las cuentas son las de horario.ts.
@Injectable({ providedIn: 'root' })
export class HorarioService {
  readonly hoy = signal<Horario>(horarioDeHoy());

  constructor() {
    setInterval(() => this.hoy.set(horarioDeHoy()), 60_000);
  }
}
