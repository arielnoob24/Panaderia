import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { dinero } from '../../../core/catalogo/producto';
import { Recibo, saludoComprobante, textoCorreo, textoEnvio, textoModo } from '../../../core/pedido/cobro';
import { PedidoService } from '../../../core/pedido/pedido.service';
import { CabezaPedido } from '../comun/cabeza-pedido';

// ---- /comprobante: el pedido hecho -----------------------------------------------------
// Como Comprobante.jsx y Recibo.jsx de React: el número (con "Copiar"), lo
// que cuesta, cómo se paga y se recibe, a nombre de quién va la factura, lo
// que se pidió, el correo que se mandó y cómo fue el envío. Todo sale del
// recibo armado al aprobar (core/pedido/cobro.ts), el mismo del correo y del
// historial. Sin recibo, el guard lleva a la portada.

// Sin permiso de portapapeles (o sin HTTPS) queda el camino de siempre.
function copiarAMano(texto: string): boolean {
  const temporal = document.createElement('textarea');
  temporal.value = texto;
  temporal.setAttribute('readonly', '');
  temporal.style.cssText = 'position:fixed;top:-100px;opacity:0';
  document.body.append(temporal);
  temporal.select();
  let hecho: boolean;
  try { hecho = document.execCommand('copy'); } catch { hecho = false; }
  temporal.remove();
  return hecho;
}

@Component({
  selector: 'app-comprobante',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CabezaPedido],
  template: `
    @if (pedido.recibo(); as r) {
      <section id="confirmar" class="checkout section-pad">
        <div class="container">
          <app-cabeza-pedido #cabeza titulo="Pedido confirmado" [paso]="2" />
          <div class="checkout-paso" data-checkout="comprobante">
            <div class="checkout-recibo">
              <div class="recibo-cuerpo">
                <p class="recibo-sello"><span aria-hidden="true">✓</span> Pedido registrado</p>
                <p class="recibo-simulado">El pedido quedó registrado en la panadería. Es una tienda de práctica: no se cobró nada de verdad.</p>
                <dl class="recibo-datos">
                  <div>
                    <dt>Número de pedido</dt>
                    <dd><span class="recibo-numero">{{ r.numero }}</span><button class="recibo-copiar" type="button" (click)="copiar(r)">Copiar</button></dd>
                  </div>
                  <div><dt>Subtotal</dt><dd class="recibo-subtotal">{{ dinero(r.subtotal) }}</dd></div>
                  <div><dt>Envío</dt><dd class="recibo-envio">{{ textoEnvio(r.envio) }}</dd></div>
                  <div><dt>Total</dt><dd class="recibo-total">{{ dinero(r.total) }}</dd></div>
                  <div><dt>Pago</dt><dd class="recibo-metodo">{{ r.detalle }}</dd></div>
                  <div><dt>Entrega</dt><dd class="recibo-modo">{{ textoModo(r.modo) }}</dd></div>
                  <div><dt>Factura</dt><dd class="recibo-factura">{{ r.factura }}</dd></div>
                  <div class="recibo-linea-dir" [hidden]="r.modo !== 'domicilio'"><dt>Dirección</dt><dd class="recibo-direccion">{{ r.direccion }}</dd></div>
                  <div class="recibo-linea-notas" [hidden]="!r.notas"><dt>Indicaciones</dt><dd class="recibo-notas">{{ r.notas }}</dd></div>
                </dl>
                <h2 class="recibo-titulo">Lo que pediste</h2>
                <ul class="recibo-lista">
                  @for (l of r.lineas; track l.id) {
                    <li><span>{{ l.cantidad }} × {{ l.nombre }}</span><span>{{ dinero(l.precio * l.cantidad) }}</span></li>
                  }
                </ul>
              </div>
              <!-- El correo que se mandó, o el que habría llegado. -->
              <div class="codigo-falso recibo-enviado">
                <p class="codigo-falso-de recibo-enviado-de">Correo de El Tradicional · para {{ r.correo }}</p>
                <p class="codigo-falso-texto recibo-enviado-texto">{{ saludo(r) }}</p>
              </div>
              <p class="recibo-simulado recibo-envio-estado" [class.is-bien]="r.envioCorreo === 'enviado'" role="status">
                {{ textoCorreo(r.envioCorreo, r) }}
              </p>
              <div class="recibo-pie">
                <p class="recibo-copiado" role="status" [hidden]="!copiado()">{{ copiado() }}</p>
                <button class="button button-yellow canasta-listo" type="button" (click)="cabeza.salir()">Listo, cerrar</button>
                <p class="canasta-nota">Tu canasta ya está vacía. El pedido queda en Mis pedidos.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    }
  `,
})
export class Comprobante {
  protected readonly pedido = inject(PedidoService);
  protected readonly dinero = dinero;
  protected readonly textoEnvio = textoEnvio;
  protected readonly textoModo = textoModo;
  protected readonly textoCorreo = textoCorreo;
  protected readonly saludo = saludoComprobante;
  protected readonly copiado = signal('');

  constructor() {
    // Al salir del comprobante, el recibo se olvida.
    inject(DestroyRef).onDestroy(() => this.pedido.olvidarRecibo());
  }

  protected async copiar(r: Recibo): Promise<void> {
    let hecho: boolean;
    try {
      if (!navigator.clipboard) throw new Error('sin portapapeles');
      await navigator.clipboard.writeText(r.numero);
      hecho = true;
    } catch {
      hecho = copiarAMano(r.numero);
    }
    this.copiado.set(hecho ? `Número ${r.numero} copiado.` : `No se pudo copiar; apunta el ${r.numero} a mano.`);
  }
}
