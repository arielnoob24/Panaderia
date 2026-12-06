import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarcoCuenta } from '../cuenta/comun/marco-cuenta';

// ---- Una cuenta sin panel -------------------------------------------------------------
// Como la parte de frontend/src/admin/Panel.jsx que lo dice: el panel es para
// quien atiende el local.

/** El aviso, dentro de la hoja (lo usa también el panel si el rol no abre nada). */
@Component({
  selector: 'app-aviso-sin-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'cuenta-formulario' },
  template: `
    <p class="admin-vacio">Esta cuenta no tiene acceso al panel. Es solo para quien atiende el local.</p>
    <p class="cuenta-pie"><a class="cuenta-salir cuenta-volver-datos" routerLink="/cuenta">Volver a mis datos</a></p>
  `,
})
export class AvisoSinPanel {}

/**
 * La página de /admin para una cuenta de cliente. Es una ruta aparte (sin el
 * código del panel): la del panel no coincide para él (rolGuard, canMatch).
 */
@Component({
  selector: 'app-sin-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [MarcoCuenta, AvisoSinPanel],
  styleUrl: './comun/admin.css',
  template: `
    <app-marco-cuenta paso="admin" titulo="Panel" pestana="Panel de administración">
      <app-aviso-sin-panel />
    </app-marco-cuenta>
  `,
})
export class SinPanel {}
