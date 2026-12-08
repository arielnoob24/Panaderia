// ---- El horario y los feriados ------------------------------------------
// Las cuentas de frontend/src/servicios/horario.js, tal cual: cuándo abre la
// panadería y si hoy es feriado. No tocan la página, solo calculan.

export interface Horario {
  dia: number; // 0 es domingo, como getDay()
  festivo: boolean;
  abre: string;
  cierra: string;
  abierto: boolean;
  antesDeAbrir: boolean;
}

// El domingo de Pascua (algoritmo de Meeus/Jones/Butcher): de él salen
// Carnaval y Viernes Santo.
function domingoDePascua(anio: number): Date {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anio, mes - 1, dia);
}

const claveDia = (f: Date) => `${f.getFullYear()}-${f.getMonth() + 1}-${f.getDate()}`;

export interface Feriado { fecha: Date; nombre: string }

// Los feriados de Ecuador de ese año, con su nombre y en orden.
function feriadosDelAnio(anio: number): Feriado[] {
  const pascua = domingoDePascua(anio);
  const dia = (mes: number, d: number) => new Date(anio, mes - 1, d);
  const desdePascua = (dias: number) => new Date(anio, pascua.getMonth(), pascua.getDate() + dias);
  return [
    { fecha: dia(1, 1), nombre: 'Año Nuevo' },
    { fecha: desdePascua(-48), nombre: 'Carnaval' },
    { fecha: desdePascua(-47), nombre: 'Carnaval' },
    { fecha: desdePascua(-2), nombre: 'Viernes Santo' },
    { fecha: dia(5, 1), nombre: 'Día del Trabajo' },
    { fecha: dia(8, 10), nombre: 'Primer Grito de Independencia' },
    { fecha: dia(10, 9), nombre: 'Independencia de Guayaquil' },
    { fecha: dia(11, 2), nombre: 'Día de Difuntos' },
    { fecha: dia(11, 3), nombre: 'Independencia de Cuenca' },
    { fecha: dia(12, 25), nombre: 'Navidad' },
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}

function feriados(anio: number): Set<string> {
  return new Set(feriadosDelAnio(anio).map((f) => claveDia(f.fecha)));
}

/** Los próximos feriados desde hoy (incluido), para avisar en Contacto. */
export function proximosFeriados(cuantos = 3, ahora = new Date()): Feriado[] {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return [...feriadosDelAnio(hoy.getFullYear()), ...feriadosDelAnio(hoy.getFullYear() + 1)]
    .filter((f) => f.fecha >= hoy)
    .slice(0, cuantos);
}

/** "jueves 25 de diciembre". */
export const fechaFeriado = (f: Date): string =>
  f.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

// El horario de hoy: de lunes a viernes 08:00-20:00; sábado y domingo 09:00-21:00.
export function horarioDeHoy(ahora = new Date()): Horario {
  const dia = ahora.getDay();
  const festivo = feriados(ahora.getFullYear()).has(claveDia(ahora));
  const [abre, cierra] = (dia >= 1 && dia <= 5 ? '08:00-20:00' : '09:00-21:00').split('-');
  const minuto = ahora.getHours() * 60 + ahora.getMinutes();
  return {
    dia,
    festivo,
    abre,
    cierra,
    abierto: !festivo && minuto >= aMinutos(abre) && minuto < aMinutos(cierra),
    antesDeAbrir: minuto < aMinutos(abre),
  };
}

// "Abierto · cierra 20:00": la insignia del horario en /contacto.
export const estadoDelPie = ({ festivo, abierto, antesDeAbrir, abre, cierra }: Horario): string => {
  if (festivo) return 'Cerrado · día festivo';
  if (abierto) return `Abierto · cierra ${cierra}`;
  if (antesDeAbrir) return `Cerrado · abre ${abre}`;
  return 'Cerrado · abre mañana';
};

// Lo que se dice en /confirmar a quien pasa a retirar.
export const textoRetiro = ({ festivo, abierto, antesDeAbrir, abre, cierra }: Horario): string => {
  if (festivo) return 'Hoy no horneamos: es día festivo.';
  if (abierto) return `Puedes retirarlo hoy hasta las ${cierra}.`;
  if (antesDeAbrir) return `Hoy abrimos a las ${abre}.`;
  return 'Hoy ya cerramos.';
};
