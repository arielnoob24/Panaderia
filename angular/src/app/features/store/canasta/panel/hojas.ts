import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Icono } from '../../../../shared/icono/icono';
import { CanastaService } from '../canasta.service';

// ---- Las dos hojas que suben sobre la canasta ----------------------------------
// Las dos atrapan el foco (lo de detrás queda inert, lo hace el panel), y
// Escape o tocar lo oscuro es "no". El <app-...> no ocupa caja
// (display: contents): la hoja se pone sobre el panel entero.

// "¿Vaciar la canasta?" y "¿Quitar <producto>?", como
// frontend/src/pedido/ConfirmarCanasta.jsx. El foco empieza en "Cancelar":
// lo seguro es lo que se ofrece primero.
@Component({
  selector: 'app-confirmar-canasta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  styles: `:host { display: contents; }`,
  template: `
    <div class="confirmar-vaciar" role="alertdialog" aria-modal="true" [attr.aria-labelledby]="clave() + '-titulo'"
         [attr.aria-describedby]="clave() + '-dicho'" [hidden]="!abierta()" (keydown)="alTeclear($event)" (click)="alTocarFondo($event)">
      <div class="confirmar-vaciar-hoja">
        <span class="confirmar-vaciar-dibujo" aria-hidden="true"><app-icono nombre="basurero" clase="card-icono" grosor="1.4" /></span>
        <h3 [id]="clave() + '-titulo'">{{ titulo() }}</h3>
        <p [id]="clave() + '-dicho'">{{ dicho() }} Tendrás unos segundos para deshacerlo.</p>
        <button #cancelar [class]="'button button-yellow ' + claseNo()" type="button" (click)="no.emit()">Cancelar</button>
        <button [class]="'button button-otro ' + claseSi()" type="button" (click)="si.emit()">{{ textoSi() }}</button>
      </div>
    </div>
  `,
})
export class ConfirmarCanasta {
  readonly clave = input.required<string>();
  readonly abierta = input(false);
  readonly titulo = input.required<string>();
  readonly dicho = input.required<string>();
  readonly textoSi = input.required<string>();
  readonly claseSi = input('');
  readonly claseNo = input('');
  readonly si = output<void>();
  readonly no = output<void>();
  private readonly cancelar = viewChild.required<ElementRef<HTMLElement>>('cancelar');

  enfocar(): void { this.cancelar().nativeElement.focus(); }

  protected alTeclear(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.stopPropagation(); // que no llegue a cerrar la canasta
    this.no.emit();
  }

  protected alTocarFondo(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.no.emit();
  }
}

// "Inicia sesión para pagar", como frontend/src/pedido/PideCuenta.jsx: sale
// al pulsar "Ir a pagar" sin una cuenta con el correo verificado. Sus dos
// botones llevan a la cuenta recordando que se venía de pagar. (La cuenta
// llega en el paso 6; hasta entonces esas dos direcciones dan la 404.)
@Component({
  selector: 'app-pide-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  styles: `:host { display: contents; }`,
  template: `
    <div class="pide-cuenta" role="alertdialog" aria-modal="true" aria-labelledby="pide-cuenta-titulo"
         aria-describedby="pide-cuenta-dicho" [hidden]="!pide()" (keydown)="alTeclear($event)" (click)="alTocarFondo($event)">
      <div class="pide-cuenta-hoja">
        <span class="pide-cuenta-dibujo" aria-hidden="true"><app-icono nombre="persona" clase="" grosor="1.5" /></span>
        <h3 id="pide-cuenta-titulo">Inicia sesión para pagar</h3>
        <p id="pide-cuenta-dicho">
          El comprobante del pedido te llega al correo, así que necesitas una cuenta con el correo
          verificado. <strong>Tu canasta se queda tal como está.</strong>
        </p>
        <!-- Quien llega aquí casi nunca tiene cuenta: la puerta grande es crearla. -->
        <button #principal class="button button-yellow pide-cuenta-principal" type="button" [attr.data-va]="tiene() ? 'entrar' : 'crear'"
                (click)="ir(tiene() ? 'entrar' : 'crear')">{{ tiene() ? 'Iniciar sesión' : 'Crear una cuenta' }}</button>
        <button class="button button-otro pide-cuenta-otra" type="button" [attr.data-va]="tiene() ? 'crear' : 'entrar'"
                (click)="ir(tiene() ? 'crear' : 'entrar')">{{ tiene() ? 'No tengo cuenta, crear una' : 'Ya tengo cuenta, iniciar sesión' }}</button>
        <button class="pide-cuenta-volver" type="button" (click)="volver.emit()">Seguir viendo la canasta</button>
      </div>
    </div>
  `,
})
export class PideCuenta {
  readonly pide = input<{ tiene: boolean } | null>(null);
  readonly volver = output<void>();
  private readonly canasta = inject(CanastaService);
  private readonly router = inject(Router);
  private readonly principal = viewChild.required<ElementRef<HTMLElement>>('principal');

  protected tiene(): boolean { return !!this.pide()?.tiene; }

  enfocar(): void { this.principal().nativeElement.focus(); }

  protected ir(paso: 'entrar' | 'crear'): void {
    this.canasta.cerrar(false);
    this.router.navigate(['/cuenta', paso], { state: { pagar: true } });
  }

  protected alTeclear(e: KeyboardEvent): void {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    this.volver.emit();
  }

  protected alTocarFondo(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.volver.emit();
  }
}
