import { avisoFactura, avisoTarjeta, cedulaValida, fallosFactura, fallosTarjeta, grupos4, luhn, mmaa, reformatear, rucValido, sumasDe } from './cobro';
import { FACTURA_VACIA } from './pedido';

describe('Las reglas del pago (copia de cobro.js)', () => {
  it('suma el envío solo a domicilio', () => {
    const lineas = [{ nombre: 'Pan', precio: 0.25, cantidad: 4 }];
    expect(sumasDe(lineas, 'retiro')).toEqual({ subtotal: 1, envio: 0, total: 1 });
    expect(sumasDe(lineas, 'domicilio')).toEqual({ subtotal: 1, envio: 1.5, total: 2.5 });
  });

  it('valida la cédula y el RUC con la regla de la base', () => {
    expect(cedulaValida('1710034065')).toBe(true);
    expect(cedulaValida('1710034066')).toBe(false);
    expect(rucValido('1710034065001')).toBe(true);
    expect(rucValido('1710034065000')).toBe(false);
    const f = { ...FACTURA_VACIA, aOtro: true, nombre: '', ident: '123' };
    expect(fallosFactura(f)).toEqual({ nombre: 'Escribe a nombre de quién va la factura.', ident: 'La cédula tiene 10 dígitos y el RUC 13.' });
    expect(avisoFactura(['nombre', 'ident'])).toBe('Para la factura, revisa el nombre y la cédula o el RUC.');
    // Una sola letra no es un nombre; una razón social con cifras sí.
    expect(fallosFactura({ ...f, nombre: 'x' }).nombre).toBe('Escribe el nombre o la razón social completa.');
    expect(fallosFactura({ ...f, nombre: 'Comercial 2000 S.A.' }).nombre).toBeUndefined();
  });

  it('el correo de la factura es opcional, pero si se escribe debe servir', () => {
    const f = { ...FACTURA_VACIA, aOtro: true, nombre: 'Ana', ident: '1710034065' };
    expect(fallosFactura(f).correo).toBeUndefined();
    expect(fallosFactura({ ...f, correo: 'ana@correo.com' }).correo).toBeUndefined();
    expect(fallosFactura({ ...f, correo: 'ana.correo.com' }).correo).toContain('@');
    expect(avisoFactura(['correo'])).toBe('Para la factura, revisa el correo de la factura.');
  });

  it('revisa la tarjeta de prueba y el vencimiento', () => {
    expect(luhn('4242424242424242')).toBe(true);
    expect(luhn('4242424242424241')).toBe(false);
    const hoy = new Date(2026, 11, 5);
    expect(fallosTarjeta({ numero: '4242 4242 4242 4242', vence: '12/26', cvv: '123', titular: 'Ana Pérez' }, hoy)).toEqual({});
    expect(fallosTarjeta({ numero: '4242', vence: '11/26', cvv: '1', titular: '' }, hoy)).toEqual({
      numero: 'El número de la tarjeta no es válido: una Visa tiene 13, 16 o 19 dígitos.', vence: 'Esa tarjeta ya venció.',
      cvv: 'Son los 3 dígitos del reverso.', titular: 'Escribe el nombre del titular.',
    });
    expect(avisoTarjeta(['numero', 'cvv', 'titular'])).toBe('Revisa el número, el CVV y el titular de la tarjeta.');
  });

  it('reescribe lo tecleado con su forma sin perder el cursor', () => {
    expect(grupos4('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(mmaa('1226')).toBe('12/26');
    expect(reformatear('42424', 5, grupos4)).toEqual({ valor: '4242 4', cursor: 6 });
  });
});
