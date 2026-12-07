// ---- El recuadro de ayuda del panel ----------------------------------------------------
// Para cada sección, en dos o tres líneas y sin palabras técnicas: qué se
// hace ahí y cuál suele ser el paso siguiente (otra sección). Lo lee quien
// lleva la panadería, no quien la programó.

export interface Ayuda {
  /** Qué se hace en la sección. */
  que: string;
  /** La sección que suele seguir, y por qué. */
  siguiente?: { id: string; porque: string };
}

export const AYUDA: Record<string, Ayuda> = {
  resumen: {
    que: 'Cómo va el negocio hoy y en el mes: lo vendido, los pedidos que faltan por entregar y lo que más se vende.',
    siguiente: { id: 'pedidos', porque: 'para atender los pedidos que esperan' },
  },
  pedidos: {
    que: 'Los pedidos que llegan de la tienda en línea. Pásalos de un estado al siguiente a medida que los preparas y entregas.',
    siguiente: { id: 'facturas', porque: 'para ver la factura de cada venta' },
  },
  productos: {
    que: 'Lo que vendes en la tienda: el precio de cada tamaño, si hay o está agotado y si sale entre los recomendados.',
    siguiente: { id: 'recetas', porque: 'para decir qué lleva cada pan' },
  },
  facturas: {
    que: 'Las facturas de las ventas y lo facturado a cada cliente. Si una salió mal, se anula aquí.',
    siguiente: { id: 'contabilidad', porque: 'para revisar lo que dejó cada venta en las cuentas' },
  },
  insumos: {
    que: 'La materia prima (harina, levadura, azúcar…): en qué se compra, en qué se usa al hornear y cuánto debe haber como mínimo.',
    siguiente: { id: 'recetas', porque: 'para usar los insumos en las recetas' },
  },
  recetas: {
    que: 'Lo que lleva una unidad de cada pan. Con la receta, cada horneada descuenta sola los insumos de la bodega.',
    siguiente: { id: 'produccion', porque: 'para registrar lo que se horneó' },
  },
  produccion: {
    que: 'Registra cada horneada: qué pan y cuántas unidades. Antes de guardar se ve qué insumos gasta, cuánto cuesta y si algo falta.',
    siguiente: { id: 'inventario', porque: 'para ver lo que queda en la bodega' },
  },
  inventario: {
    que: 'Lo que hay ahora en la bodega, lo que está bajo el mínimo y lo que caduca pronto.',
    siguiente: { id: 'compras', porque: 'para pedir lo que se está acabando' },
  },
  kardex: {
    que: 'El kárdex es el historial de cada insumo: cada entrada (compra) y salida (horneada), con su costo y lo que queda después.',
    siguiente: { id: 'ajustes', porque: 'si lo contado en la bodega no coincide' },
  },
  ajustes: {
    que: 'Corrige el inventario cuando algo se dañó, se perdió o se contó mal. Lo reporta una persona y lo aprueba otra.',
    siguiente: { id: 'kardex', porque: 'para ver la corrección en el historial' },
  },
  compras: {
    que: 'Los proveedores, lo que vende cada uno y las órdenes de compra: qué se pide, a quién y a qué precio.',
    siguiente: { id: 'bodega', porque: 'para recibir lo que llegue' },
  },
  bodega: {
    que: 'Recibe lo que trae el proveedor: anota cuánto llegó y entra a la bodega. Si falta algo, puedes esperar el resto.',
    siguiente: { id: 'pagos', porque: 'para pagar lo recibido' },
  },
  pagos: {
    que: 'Lo que se le debe a cada proveedor por lo recibido y cuándo vence. Registra cada pago hasta dejar la cuenta en cero.',
    siguiente: { id: 'contabilidad', porque: 'para revisar lo que dejó cada pago en las cuentas' },
  },
  contabilidad: {
    que: 'Cada venta, compra, pago y sueldo deja un registro contable. Aquí se revisan, se aprueban y se ven los saldos.',
    siguiente: { id: 'resumen', porque: 'para volver a cómo va el día' },
  },
  equipo: {
    que: 'Las personas que trabajan en la panadería, su cargo y su sueldo, y quién puede entrar a este panel.',
    siguiente: { id: 'nomina', porque: 'para pagar los sueldos del mes' },
  },
  nomina: {
    que: 'El rol de pago de cada empleado en el mes: sueldo, aporte al IESS, horas extra y descuentos. Al aprobarlo queda listo para pagar.',
    siguiente: { id: 'contabilidad', porque: 'para revisar el registro de los sueldos' },
  },
};
