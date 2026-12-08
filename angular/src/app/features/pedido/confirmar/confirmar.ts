import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { guardarPedido } from '../../../core/almacenamiento/historial';
import { AuthService } from '../../../core/auth/auth.service';
import { AvisosService } from '../../../core/avisos.service';
import { dinero, idDe } from '../../../core/catalogo/producto';
import { buzonListo, enviarCorreo } from '../../../core/correo';
import { horarioDeHoy, textoRetiro } from '../../../core/horario';
import {
  CAMPOS_FACTURA, CAMPOS_TARJETA, ENVIO, armarRecibo, asuntoComprobante, avisoAprobado,
  avisoFactura, avisoTarjeta, cuerpoComprobante, fallosFactura, reciboParaGuardar,
  reformatear, sumasDe, textoBotonPagar, textoEfectivo, textoEnvio,
} from '../../../core/pedido/cobro';
import { Tarjeta, grupos4, largoCvv, marcaDe, mmaa } from '../../../core/pedido/tarjeta';
import { grupoTarjeta } from '../../../shared/formularios/tarjeta';
import { Entrega, Factura, ParLinea, productos } from '../../../core/pedido/pedido';
import { CatalogoService } from '../../../core/catalogo/catalogo.service';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { PedidosService } from '../../../core/pedido/pedidos.service';
import { limpiarLinea, limpiarTexto, regla, textoDe } from '../../../shared/formularios/validadores';
import { CanastaService } from '../../store/canasta/canasta.service';
import { CabezaPedido } from '../comun/cabeza-pedido';
import { CampoPago } from '../comun/campo-pago';

// ---- /confirmar: confirmar el pedido y pagar ------------------------------------------
// Como FormularioPedido.jsx de React (y ElegirEntrega, ElegirPago,
// DatosFactura y ResumenPedido): a la izquierda cómo se recibe, cómo se paga
// y a nombre de quién va la factura; a la derecha el resumen con el botón.
// Las reglas vienen de core/pedido/cobro.ts, puestas como validadores de un
// formulario reactivo (un FormGroup por bloque). Lo que no se pide (la
// dirección al retirar, la tarjeta al pagar en efectivo, la factura a mi
// nombre) se deshabilita: un control deshabilitado no se valida. Al confirmar se revisa en el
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
// (El CVV se corta en 3 o 4 cifras según la marca: ver alTarjeta.)
const FORMAS: Partial<Record<keyof Tarjeta, (d: string) => string>> = { numero: grupos4, vence: mmaa };
// Enter recorre los campos en el orden en que se ven; del último lleva al
// botón de confirmar, sin pulsarlo: un Enter de más no basta para pedir.
const ORDEN = ['canasta-dir', 'canasta-piso', 'canasta-ref', 'pago-numero', 'pago-vence', 'pago-cvv', 'pago-titular',
  'factura-nombre', 'factura-ident', 'factura-correo', 'factura-dir'];

// Cada campo con la regla de cobro.ts que le toca (las reglas miran el bloque
// entero; aquí se les da solo este campo y se toma su texto).
const deFactura = (c: keyof Factura) =>
  regla((v) => fallosFactura({ aOtro: true, nombre: '', ident: '', correo: '', direccion: '', [c]: v })[c] ?? '');
const texto = (valor: string, validador?: ReturnType<typeof regla>) =>
  new FormControl(valor, { nonNullable: true, validators: validador ?? [] });
const TOPES: Record<'direccion' | 'piso' | 'referencia' | 'notas', number> = { direccion: 80, piso: 60, referencia: 80, notas: 250 };

@Component({
  selector: 'app-confirmar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CabezaPedido, CampoPago, ReactiveFormsModule],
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
  // reescriben mientras se teclea: lo que se guarda va limpio (sin espacios
  // de más ni caracteres de control) y con su tope.
  private readonly antes = { entrega: this.pedido.entrega(), factura: this.pedido.factura() };
  protected readonly form = new FormGroup({
    entrega: new FormGroup({
      modo: new FormControl<Entrega['modo']>(this.antes.entrega.modo, { nonNullable: true }),
      direccion: texto(this.antes.entrega.direccion, regla((v) => (v ? '' : 'Escribe la dirección para poder llevarlo.'))),
      piso: texto(this.antes.entrega.piso),
      referencia: texto(this.antes.entrega.referencia),
      notas: texto(this.antes.entrega.notas),
    }),
    // Empieza en la forma de pago preferida de la cuenta.
    metodo: new FormControl<'efectivo' | 'tarjeta'>(this.auth.cuenta()?.metodo ?? 'efectivo', { nonNullable: true }),
    // La tarjeta vive solo aquí: no va al PedidoService ni a ningún almacén.
    // Sus validadores (Luhn, marca, largo, vencimiento, CVV) en shared/formularios/tarjeta.ts.
    tarjeta: grupoTarjeta(),
    factura: new FormGroup({
      aOtro: new FormControl(this.antes.factura.aOtro, { nonNullable: true }),
      nombre: texto(this.antes.factura.nombre, deFactura('nombre')),
      ident: texto(this.antes.factura.ident, deFactura('ident')),
      correo: texto(this.antes.factura.correo, deFactura('correo')),
      direccion: texto(this.antes.factura.direccion),
    }),
  });
  // Atajos para la plantilla.
  protected readonly e = this.form.controls.entrega.controls;
  protected readonly t = this.form.controls.tarjeta.controls;
  protected readonly f = this.form.controls.factura.controls;

  // Lo escrito, como señal: las cuentas y los errores se recalculan con ello.
  private readonly valores = signal(this.form.getRawValue());
  protected readonly metodo = computed(() => this.valores().metodo);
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
  // La marca se ve junto al número en cuanto los primeros dígitos la dicen.
  protected readonly marca = computed(() => marcaDe(this.valores().tarjeta?.numero ?? ''));
  protected readonly largoCvv = computed(() => largoCvv(this.valores().tarjeta?.numero ?? ''));
  // Con tarjeta, el botón de pagar se apaga mientras algún campo falle, y
  // debajo se dice cuáles faltan (el botón apagado no explica nada solo).
  protected readonly faltaTarjeta = computed(() => {
    this.valores();
    if (this.metodo() !== 'tarjeta') return '';
    const falta = CAMPOS_TARJETA.map(([c]) => c).filter((c) => this.t[c].invalid);
    if (!falta.length) return '';
    const aviso = avisoTarjeta(falta); // "Revisa el número y el CVV de la tarjeta."
    return `Para pagar, ${aviso[0].toLowerCase()}${aviso.slice(1)}`;
  });
  // Con el catálogo del respaldo no se sabe qué queda: no se deja pagar.
  private readonly catalogo = inject(CatalogoService);
  // La factura a nombre de otra persona, igual que la tarjeta: mientras
  // falte algo, el botón se apaga y se dice qué.
  protected readonly faltaFactura = computed(() => {
    this.valores();
    const falta = CAMPOS_FACTURA.map(([c]) => c).filter((c) => this.f[c].enabled && this.f[c].invalid);
    if (!falta.length) return '';
    const aviso = avisoFactura(falta); // "Para la factura, revisa el nombre."
    return `Para pagar, completa la factura: ${aviso.replace(/^Para la factura, /, '')}`;
  });
  protected readonly faltaParaPagar = computed(() => (this.catalogo.origen() === 'respaldo'
    ? 'Para pagar hace falta la conexión con el catálogo: vuelve a intentarlo en un momento.'
    : this.faltaFactura() || this.faltaTarjeta()));

  // Solo se enseña el error de un campo ya tocado, o de todos si ya se
  // intentó confirmar: avisar antes de escribir nada no ayuda a nadie.
  // El texto sale del validador del control (textoDe).
  protected readonly erroresT = computed(() => {
    this.valores();
    return (c: keyof Tarjeta) => (this.intentadoT() || this.tocadosT().has(c) ? textoDe(this.t[c]) : '');
  });
  protected readonly erroresF = computed(() => {
    this.valores();
    return (c: 'nombre' | 'ident' | 'correo') => (this.intentadoF() || this.tocadosF().has(c) ? textoDe(this.f[c]) : '');
  });

  private readonly cabeza = viewChild.required(CabezaPedido);
  private readonly pagar = viewChild.required<ElementRef<HTMLButtonElement>>('pagar');
  private reloj = 0;
  // La clave del intento de pagar: se repite hasta que uno salga bien, para
  // que un reintento no haga dos pedidos.
  private claveEnvio: string | null = null;

  constructor() {
    const destruir = inject(DestroyRef);
    // Si la tienda quedó con el respaldo, se prueba otra vez la API al llegar.
    void this.catalogo.reintentar();
    destruir.onDestroy(() => window.clearTimeout(this.reloj));
    // Las suscripciones se cierran solas al salir de la vista.
    const hasta = <T>() => takeUntilDestroyed<T>(destruir);
    this.form.valueChanges.pipe(hasta()).subscribe(() => this.valores.set(this.form.getRawValue()));
    this.habilitar();

    // La entrega y la factura se guardan en el pedido (limpias) al teclear.
    const { modo, ...detalle } = this.e;
    modo.valueChanges.pipe(hasta()).subscribe((m) => this.alModo(m));
    for (const [campo, control] of Object.entries(detalle) as [keyof typeof TOPES, FormControl<string>][]) {
      control.valueChanges.pipe(hasta()).subscribe((v) => {
        const valor = campo === 'notas' ? limpiarTexto(v, TOPES[campo]) : limpiarLinea(v, TOPES[campo]);
        this.pedido.hacer({ tipo: 'entrega', campo, valor });
        if (campo === 'direccion' && valor) this.avisoDir.set(false);
      });
    }
    this.form.controls.metodo.valueChanges.pipe(hasta()).subscribe(() => {
      this.errorPago.set('');
      this.habilitar();
    });
    const { aOtro, ...datos } = this.f;
    aOtro.valueChanges.pipe(hasta()).subscribe((v) => this.alAOtro(v));
    const topesF = { nombre: 80, ident: 13, correo: 120, direccion: 160 };
    for (const [campo, control] of Object.entries(datos) as [keyof typeof topesF, FormControl<string>][]) {
      control.valueChanges.pipe(hasta()).subscribe((v) => {
        // La cédula solo admite cifras: lo demás se quita de la entrada.
        if (campo === 'ident' && /\D/.test(v)) { control.setValue(v.replace(/\D/g, '').slice(0, 13)); return; }
        this.pedido.hacer({ tipo: 'factura', campo, valor: limpiarLinea(v, topesF[campo]) });
      });
    }
  }

  // Lo que no se pide se deshabilita (y deja de validarse).
  private habilitar(): void {
    const quieto = { emitEvent: false };
    const { modo, direccion, piso, referencia, notas } = this.e;
    for (const c of [direccion, piso, referencia, notas]) {
      if (modo.value === 'domicilio') c.enable(quieto); else c.disable(quieto);
    }
    const tarjeta = this.form.controls.tarjeta;
    if (this.form.controls.metodo.value === 'tarjeta') tarjeta.enable(quieto); else tarjeta.disable(quieto);
    for (const c of [this.f.nombre, this.f.ident, this.f.correo, this.f.direccion]) {
      if (this.f.aOtro.value) c.enable(quieto); else c.disable(quieto);
    }
  }

  private enfocar(id: string): void {
    document.getElementById(id)?.focus();
  }

  // ---- La entrega ----
  private alModo(modo: Entrega['modo']): void {
    this.pedido.hacer({ tipo: 'entrega', campo: 'modo', valor: modo });
    this.avisoDir.set(false);
    this.habilitar();
    if (modo === 'domicilio') setTimeout(() => this.enfocar('canasta-dir'));
  }

  protected alDejarDir(): void {
    if (this.domicilio() && this.e.direccion.invalid) this.avisoDir.set(true);
  }

  // ---- El pago ----
  // Lo tecleado se reescribe con su forma y el cursor vuelve a su sitio.
  // (setValue escribe la entrada; luego se devuelve el cursor.)
  protected alTarjeta(clave: keyof Tarjeta, campo: HTMLInputElement): void {
    const forma = clave === 'cvv' ? (d: string) => d.slice(0, this.largoCvv()) : FORMAS[clave];
    if (!forma) return;
    const nuevo = reformatear(campo.value, campo.selectionStart, forma);
    if (nuevo.valor !== this.t[clave].value) this.t[clave].setValue(nuevo.valor);
    if (campo.value !== nuevo.valor) campo.value = nuevo.valor;
    if (campo === document.activeElement) campo.setSelectionRange(nuevo.cursor, nuevo.cursor);
  }

  protected tocarT(clave: keyof Tarjeta): void {
    if (!this.tocadosT().has(clave)) this.tocadosT.update((t) => new Set(t).add(clave));
  }

  // ---- La factura ----
  // Al cambiar de opción se dejan de avisar errores de campos que ya no se
  // piden, pero lo escrito se queda.
  private alAOtro(aOtro: boolean): void {
    this.pedido.hacer({ tipo: 'factura', campo: 'aOtro', valor: aOtro });
    this.errorPago.set('');
    this.intentadoF.set(false);
    this.tocadosF.set(new Set());
    this.habilitar();
    if (aOtro) setTimeout(() => this.enfocar('factura-nombre'));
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
    this.form.markAllAsTouched();
    // Sin dirección no se puede llevar nada.
    if (this.domicilio() && this.e.direccion.invalid) {
      this.avisoDir.set(true);
      this.enfocar('canasta-dir');
      return;
    }
    // La factura antes que la tarjeta porque está más arriba.
    const faltaF = CAMPOS_FACTURA.map(([c]) => c).filter((c) => this.f[c].invalid);
    if (faltaF.length) {
      this.intentadoF.set(true);
      this.errorPago.set(avisoFactura(faltaF));
      this.enfocar(`factura-${faltaF[0]}`);
      return;
    }
    if (this.metodo() === 'tarjeta') {
      const faltaT = CAMPOS_TARJETA.map(([c]) => c).filter((c) => this.t[c].invalid);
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
    const numeroTarjeta = this.t.numero.value;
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
