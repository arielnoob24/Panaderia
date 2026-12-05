// ---- Mis pedidos en CSV ----------------------------------------------------------
// Copia de frontend/src/servicios/csv.js: una fila por cada cosa pedida, con
// los datos de su pedido repetidos, para filtrar y sumar en una hoja de cálculo.
import { PedidoGuardado } from '../almacenamiento/historial';

export const COLUMNAS = ['numero', 'fecha', 'estado', 'entrega', 'pago', 'producto', 'cantidad', 'precio_unitario', 'importe', 'total_pedido'];

// Un valor tal cual, o entre comillas si lleva coma, comillas o salto de
// línea (las comillas de dentro se doblan), como pide el formato CSV.
const celda = (valor: unknown): string => {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

const dosDecimales = (n: unknown): string => (Number(n) || 0).toFixed(2);

export function pedidosACsv(pedidos: PedidoGuardado[]): string {
  const filas: unknown[][] = [COLUMNAS];
  for (const p of pedidos) {
    const comun = [
      p.numero,
      p.fecha ? new Date(p.fecha).toISOString() : '',
      p.estado || '',
      p.modo === 'domicilio' ? 'A domicilio' : 'Retiro en el local',
      p.metodo || '',
    ];
    for (const l of Array.isArray(p.lineas) ? p.lineas : []) {
      const cantidad = Number(l.cantidad) || 0;
      filas.push([...comun, l.nombre, cantidad, dosDecimales(l.precio), dosDecimales(cantidad * (Number(l.precio) || 0)), dosDecimales(p.total)]);
    }
  }
  // \r\n entre filas, como dice el RFC 4180 y como lo espera Excel.
  return filas.map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

// Hace que el navegador descargue un archivo armado en la página, sin pasar
// por ningún servidor: un Blob, un enlace con download y un clic.
export function descargar(nombre: string, contenido: BlobPart, tipo: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
