import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { estadoDelPie } from '../../core/horario';
import { HorarioService } from '../../core/horario.service';

// ---- "Abierto · cierra 20:00" ----------------------------------------------------
// Como frontend/src/comun/EstadoAbierto.jsx: la insignia con el punto y la
// palabra (nunca solo el color). Se pone al día con el reloj del sitio.
@Component({
  // Va sobre un <span> (span[app-estado-abierto]): las reglas de React lo
  // buscan como hijo directo (.contacto-texto > .open-label).
  selector: 'span[app-estado-abierto]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'open-label', '[class.is-closed]': '!hoy().abierto' },
  template: `<span class="status-dot" [class.is-closed]="!hoy().abierto"></span> {{ texto() }}`,
})
export class EstadoAbierto {
  protected readonly hoy = inject(HorarioService).hoy;
  protected readonly texto = computed(() => estadoDelPie(this.hoy()));
}
