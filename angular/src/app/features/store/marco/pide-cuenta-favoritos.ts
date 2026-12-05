import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { FavoritosService } from '../../../core/cuenta/favoritos.service';
import { Icono } from '../../../shared/icono/icono';
import { apagarDetras, cercarTab } from '../canasta/foco';

// ---- "Inicia sesión para guardar favoritos" ------------------------------------------
// Como frontend/src/catalogo/PideCuentaFavoritos.jsx: la hoja que sube al
// tocar el corazón sin sesión. La misma hoja que la de pagar, pero sobre la
// página entera. Escape, tocar lo oscuro o "Ahora no" la cierran y el foco
// vuelve al corazón que se tocó. Mientras está abierta, lo de detrás queda inert.
@Component({
  selector: 'app-pide-cuenta-favoritos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icono],
  styles: `:host { display: contents; }`,
  template: `
    <div #caja class="pide-cuenta pide-cuenta-fija" role="alertdialog" aria-modal="true" aria-labelledby="pide-favoritos-titulo"
         aria-describedby="pide-favoritos-dicho" [hidden]="!favoritos.pide()" (click)="alTocarFondo($event)" (keydown)="alTeclear($event)">
      <div class="pide-cuenta-hoja">
        <span class="pide-cuenta-dibujo" aria-hidden="true"><app-icono nombre="corazon" clase="ico-corazon" /></span>
        <h3 id="pide-favoritos-titulo">Inicia sesión para guardar favoritos</h3>
        <p id="pide-favoritos-dicho">Tus favoritos se guardan en tu cuenta, para que los tengas a mano la próxima vez.</p>
        <button #principal class="button button-yellow pide-cuenta-principal" type="button" (click)="ir(auth.hayCuenta() ? 'entrar' : 'crear')">
          {{ auth.hayCuenta() ? 'Iniciar sesión' : 'Crear una cuenta' }}
        </button>
        <button class="button button-otro pide-cuenta-otra" type="button" (click)="ir(auth.hayCuenta() ? 'crear' : 'entrar')">
          {{ auth.hayCuenta() ? 'No tengo cuenta, crear una' : 'Ya tengo cuenta, iniciar sesión' }}
        </button>
        <button class="pide-cuenta-volver" type="button" (click)="cerrar()">Ahora no</button>
      </div>
    </div>
  `,
})
export class PideCuentaFavoritos {
  protected readonly favoritos = inject(FavoritosService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly principal = viewChild.required<ElementRef<HTMLElement>>('principal');
  private origen: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const pide = this.favoritos.pide();
      untracked(() => {
        const caja = this.caja().nativeElement;
        if (pide) {
          this.origen = pide.origen;
          apagarDetras(caja, true);
          requestAnimationFrame(() => this.principal().nativeElement.focus());
          return;
        }
        // Se enciende antes de devolver el foco: a lo apagado no se le puede dar.
        apagarDetras(caja, false);
        this.origen?.focus();
        this.origen = null;
      });
    });
  }

  protected cerrar(): void { this.favoritos.pide.set(null); }

  protected ir(paso: 'entrar' | 'crear'): void {
    this.origen = null;
    this.cerrar();
    void this.router.navigate(['/cuenta', paso]);
  }

  protected alTeclear(e: KeyboardEvent): void {
    if (e.key === 'Escape') { e.stopPropagation(); this.cerrar(); }
    else if (e.key === 'Tab') cercarTab(e, [this.caja().nativeElement]);
  }

  protected alTocarFondo(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.cerrar();
  }
}
