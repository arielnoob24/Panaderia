// ---- Las reglas de cada campo de la cuenta -----------------------------------
// Copia de frontend/src/servicios/cuenta.js: las mismas reglas y los mismos
// textos. Son funciones puras ('' si vale, o lo que falta); los formularios
// reactivos las usan como validadores (shared/formularios/validadores.ts).

// El teléfono se guarda sin el 0 ni el +593: los nueve dígitos del móvil. Lo
// pegado puede traer el prefijo del país (+593 99..., 593 099...): el 593
// solo se quita si sobran cifras.
export const soloNueve = (v: string): string => {
  let d = v.replace(/\D/g, '');
  if (d.length > 9 && d.startsWith('593')) d = d.slice(3);
  return d.replace(/^0+/, '').slice(0, 9);
};

// Lo que tiene que cumplir la contraseña: de aquí salen la lista que se ve
// debajo del campo y la comprobación de si vale.
export const REGLAS = [
  { id: 'largo', texto: 'Al menos 8 caracteres', cumple: (v: string) => v.length >= 8 },
  { id: 'minuscula', texto: 'Una letra minúscula', cumple: (v: string) => /[a-zñáéíóúü]/.test(v) },
  { id: 'mayuscula', texto: 'Una letra mayúscula', cumple: (v: string) => /[A-ZÑÁÉÍÓÚÜ]/.test(v) },
  { id: 'numero', texto: 'Un número', cumple: (v: string) => /[0-9]/.test(v) },
];
export const fallaClave = (v: string): string =>
  (REGLAS.some((r) => !r.cumple(v)) ? 'A la contraseña le falta algo de la lista.' : '');

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Al correo se le dice lo que le falta, y todo lo que le falta.
export const fallaCorreo = (v: string): string => {
  if (!v) return 'Escribe tu correo.';
  if (/\s/.test(v)) return 'El correo no lleva espacios.';
  const arroba = v.indexOf('@');
  if (arroba === -1) return 'Le falta el @ y todo lo que sigue, por ejemplo @gmail.com.';
  if (arroba === 0) return 'Le falta tu usuario antes del @, como juan.perez@gmail.com.';
  if (v.includes('@', arroba + 1)) return 'Tiene más de un @: el correo lleva solo uno.';
  const dominio = v.slice(arroba + 1);
  if (!dominio) return 'Le falta lo que va después del @, por ejemplo gmail.com u hotmail.com.';
  if (dominio.startsWith('.')) return 'Le falta el nombre entre el @ y el punto, como gmail u outlook.';
  if (dominio.includes('..')) return 'Tiene dos puntos seguidos: va solo uno.';
  if (!dominio.includes('.')) return 'Le falta el final, por ejemplo .com, .ec o .es.';
  if (dominio.endsWith('.')) return 'Le falta lo que va después del punto, como com o ec.';
  if (!/\.[a-z]{2,}$/i.test(dominio)) return 'El final no está completo: suele ser .com, .ec o .es.';
  if (!CORREO.test(v)) return 'Revisa el correo, algo no cuadra.';
  return '';
};

export const fallaNombre = (v: string): string => {
  if (v.length < 3) return 'Escribe tu nombre.';
  if (!v.includes(' ')) return 'Falta el apellido.';
  return '';
};

// Tras el +593 el número va sin el cero: nueve cifras que empiezan en 9.
export const fallaTelefono = (v: string): string => {
  if (!v) return 'Escribe tu número.';
  if (!/^9\d{8}$/.test(v)) return 'Son 9 números después del +593, empezando por 9.';
  return '';
};

export const avisoFaltan = (n: number): string => (n === 1 ? 'Falta corregir un campo.' : `Faltan ${n} campos por corregir.`);

export const telefonoBonito = (d: string): string => (d ? `+593 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}` : '');
export const iniciales = (nombre: string): string => nombre.split(/\s+/).filter(Boolean).slice(0, 2)
  .map((parte) => parte[0].toUpperCase()).join('');

// "Ana María Pérez López" -> nombres "Ana María", apellidos "Pérez López": la
// primera mitad de las palabras son nombres. Es la misma regla de la API
// (partirNombre en supabase/functions/api/index.ts), que pide los dos aparte.
export function partirNombre(nombre: string): { nombres: string; apellidos: string } {
  const p = nombre.trim().replace(/\s+/g, ' ').split(' ');
  const n = Math.ceil(p.length / 2);
  return { nombres: p.slice(0, n).join(' '), apellidos: p.slice(n).join(' ') };
}

// ---- El código de verificación ----
// Lo genera y lo manda Supabase Auth (por la API); la página nunca lo
// conoce. No se puede pedir otro antes de 60 s.
export const REENVIO = 60;
export const AVISO_SIN_CORREO = 'No pudimos enviar el correo. Pide otro código en un momento.';
export const MOTIVO_SIN_CORREO = 'No pudimos enviarte el correo en este momento. Espera un poco y pide otro código.';

// ---- Recuperar la contraseña ----
// La página le da al código 10 minutos y 5 intentos, aunque Auth lo acepte más.
export const CADUCA_RECUPERAR = 10 * 60 * 1000;
export const INTENTOS_RECUPERAR = 5;
export const SIN_CORREO_RECUPERAR = 'No pudimos enviar el correo. Inténtalo más tarde.';
export const CADUCO_RECUPERAR = 'El código caducó: dura 10 minutos. Vuelve a pedirlo.';
