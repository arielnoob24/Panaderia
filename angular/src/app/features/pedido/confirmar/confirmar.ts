import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { guardarPedido } from '../../../core/almacenamiento/historial';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { dinero, idDe } from '../../../core/catalogo/producto';
import { buzonListo, enviarCorreo } from '../../../core/correo';
import { horarioDeHoy, textoRetiro } from '../../../core/horario';
import {
  CAMPOS_FACTURA, CAMPOS_TARJETA, ENVIO, TARJETA_VACIA, Tarjeta, armarRecibo, asuntoComprobante, avisoAprobado,
  avisoFactura, avisoTarjeta, cuerpoComprobante, fallosFactura, fallosTarjeta, grupos4, mmaa, reciboParaGuardar,
  reformatear, sumasDe, textoBotonPagar, textoEfectivo, textoEnvio, tresCifras,
} from '../../../core/pedido/cobro';
import { Entrega, Factura, ParLinea, productos } from '../../../core/pedido/pedido';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { PedidosService } from '../../../core/pedido/pedidos.service';
import { limpiarLinea, limpiarTexto } from '../../../shared/formularios/validadores';
import { CanastaService } from '../../store/canasta/canasta.service';
import { CabezaPedido } from '../comun/cabeza-pedido';
import { CampoPago } from '../comun/campo-pago';

// ---- /confirmar: confirmar el pedido y pagar ------------------------------------------
// Como FormularioPedido.jsx de React (y ElegirEntrega, ElegirPago,
// DatosFactura y ResumenPedido): a la izquierda cómo se recibe, cómo se paga
// y a nombre de quién va la factura; a la derecha el resumen con el botón.
// Las reglas vienen de core/pedido/cobro.ts. Al confirmar se revisa en el
// orden en que se ve (dirección, factura y tarjeta) y el foco va al primer
// campo que falla. Los errores salen al dejar el campo o al intentar confirmar.
//
// El cobro se simula: 1,5 s "procesando" y se aprueba. Entonces el pedido se
// registra por la API (POST /pedidos), que pone el número, los precios y el
// total; si no se puede, no hay pedido: se dice por qué junto al botón y la
// canasta queda como estaba. La tarjeta vive solo en este componente: no se
// guarda y desaparece al salir. A la base solo van sus cuatro últimos dígitos.
const MAPA = 'https://www.google.com/maps/dir/?api=1&destination=-1.004033,-77.812690';
const ESPERA_COBRO = 1500;
// Cómo se escribe cada campo de la tarjeta mientras se teclea.
const FORMAS: Partial<Record<keyof Tarjeta, (d: string) => string>> = { numero: grupos4, vence: mmaa, cvv: tresCifras };
// Enter recorre los campos en el orden en que se ven; del último lleva al
// botón de confirmar, sin pulsarlo: un Enter de más no basta para pedir.
const ORDEN = ['canasta-dir', 'canasta-piso', 'canasta-ref', 'pago-numero', 'pago-vence', 'pago-cvv', 'pago-titular',
  'factura-nombre', 'factura-ident', 'factura-correo', 'factura-dir'];

@Component({
  selector: 'app-confirmar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CabezaPedido, CampoPago],
  templateUrl: './confirmar.html',
})
export class Confirmar {
  protected readonly pedido = inject(PedidoService);
  protected readonly auth = inject(AuthService);
  private readonly pedidos = inject(PedidosService);
  private readonly canasta = inject(CanastaService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  protected readonly dinero = dinero;
  protected readonly productos = productos;
  protected readonly textoEnvio = textoEnvio;
  protected readonly envio = ENVIO;
  protected readonly mapa = MAPA;
  protected readonly retiro = textoRetiro(horarioDeHoy());
  // Lo escrito antes, para empezar con ello. Los campos de texto no se
  // reescriben mientras se teclea: lo guardado va recortado.
  protected readonly inicial = { entrega: this.pedido.entrega(), factura: this.pedido.factura() };

  // Empieza en la forma de pago preferida de la cuenta.
  protected readonly metodo = signal<'efectivo' | 'tarjeta'>(this.auth.cuenta()?.metodo ?? 'efectivo');
  protected readonly tarjeta = signal<Tarjeta>({ ...TARJETA_VACIA });
  private readonly tocadosT = signal(new Set<keyof Tarjeta>());
  private readonly intentadoT = signal(false);
  private readonly tocadosF = signal(new Set<keyof Factura>());
  private readonly intentadoF = signal(false);
  protected readonly avisoDir = signal(false);
  protected readonly errorPago = signal('');
  protected readonly procesando = signal(false);

  protected readonly domicilio = computed(() => this.pedido.entrega().modo === 'domicilio');
  protected readonly sumas = computed(() => sumasDe(this.pedido.lineas().map(([, l]) => l), this.pedido.entrega().modo));
  protected readonly vacia = computed(() => this.pedido.lineas().length === 0);
  protected readonly textoPagar = computed(() => textoBotonPagar(this.metodo(), this.sumas().total, this.vacia()));
  protected readonly efectivo = computed(() => textoEfectivo(this.pedido.entrega().modo));

  // Solo se enseña el error de un campo ya tocado, o de todos si ya se
  // intentó confirmar: avisar antes de escribir nada no ayuda a nadie.
  protected readonly erroresT = computed(() => {
    const f = fallosTarjeta(this.tarjeta());
    return (c: keyof Tarjeta) => (this.intentadoT() || this.tocadosT().has(c) ? f[c] ?? '' : '');
  });
  protected readonly erroresF = computed(() => {
    const f = fallosFactura(this.pedido.factura());
    return (c: keyof Factura) => (this.intentadoF() || this.tocadosF().has(c) ? f[c] ?? '' : '');
  });

  private readonly cabeza = viewChild.required(CabezaPedido);
  private readonly pagar = viewChild.required<ElementRef<HTMLButtonElement>>('pagar');
  private reloj = 0;
  // La clave del intento de pagar: se repite hasta que uno salga bien, para
  // que un reintento no haga dos pedidos.
  private claveEnvio: string | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => window.clearTimeout(this.reloj));
  }

  private enfocar(id: string): void {
    document.getElementById(id)?.focus();
  }

  // ---- La entrega ----
  protected alModo(modo: Entrega['modo']): void {
    this.pedido.hacer({ tipo: 'entrega', campo: 'modo', valor: modo });
    this.avisoDir.set(false);
    if (modo === 'domicilio') setTimeout(() => this.enfocar('canasta-dir'));
  }

  protected alCampoEntrega(campo: keyof Entrega, e: Event, tope: number): void {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement;
    const valor = campo === 'notas' ? limpiarTexto(el.value, tope) : limpiarLinea(el.value, tope);
    this.pedido.hacer({ tipo: 'entrega', campo, valor });
    if (campo === 'direccion' && valor) this.avisoDir.set(false);
  }

  protected alDejarDir(): void {
    if (this.domicilio() && !this.pedido.entrega().direccion) this.avisoDir.set(true);
  }

  // ---- El pago ----
  protected alMetodo(m: 'efectivo' | 'tarjeta'): void {
    this.metodo.set(m);
    this.errorPago.set('');
  }

  // Lo tecleado se reescribe con su forma y el cursor vuelve a su sitio.
  protected alTarjeta(clave: keyof Tarjeta, campo: HTMLInputElement): void {
    let valor = campo.value;
    const forma = FORMAS[clave];
    if (forma) {
      const nuevo = reformatear(campo.value, campo.selectionStart, forma);
      valor = nuevo.valor;
      campo.value = valor;
      if (campo === document.activeElement) campo.setSelectionRange(nuevo.cursor, nuevo.cursor);
    }
    this.tarjeta.update((t) => ({ ...t, [clave]: valor }));
  }

  protected tocarT(clave: keyof Tarjeta): void {
    if (!this.tocadosT().has(clave)) this.tocadosT.update((t) => new Set(t).add(clave));
  }

  // ---- La factura ----
  // Al cambiar de opción se dejan de avisar errores de campos que ya no se
  // piden, pero lo escrito se queda.
  protected alAOtro(aOtro: boolean): void {
    this.pedido.hacer({ tipo: 'factura', campo: 'aOtro', valor: aOtro });
    this.errorPago.set('');
    this.intentadoF.set(false);
    this.tocadosF.set(new Set());
    if (aOtro) setTimeout(() => this.enfocar('factura-nombre'));
  }

  protected alCampoFactura(campo: keyof Factura, el: HTMLInputElement, tope: number): void {
    let valor = limpiarLinea(el.value, tope);
    // La cédula solo admite cifras.
    if (campo === 'ident') {
      valor = el.value.replace(/\D/g, '').slice(0, 13);
      if (el.value !== valor) el.value = valor;
    }
    this.pedido.hacer({ tipo: 'factura', campo, valor });
  }

  protected tocarF(clave: keyof Factura): void {
    if (!this.tocadosF().has(clave)) this.tocadosF.update((t) => new Set(t).add(clave));
  }

  protected alTeclear(e: KeyboardEvent): void {
    const el = e.target as HTMLElement;
    if (e.key !== 'Enter' || e.isComposing || el.tagName === 'TEXTAREA') return;
    const i = ORDEN.indexOf(el.id);
    if (i < 0) return;
    e.preventDefault();
    const siguiente = ORDEN.slice(i + 1).map((id) => document.getElementById(id))
      .find((c): c is HTMLElement => !!c && !c.closest('[hidden]'));
    (siguiente ?? this.pagar().nativeElement).focus();
  }

  protected editarCanasta(): void {
    this.canasta.abrir();
  }

  // ---- Confirmar ----
  protected alPagar(): void {
    if (this.procesando() || this.vacia()) return;
    // Sin dirección no se puede llevar nada.
    if (this.domicilio() && !this.pedido.entrega().direccion) {
      this.avisoDir.set(true);
      this.enfocar('canasta-dir');
      return;
    }
    // La factura antes que la tarjeta porque está más arriba.
    const fallosF = fallosFactura(this.pedido.factura());
    const faltaF = CAMPOS_FACTURA.map(([c]) => c).filter((c) => fallosF[c]);
    if (faltaF.length) {
      this.intentadoF.set(true);
      this.errorPago.set(avisoFactura(faltaF));
      this.enfocar(faltaF[0] === 'nombre' ? 'factura-nombre' : 'factura-ident');
      return;
    }
    if (this.metodo() === 'tarjeta') {
      const fallosT = fallosTarjeta(this.tarjeta());
      const faltaT = CAMPOS_TARJETA.map(([c]) => c).filter((c) => fallosT[c]);
      if (faltaT.length) {
        this.intentadoT.set(true);
        this.errorPago.set(avisoTarjeta(faltaT));
        this.enfocar(`pago-${faltaT[0]}`);
        return;
      }
    }
    this.errorPago.set('');
    this.procesando.set(true);
    // El botón se desactiva y el foco se iría con él: va al título.
    this.cabeza().enfocar();
    this.avisos.avisar('Procesando el pago…');
    this.reloj = window.setTimeout(() => void this.aprobar(), ESPERA_COBRO);
  }

  // Se aprueba con lo que haya al terminar el segundo y medio.
  private async aprobar(): Promise<void> {
    const lineas = this.pedido.lineas();
    const entrega = this.pedido.entrega();
    const factura = this.pedido.factura();
    const metodo = this.metodo();
    const numeroTarjeta = this.tarjeta().numero;
    const cuenta = this.auth.cuenta();
    if (!lineas.length || !cuenta) { this.procesando.set(false); return; }
    this.claveEnvio ??= globalThis.crypto?.randomUUID?.() ?? null;
    const r = await this.pedidos.registrar({ lineas, entrega, factura, metodo, numeroTarjeta, clave: this.claveEnvio });
    if ('error' in r) {
      this.procesando.set(false);
      this.errorPago.set(r.error);
      setTimeout(() => this.pagar().nativeElement.focus());
      this.avisos.avisar(r.error);
      return;
    }
    this.claveEnvio = null;
    // El recibo con lo que dijo la base: su número, su fecha y sus precios.
    const { pedido } = r;
    const recibo = armarRecibo({
      lineas: pedido.lineas.map((l): ParLinea => [idDe(l.nombre), l]),
      entrega, factura, sesion: cuenta, metodo, numeroTarjeta, numero: pedido.numero, fecha: new Date(pedido.fecha),
    });
    // También en este navegador, antes de vaciar nada. guardarPedido no lanza.
    void guardarPedido(reciboParaGuardar(recibo));
    const conCorreo = buzonListo();
    this.pedido.cumplir({ ...recibo, envioCorreo: conCorreo ? 'enviando' : 'simulado' });
    // El comprobante no espera al correo: el renglón del envío se corrige
    // cuando responde. enviarCorreo no lanza.
    if (conCorreo) {
      void enviarCorreo(recibo.correo, recibo.nombre, asuntoComprobante(recibo), cuerpoComprobante(recibo))
        .then((bien) => this.pedido.anotarCorreo(recibo.numero, bien ? 'enviado' : 'fallo'));
    }
    // replace: Atrás no puede volver al pago de un pedido ya hecho.
    void this.router.navigateByUrl('/comprobante', { replaceUrl: true });
    this.avisos.avisar(avisoAprobado(recibo.numero));
  }
}
