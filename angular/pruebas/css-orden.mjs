// ---- El CSS que depende del orden de carga ---------------------------------------
// El CSS de cada página (los componentes sin encapsulación) llega DESPUÉS de
// src/styles.css. Con el mismo peso gana la regla posterior, así que una
// regla de @media del global (la del teléfono, la de "reducir movimiento")
// pierde si la página escribe el mismo selector y la misma propiedad fuera
// de esa @media. Así se perdió el margen de abajo en nosotros y contacto.
//
// Esta prueba lo busca: para cada regla de @media del global, si una página
// pisa la misma propiedad del mismo selector, la página tiene que repetir la
// regla en la misma @media (o en una que no se cruce con ella).
//
// Uso (desde angular/): node pruebas/css-orden.mjs
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const leer = (f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Las reglas de un CSS: selector, la @media que la envuelve y sus propiedades.
function reglas(css) {
  const out = [];
  const pila = [];
  const re = /([^{}]+)\{|\}/g;
  let m;
  while ((m = re.exec(css))) {
    if (m[0] === '}') { pila.pop(); continue; }
    const sel = m[1].trim();
    if (sel.startsWith('@')) { pila.push(sel); continue; }
    const fin = css.indexOf('}', re.lastIndex);
    const cuerpo = css.slice(re.lastIndex, fin);
    re.lastIndex = fin + 1;
    const props = cuerpo.split(';').map((d) => d.split(':')[0].trim()).filter(Boolean);
    const media = pila.filter((p) => p.startsWith('@media')).join(' ');
    for (const s of sel.split(',')) out.push({ sel: s.trim().replace(/\s+/g, ' '), media, props });
  }
  return out;
}

// El rango de anchos de una @media (sin ancho, todos).
function rango(media) {
  const max = /max-width:\s*(\d+)px/.exec(media);
  const min = /min-width:\s*(\d+)px/.exec(media);
  return [min ? Number(min[1]) : 0, max ? Number(max[1]) : Infinity];
}
const otrasCondiciones = (media) => media.replace(/\((max|min)-width:\s*\d+px\)/g, '').replace(/@media|and|\s/g, '');
// Dos @media se cruzan si piden lo mismo (aparte del ancho) y sus anchos se tocan.
function seCruzan(a, b) {
  if (!b) return true;
  if (otrasCondiciones(a) !== otrasCondiciones(b)) return false;
  const [a0, a1] = rango(a);
  const [b0, b1] = rango(b);
  return a0 <= b1 && b0 <= a1;
}

const paginas = [];
(function andar(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) andar(p);
    else if (p.endsWith('.css')) paginas.push(p);
  }
})(path.join(raiz, 'src/app'));

const global = reglas(leer(path.join(raiz, 'src/styles.css'))).filter((r) => r.media);
const fallos = [];
for (const p of paginas) {
  const rs = reglas(leer(p));
  for (const g of global) {
    for (const b of rs) {
      if (b.sel !== g.sel || b.media === g.media || !seCruzan(g.media, b.media)) continue;
      const pisadas = g.props.filter((x) => b.props.includes(x));
      // Cubierta: la página repite la regla en la misma @media.
      const cubiertas = rs.filter((c) => c.sel === g.sel && c.media === g.media).flatMap((c) => c.props);
      const sueltas = pisadas.filter((x) => !cubiertas.includes(x));
      if (sueltas.length) fallos.push(`${path.relative(raiz, p)}: "${g.sel}" pisa ${sueltas.join(', ')} de ${g.media} (styles.css)`);
    }
  }
}

if (fallos.length) {
  console.log('Reglas del global que una página pisa por cargarse después:');
  for (const f of fallos) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('Todo bien.');
