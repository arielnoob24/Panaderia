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

// Los feriados de Ecuador de ese año.
function feriados(anio: number): Set<string> {
  const pascua = domingoDePascua(anio);
  const carnaval = new Date(pascua);
  carnaval.setDate(pascua.getDate() - 48);
  const viernesSanto = new Date(pascua);
  viernesSanto.setDate(pascua.getDate() - 2);
  const martesCarnaval = new Date(carnaval.getFullYear(), carnaval.getMonth(), carnaval.getDate() + 1);
  return new Set([
    `${anio}-1-1`, `${anio}-5-1`, `${anio}-8-10`, `${anio}-10-9`, `${anio}-11-2`, `${anio}-11-3`, `${anio}-12-25`,
    claveDia(carnaval), claveDia(martesCarnaval), claveDia(viernesSanto),
  ]);
}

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
