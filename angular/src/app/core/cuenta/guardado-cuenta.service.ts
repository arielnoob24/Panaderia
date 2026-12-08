import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { pedirApi } from '../api';
import { AuthService } from '../auth/auth.service';
import { AvisosService } from '../avisos.service';
import { CatalogoService } from '../catalogo/catalogo.service';
import { pedirOtraVez } from '../pedido/pedir-otra-vez';
import { PedidoService } from '../pedido/pedido.service';
import { CanastaFijaService } from './canasta-fija.service';
import { FavoritosService } from './favoritos.service';
import { Guardado, alEntrar, canastaParaCuenta, fijaParaCuenta, leerGuardado } from './guardado-cuenta';

// ---- La canasta, la predeterminada y los favoritos, también en la cuenta ----------
// Siguen guardados en este navegador (sin red, todo sigue igual), y con la
// sesión abierta se copian en la cuenta: en otro equipo, al entrar, están.
// - Al entrar se juntan los dos lados (alEntrar, en guardado-cuenta.ts).
// - Después, cada cambio se manda a la cuenta al rato (1,2 s), y solo lo que
//   cambió. Si falla, queda en este navegador y se vuelve a intentar con el
//   siguiente cambio.
const ESPERA = 1200;
type Parte = keyof Guardado;

@Injectable({ providedIn: 'root' })
export class GuardadoCuentaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly favoritos = inject(FavoritosService);
  private readonly fija = inject(CanastaFijaService);
  private readonly pedido = inject(PedidoService);
  private readonly catalogo = inject(CatalogoService);
  private readonly avisos = inject(AvisosService);

  private readonly correo = computed(() => (this.auth.dentro() ? this.auth.cuenta()?.correo ?? '' : ''));
  // La cuenta con la que ya se juntó lo de aquí ('' mientras no): hasta
  // entonces no se manda nada, para no pisar lo que la cuenta tenía.
  private readonly juntada = signal('');
  // Lo último que la cuenta tiene de cada parte, en JSON.
  private enCuenta: Record<Parte, string> = { canasta: '', predeterminada: '', favoritos: '' };
  private porMandar: Partial<Guardado> = {};
  private reloj: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const correo = this.correo();
      untracked(() => {
        if (!correo) this.olvidar();
        else if (correo !== this.juntada()) void this.juntar(correo);
      });
    });
    effect(() => this.mandarLuego('canasta', canastaParaCuenta(this.pedido.lineas())));
    effect(() => this.mandarLuego('predeterminada', fijaParaCuenta(this.fija.lineas())));
    effect(() => this.mandarLuego('favoritos', this.favoritos.lista()));
  }

  private async juntar(correo: string): Promise<void> {
    let cuenta: Guardado;
    try {
      cuenta = leerGuardado(await pedirApi(this.http, '/cuenta/guardado'));
    } catch {
      return; // Sin red o sin la ruta: todo sigue en este navegador.
    }
    if (this.correo() !== correo) return;
    const r = alEntrar(cuenta, { canasta: this.pedido.lineas(), fija: this.fija.lineas(), favoritos: this.favoritos.lista() });
    this.favoritos.poner(r.favoritos);
    this.fija.poner(r.fija);
    if (r.traerCanasta) {
      // Con el precio de hoy y solo lo que sigue a la venta, como "pedir otra vez".
      await this.catalogo.cargar();
      const traida = pedirOtraVez({ lineas: cuenta.canasta }, this.catalogo.productos(), this.pedido.lineas());
      if (traida.lineas.length) {
        this.pedido.hacer({ tipo: 'sumar', lineas: traida.lineas });
        this.avisos.avisar(`Trajimos la canasta que tenías en tu cuenta. ${traida.aviso}`);
      }
    }
    this.enCuenta = {
      canasta: JSON.stringify(cuenta.canasta),
      predeterminada: JSON.stringify(cuenta.predeterminada),
      favoritos: JSON.stringify(cuenta.favoritos),
    };
    this.juntada.set(correo); // Desde aquí, los efectos mandan lo que difiera.
  }

  private mandarLuego<P extends Parte>(parte: P, valor: Guardado[P]): void {
    if (!this.juntada()) return;
    const json = JSON.stringify(valor);
    if (json === this.enCuenta[parte]) {
      delete this.porMandar[parte];
      return;
    }
    this.porMandar[parte] = valor;
    clearTimeout(this.reloj);
    this.reloj = setTimeout(() => void this.mandar(), ESPERA);
  }

  private async mandar(): Promise<void> {
    const cuerpo = this.porMandar;
    this.porMandar = {};
    if (!Object.keys(cuerpo).length || !this.juntada()) return;
    try {
      await pedirApi(this.http, '/cuenta/guardado', { metodo: 'PUT', cuerpo });
      for (const [parte, valor] of Object.entries(cuerpo)) this.enCuenta[parte as Parte] = JSON.stringify(valor);
    } catch {
      // Queda en este navegador; el próximo cambio lo vuelve a intentar.
    }
  }

  private olvidar(): void {
    clearTimeout(this.reloj);
    this.porMandar = {};
    this.juntada.set('');
    this.enCuenta = { canasta: '', predeterminada: '', favoritos: '' };
  }
}
