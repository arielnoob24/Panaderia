// ---- La tarjeta del pago SIMULADO ---------------------------------------------------
// Funciones puras, sin pantalla ni almacenamiento: entra lo escrito y sale si
// vale. No hay pasarela ni banco: esto solo comprueba que lo escrito TENGA
// FORMA de tarjeta. El número completo y el CVV no salen de la pantalla de
// confirmar; al pedido y al comprobante llegan solo la marca y los 4 últimos.

export interface Tarjeta { numero: string; vence: string; cvv: string; titular: string; }
export const TARJETA_VACIA: Tarjeta = { numero: '', vence: '', cvv: '', titular: '' };

// ---- 1. El algoritmo de Luhn ----
// Es la "prueba del 9" de las tarjetas: el último dígito se calcula a partir
// de los demás, así que un dígito mal copiado (o dos vecinos cambiados de
// lugar) se nota. No dice si la tarjeta existe ni si tiene saldo.
export function luhn(numero: string): boolean {
  // Paso 1: quitar los espacios (y cualquier cosa que no sea un dígito).
  const digitos = numero.replace(/\D/g, '');
  if (digitos.length === 0) return false;

  let suma = 0;
  // Paso 2: recorrer los dígitos de DERECHA a IZQUIERDA. El último (el
  // verificador) no se duplica; el penúltimo sí; y así, uno sí y uno no.
  let duplicar = false;
  for (let i = digitos.length - 1; i >= 0; i -= 1) {
    let n = Number(digitos[i]);
    if (duplicar) {
      // Paso 3: duplicar este dígito.
      n *= 2;
      // Paso 4: si pasa de 9, restarle 9 (es lo mismo que sumar sus dos
      // cifras: 7 × 2 = 14 → 1 + 4 = 5 → 14 − 9 = 5).
      if (n > 9) n -= 9;
    }
    // Paso 5: sumarlo todo.
    suma += n;
    duplicar = !duplicar;
  }
  // Paso 6: el número vale si la suma es múltiplo de 10.
  return suma % 10 === 0;
}

// ---- 2. La marca, por los primeros dígitos ----
export type Marca = 'Visa' | 'Mastercard' | 'American Express';
interface ReglaMarca { largos: number[]; cvv: number; }
export const MARCAS: Record<Marca, ReglaMarca> = {
  Visa: { largos: [13, 16, 19], cvv: 3 },
  Mastercard: { largos: [16], cvv: 3 },
  'American Express': { largos: [15], cvv: 4 },
};

export function marcaDe(numero: string): Marca | null {
  const d = numero.replace(/\D/g, '');
  const dos = Number(d.slice(0, 2));
  const cuatro = Number(d.slice(0, 4));
  if (d.startsWith('4')) return 'Visa';
  if ((dos >= 51 && dos <= 55) || (d.length >= 4 && cuatro >= 2221 && cuatro <= 2720)) return 'Mastercard';
  if (dos === 34 || dos === 37) return 'American Express';
  return null;
}

// Cuántos dígitos tiene el CVV: 4 en American Express, 3 en las demás.
export const largoCvv = (numero: string): number => MARCAS[marcaDe(numero) ?? 'Visa'].cvv;

// ---- 3. Cada campo, con su mensaje ----
export const NUMERO_MAL = 'El número de la tarjeta no es válido';

export function falloNumero(numero: string): string {
  const d = numero.replace(/\D/g, '');
  if (!d) return 'Escribe el número de la tarjeta.';
  const marca = marcaDe(d);
  if (!marca) return `${NUMERO_MAL}: aceptamos Visa, Mastercard y American Express.`;
  const { largos } = MARCAS[marca];
  if (!largos.includes(d.length)) {
    const cuantos = largos.length > 1 ? `${largos.slice(0, -1).join(', ')} o ${largos.at(-1)}` : String(largos[0]);
    return `${NUMERO_MAL}: una ${marca} tiene ${cuantos} dígitos.`;
  }
  if (!luhn(d)) return `${NUMERO_MAL}: revisa los dígitos.`;
  return '';
}

// MM/AA: mes de 01 a 12 y no vencida (vale hasta el último día de su mes).
export function falloVence(vence: string, hoy = new Date()): string {
  const partes = /^(\d{2})\/(\d{2})$/.exec(vence);
  if (!partes) return 'Escríbelo como MM/AA.';
  const mes = Number(partes[1]);
  const anio = 2000 + Number(partes[2]);
  if (mes < 1 || mes > 12) return 'El mes va entre 01 y 12.';
  if (anio < hoy.getFullYear() || (anio === hoy.getFullYear() && mes < hoy.getMonth() + 1)) return 'Esa tarjeta ya venció.';
  return '';
}

// El CVV depende de la marca del número.
export function falloCvv(cvv: string, numero: string): string {
  const largo = largoCvv(numero);
  if (new RegExp(`^\\d{${largo}}$`).test(cvv)) return '';
  return largo === 4 ? 'Son los 4 dígitos del frente de la tarjeta.' : 'Son los 3 dígitos del reverso.';
}

export function falloTitular(titular: string): string {
  const t = titular.trim();
  if (!t) return 'Escribe el nombre del titular.';
  if (/\d/.test(t) || (t.match(/\p{L}/gu) ?? []).length < 2) return 'Escribe el nombre del titular como está en la tarjeta, sin números.';
  return '';
}

// Todo junto: { campo: mensaje } solo de los campos que fallan.
export function fallosTarjeta(t: Tarjeta, hoy = new Date()): Partial<Record<keyof Tarjeta, string>> {
  const todos: Record<keyof Tarjeta, string> = {
    numero: falloNumero(t.numero),
    vence: falloVence(t.vence, hoy),
    cvv: falloCvv(t.cvv, t.numero),
    titular: falloTitular(t.titular),
  };
  return Object.fromEntries(Object.entries(todos).filter(([, m]) => m)) as Partial<Record<keyof Tarjeta, string>>;
}

// ---- 4. Lo que sí se puede guardar: la marca y los 4 últimos ----
export const ultimos4 = (numero: string): string => numero.replace(/\D/g, '').slice(-4);
export const tarjetaParaRecibo = (numero: string): string => `${marcaDe(numero) ?? 'Tarjeta'} terminada en ${ultimos4(numero)}`;

// ---- 5. Cómo se escribe mientras se teclea ----
// De 4 en 4 (hasta 19 dígitos, el largo máximo de una Visa).
export const grupos4 = (d: string) => d.slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
export const mmaa = (d: string) => (d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2, 4)}` : d);
