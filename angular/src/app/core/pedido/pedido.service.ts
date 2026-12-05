import { Injectable, computed, inject, signal } from '@angular/core';
import { StorageService } from '../almacenamiento/storage.service';
import { Recibo } from './cobro';
import {
  Accion, CLAVE_PEDIDO, EstadoPedido, leerPedidoGuardado, pedidoParaGuardar, reductor, subtotal, unidades,
} from './pedido';

// ---- El pedido, para toda la tienda ----------------------------------------
// Como frontend/src/estado/PedidoProvider.jsx: arranca con lo guardado en
// localStorage y lo vuelve a guardar cada vez que cambia algo que cuenta
// (las líneas, la entrega o la factura).
//
// "hacer" aplica una acción y devuelve el estado en que queda: así los
// avisos ("3 productos en la canasta") ya cuentan lo que se acaba de hacer.
const CLAVE_RECIBO = 'eltradicional-recibo';

@Injectable({ providedIn: 'root' })
export class PedidoService {
  private readonly almacen = inject(StorageService);

  private readonly estado = signal<EstadoPedido>({
    ...leerPedidoGuardado(this.almacen.leer(CLAVE_PEDIDO)),
    borrado: null,
    cambios: 0,
  });

  readonly lineas = computed(() => this.estado().lineas);
  readonly borrado = computed(() => this.estado().borrado);
  readonly entrega = computed(() => this.estado().entrega);
  readonly factura = computed(() => this.estado().factura);
  readonly unidades = computed(() => unidades(this.lineas()));
  readonly subtotal = computed(() => subtotal(this.lineas()));
  // Cuándo se guardó por última vez (la cookie), para la nota de la canasta.
  readonly guardadoEn = signal<Date | null>(this.almacen.ultimoGuardado());
  // El recibo del último pedido aprobado, para /comprobante. Va en
  // sessionStorage (como en React) para que recargar el comprobante no lo
  // pierda; solo se lee si la página se abre en el comprobante.
  readonly recibo = signal<Recibo | null>(
    location.pathname.endsWith('/comprobante') ? this.almacen.leerPestana<Recibo>(CLAVE_RECIBO) : null,
  );

  hacer(accion: Accion): EstadoPedido {
    const antes = this.estado();
    const despues = reductor(antes, accion);
    if (despues === antes) return antes;
    this.estado.set(despues);
    // Solo se guarda lo que cambió de verdad; "olvidar" no cuenta.
    if (despues.cambios !== antes.cambios) this.guardar(despues);
    return despues;
  }

  // Pedido aprobado: la canasta se vacía, lo guardado se borra con su marca
  // (para que no reaparezca en la próxima visita) y el recibo queda para el
  // comprobante.
  cumplir(recibo: Recibo): void {
    this.hacer({ tipo: 'cumplido' });
    this.almacen.borrar(CLAVE_PEDIDO);
    this.almacen.olvidarGuardado();
    this.guardadoEn.set(null);
    this.ponerRecibo(recibo);
  }

  // Cómo fue el correo del comprobante. Si ya hay otro recibo, no se toca.
  anotarCorreo(numero: string, envioCorreo: Recibo['envioCorreo']): void {
    const r = this.recibo();
    if (r?.numero === numero) this.ponerRecibo({ ...r, envioCorreo });
  }

  // Al salir del comprobante, el recibo se olvida.
  olvidarRecibo(): void {
    this.recibo.set(null);
    this.almacen.borrarPestana(CLAVE_RECIBO);
  }

  private ponerRecibo(r: Recibo): void {
    this.recibo.set(r);
    this.almacen.guardarPestana(CLAVE_RECIBO, r);
  }

  private guardar(estado: EstadoPedido): void {
    const cuando = this.almacen.marcarGuardado();
    // En ventana privada no se puede guardar: el pedido sigue vivo en memoria.
    this.almacen.guardar(CLAVE_PEDIDO, pedidoParaGuardar(estado, cuando));
    this.guardadoEn.set(cuando);
  }
}
