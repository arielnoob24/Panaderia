import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AvisoLocal, leerAvisos } from '../../core/avisos-local';

// ---- Los avisos del local, bajo el horario ----------------------------------------
// Como frontend/src/comun/AvisosDelLocal.jsx: sin avisos (o si Firestore no
// contesta) no se pinta nada. Es una nota del horario (role="note"), no una
// región aparte: un <aside> aquí quedaría dentro de la sección y axe lo marca.
@Component({
  selector: 'app-avisos-local',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `:host { display: contents; }`,
  template: `
    @if (avisos().length) {
      <div class="avisos-local" role="note" aria-labelledby="avisos-local-titulo">
        <h3 id="avisos-local-titulo" class="avisos-local-titulo">Avisos del local</h3>
        <ul class="avisos-local-lista">
          @for (a of avisos(); track a.id) { <li>{{ a.texto }}</li> }
        </ul>
      </div>
    }
  `,
})
export class AvisosLocal {
  protected readonly avisos = signal<AvisoLocal[]>([]);

  constructor() {
    // Si la vista se cierra antes de que llegue, poner la señal no hace daño.
    leerAvisos().then((lista) => this.avisos.set(lista));
  }
}
