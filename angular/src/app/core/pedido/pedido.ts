// ---- El pedido: el estado y cómo cambia ------------------------------------
// Copia de frontend/src/estado/pedido.js y de las reglas de
// servicios/guardado.js. Es una función pura: recibe el estado y una acción
// y devuelve el estado nuevo. Ni localStorage ni avisos ni foco: eso lo hace
// PedidoService.
//
//   lineas   pares [id, linea] en el orden en que entraron (el mismo que se
//            guarda en localStorage).
//   borrado  lo último que se quitó, por si se deshace. Cada borrado es un
//            objeto nuevo, y eso reinicia los 12 s de la barra de deshacer.
//   entrega  cómo se recibe (lo pide el formulario de pago, paso 6).
//   factura  a nombre de quién (también del paso 6).
//   cambios  cuántas veces cambió algo que se guarda: lo leído al arrancar
//            no cuenta, así no se vuelve a escribir.

// Cien panes es un pedido de fiesta; más que eso se habla por teléfono.
export const MAX_UNIDADES = 100;
// La misma clave que el sitio React: un pedido a medias de allá sigue aquí.
export const CLAVE_PEDIDO = 'eltradicional-pedido';

export interface Linea { nombre: string; precio: number; cantidad: number; }
export type ParLinea = [string, Linea];
export interface Borrado { lineas: ParLinea[]; vaciado: boolean; }
export interface Entrega { modo: 'retiro' | 'domicilio'; direccion: string; piso: string; referencia: string; notas: string; }
export interface Factura { aOtro: boolean; nombre: string; ident: string; correo: string; direccion: string; }
export interface EstadoPedido {
  lineas: ParLinea[];
  borrado: Borrado | null;
  entrega: Entrega;
  factura: Factura;
  cambios: number;
}

export type Accion =
  | { tipo: 'agregar'; id: string; nombre: string; precio: number }
  | { tipo: 'cambiar'; id: string; nombre?: string; precio?: number; cantidad: number }
  | { tipo: 'quitar'; id: string }
  | { tipo: 'vaciar' }
  | { tipo: 'reponer' }
  | { tipo: 'olvidar' }
  | { tipo: 'entrega'; campo: keyof Entrega; valor: string }
  | { tipo: 'factura'; campo: keyof Factura; valor: string | boolean }
  | { tipo: 'cumplido' }
  | { tipo: 'sumar'; lineas: { id: string; nombre: string; precio: number; cantidad: number }[] };

export const ENTREGA_VACIA: Entrega = { modo: 'retiro', direccion: '', piso: '', referencia: '', notas: '' };
export const FACTURA_VACIA: Factura = { aOtro: false, nombre: '', ident: '', correo: '', direccion: '' };

export const lineaDe = (lineas: ParLinea[], id: string): Linea | undefined => lineas.find(([otro]) => otro === id)?.[1];

// Una línea que ya está se cambia en su sitio; una nueva va al final.
const poner = (lineas: ParLinea[], id: string, linea: Linea): ParLinea[] => (lineaDe(lineas, id)
  ? lineas.map((par): ParLinea => (par[0] === id ? [id, linea] : par))
  : [...lineas, [id, linea]]);

// Todo cambio que se guarda pasa por aquí, para que ninguno se olvide de contar.
const cambio = (estado: EstadoPedido, nuevo: Partial<EstadoPedido>): EstadoPedido =>
  ({ ...estado, ...nuevo, cambios: estado.cambios + 1 });

const sacar = (estado: EstadoPedido, id: string): EstadoPedido => {
  const linea = lineaDe(estado.lineas, id);
  if (!linea) return estado;
  return cambio(estado, {
    lineas: estado.lineas.filter(([otro]) => otro !== id),
    borrado: { lineas: [[id, { ...linea }]], vaciado: false },
  });
};

const recortar = (n: number): number => Math.min(Math.floor(n), MAX_UNIDADES);

export function reductor(estado: EstadoPedido, accion: Accion): EstadoPedido {
  switch (accion.tipo) {
    case 'agregar': {
      const antes = lineaDe(estado.lineas, accion.id);
      // En el tope no cambia nada, y lo que no cambia no se vuelve a guardar.
      if (antes && antes.cantidad >= MAX_UNIDADES) return estado;
      // Lo que ya estaba conserva su nombre y su precio.
      const linea = antes
        ? { ...antes, cantidad: recortar(antes.cantidad + 1) }
        : { nombre: accion.nombre, precio: accion.precio, cantidad: 1 };
      return cambio(estado, { lineas: poner(estado.lineas, accion.id, linea) });
    }
    case 'cambiar': {
      const cantidad = recortar(Number(accion.cantidad) || 0);
      // Un cero es lo que dice: el producto sale de la canasta (y se puede deshacer).
      if (cantidad < 1) return sacar(estado, accion.id);
      const antes = lineaDe(estado.lineas, accion.id);
      const linea = antes ? { ...antes, cantidad } : { nombre: accion.nombre ?? '', precio: accion.precio ?? 0, cantidad };
      return cambio(estado, { lineas: poner(estado.lineas, accion.id, linea) });
    }
    case 'quitar':
      return sacar(estado, accion.id);
    case 'vaciar':
      if (!estado.lineas.length) return estado;
      return cambio(estado, {
        lineas: [],
        borrado: { lineas: estado.lineas.map(([id, l]): ParLinea => [id, { ...l }]), vaciado: true },
      });
    case 'reponer': {
      if (!estado.borrado) return estado;
      // Lo repuesto pisa lo que se haya vuelto a añadir mientras tanto.
      const lineas = estado.borrado.lineas.reduce((todas, [id, l]) => poner(todas, id, { ...l }), estado.lineas);
      return cambio(estado, { lineas, borrado: null });
    }
    case 'olvidar':
      return estado.borrado ? { ...estado, borrado: null } : estado;
    case 'entrega':
      if (estado.entrega[accion.campo] === accion.valor) return estado;
      return cambio(estado, { entrega: { ...estado.entrega, [accion.campo]: accion.valor } });
    case 'factura':
      if (estado.factura[accion.campo] === accion.valor) return estado;
      return cambio(estado, { factura: { ...estado.factura, [accion.campo]: accion.valor } });
    case 'cumplido':
      // Pedido aprobado: canasta vacía y factura limpia; la entrega se queda.
      return { ...estado, lineas: [], borrado: null, factura: { ...FACTURA_VACIA } };
    case 'sumar': {
      // Lo de un pedido anterior o de la canasta predeterminada (pedir-otra-vez.ts):
      // cada línea se suma a la que ya haya, hasta el tope, con el nombre y el precio de hoy.
      let lineas = estado.lineas;
      for (const l of accion.lineas) {
        const antes = lineaDe(lineas, l.id);
        const cantidad = recortar((antes ? antes.cantidad : 0) + (Number(l.cantidad) || 0));
        if (cantidad < 1 || (antes && antes.cantidad === cantidad)) continue;
        lineas = poner(lineas, l.id, { nombre: l.nombre, precio: l.precio, cantidad });
      }
      return lineas === estado.lineas ? estado : cambio(estado, { lineas });
    }
  }
}

// ---- Lo que se calcula al pintar -------------------------------------------
export const unidades = (lineas: ParLinea[]): number => lineas.reduce((s, [, l]) => s + l.cantidad, 0);
export const subtotal = (lineas: ParLinea[]): number => lineas.reduce((s, [, l]) => s + l.precio * l.cantidad, 0);
export const cantidadDe = (lineas: ParLinea[], id: string): number => lineaDe(lineas, id)?.cantidad ?? 0;
export const productos = (n: number): string => `${n} producto${n === 1 ? '' : 's'}`;
export const enTope = (cantidad: number): boolean => cantidad >= MAX_UNIDADES;
// Lo que se dice al pulsar el + de algo que ya está en el tope.
export const avisoTope = (nombre: string): string =>
  `El máximo es ${MAX_UNIDADES} por producto. Ya hay ${MAX_UNIDADES} de ${nombre} en la canasta.`;
export const consejoTope = `El máximo es ${MAX_UNIDADES} por producto`;

// Lo que dice la barra de deshacer.
export const textoBorrado = (borrado: Borrado | null): string => {
  if (!borrado) return '';
  if (borrado.vaciado) return `Vaciaste la canasta (${productos(unidades(borrado.lineas))}).`;
  const [, l] = borrado.lineas[0];
  return l.cantidad === 1 ? `Quitaste ${l.nombre}.` : `Quitaste ${l.nombre} (${l.cantidad} unidades).`;
};

// "hoy a las 14:05", "ayer a las 9:30", "el 3 de diciembre a las 18:00".
export const marcaBonita = (fecha: Date | null, hoy = new Date()): string => {
  if (!fecha) return '';
  const hora = fecha.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  const mismoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (mismoDia(fecha, hoy)) return `hoy a las ${hora}`;
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);
  if (mismoDia(fecha, ayer)) return `ayer a las ${hora}`;
  const dia = fecha.toLocaleDateString('es-EC', { day: 'numeric', month: 'long' });
  return `el ${dia} a las ${hora}`;
};

// ---- Lo guardado en localStorage --------------------------------------------
// Lo puede tocar cualquiera a mano, así que cada línea se revisa: con nombre,
// con id y con una cantidad que sea un número de verdad, recortada al tope.
const lineaValida = (l: unknown): ParLinea | null => {
  if (!l || typeof l !== 'object') return null;
  const o = l as Record<string, unknown>;
  if (!o['id'] || !o['nombre']) return null;
  const cantidad = Math.floor(Number(o['cantidad']));
  if (!Number.isFinite(cantidad) || cantidad < 1) return null;
  return [String(o['id']), { nombre: String(o['nombre']), precio: Number(o['precio']) || 0, cantidad: Math.min(cantidad, MAX_UNIDADES) }];
};

const texto = (v: unknown, largo: number): string | null => (typeof v === 'string' ? v.slice(0, largo) : null);

// De lo leído (ya pasado por JSON.parse) a líneas, entrega y factura
// completas. Con algo que no se entiende, todo vacío: un pedido roto no
// puede tumbar la página.
export function leerPedidoGuardado(dato: unknown): Pick<EstadoPedido, 'lineas' | 'entrega' | 'factura'> {
  const vacio = { lineas: [] as ParLinea[], entrega: { ...ENTREGA_VACIA }, factura: { ...FACTURA_VACIA } };
  if (!dato || typeof dato !== 'object') return vacio;
  const o = dato as Record<string, unknown>;
  // Antes se guardaba solo el array de líneas; se sigue aceptando.
  const crudas = Array.isArray(dato) ? dato : Array.isArray(o['lineas']) ? (o['lineas'] as unknown[]) : [];
  const lineas = crudas.map(lineaValida).filter((l): l is ParLinea => l !== null);
  if (Array.isArray(dato)) return { ...vacio, lineas };
  const entrega = { ...ENTREGA_VACIA };
  if (o['modo'] === 'domicilio') entrega.modo = 'domicilio';
  entrega.direccion = texto(o['direccion'], 80) ?? '';
  entrega.piso = texto(o['piso'], 60) ?? '';
  entrega.referencia = texto(o['referencia'], 80) ?? '';
  entrega.notas = texto(o['notas'], 250) ?? '';
  const factura = { ...FACTURA_VACIA };
  const f = o['factura'];
  if (f && typeof f === 'object') {
    const g = f as Record<string, unknown>;
    factura.aOtro = g['aOtro'] === true;
    factura.nombre = texto(g['nombre'], 80) ?? '';
    factura.ident = typeof g['ident'] === 'string' ? g['ident'].replace(/\D/g, '').slice(0, 13) : '';
    factura.correo = texto(g['correo'], 120) ?? '';
    factura.direccion = texto(g['direccion'], 160) ?? '';
  }
  return { lineas, entrega, factura };
}

// Lo que va a localStorage, con el mismo formato que el sitio React.
export const pedidoParaGuardar = (estado: EstadoPedido, cuando: Date) => ({
  lineas: estado.lineas.map(([id, l]) => ({ id, ...l })),
  modo: estado.entrega.modo,
  direccion: estado.entrega.direccion,
  piso: estado.entrega.piso,
  referencia: estado.entrega.referencia,
  notas: estado.entrega.notas,
  factura: { ...estado.factura },
  guardado: cuando.toISOString(),
});
