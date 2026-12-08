import {
  falloCvv, falloNumero, falloTitular, falloVence, fallosTarjeta, grupos4, largoCvv, luhn, marcaDe, tarjetaParaRecibo,
} from './tarjeta';

// Números de prueba publicados por las pasarelas (Stripe, PayPal): pasan
// Luhn pero no son de nadie. El de 19 dígitos se armó con su verificador.
const VISA = '4242424242424242';
const VISA_13 = '4222222222222';
const VISA_19 = '4242424242424242428';
const MASTERCARD = '5555555555554444';
const MASTERCARD_2 = '2223003122003222';
const AMEX = '378282246310005';

describe('La tarjeta: Luhn', () => {
  it('acepta los números de prueba de cada marca', () => {
    for (const n of [VISA, VISA_13, VISA_19, MASTERCARD, MASTERCARD_2, AMEX]) expect(luhn(n)).toBe(true);
  });

  it('quita los espacios antes de contar', () => {
    expect(luhn('4242 4242 4242 4242')).toBe(true);
  });

  it('rechaza un dígito cambiado y lo vacío', () => {
    expect(luhn('4242424242424241')).toBe(false);
    expect(luhn('5555555555554445')).toBe(false);
    expect(luhn('378282246310006')).toBe(false);
    expect(luhn('')).toBe(false);
  });
});

describe('La tarjeta: marca y largo', () => {
  it('detecta la marca por los primeros dígitos', () => {
    expect(marcaDe(VISA)).toBe('Visa');
    expect(marcaDe(MASTERCARD)).toBe('Mastercard');
    expect(marcaDe(MASTERCARD_2)).toBe('Mastercard');
    expect(marcaDe('2720 99')).toBe('Mastercard');
    expect(marcaDe('2721 00')).toBeNull();
    expect(marcaDe(AMEX)).toBe('American Express');
    expect(marcaDe('34')).toBe('American Express');
    expect(marcaDe('6011')).toBeNull();
    expect(marcaDe('')).toBeNull();
  });

  it('el número vale con su largo y su Luhn', () => {
    for (const n of [VISA, VISA_13, VISA_19, MASTERCARD, MASTERCARD_2, AMEX]) expect(falloNumero(n)).toBe('');
  });

  it('dice por qué no vale', () => {
    expect(falloNumero('')).toBe('Escribe el número de la tarjeta.');
    expect(falloNumero('4242 4242 4242 4241')).toBe('El número de la tarjeta no es válido: revisa los dígitos.');
    expect(falloNumero('4242 4242 4242 42')).toBe('El número de la tarjeta no es válido: una Visa tiene 13, 16 o 19 dígitos.');
    expect(falloNumero('5555 5555 5555 444')).toBe('El número de la tarjeta no es válido: una Mastercard tiene 16 dígitos.');
    expect(falloNumero('3782 822463 10005 1')).toBe('El número de la tarjeta no es válido: una American Express tiene 15 dígitos.');
    expect(falloNumero('6011 1111 1111 1117')).toBe('El número de la tarjeta no es válido: aceptamos Visa, Mastercard y American Express.');
  });

  it('agrupa de 4 en 4, hasta 19 dígitos', () => {
    expect(grupos4(VISA)).toBe('4242 4242 4242 4242');
    expect(grupos4(AMEX)).toBe('3782 8224 6310 005');
    expect(grupos4(VISA_19 + '99')).toBe('4242 4242 4242 4242 428');
  });
});

describe('La tarjeta: vencimiento, CVV y titular', () => {
  const hoy = new Date(2026, 11, 8);

  it('vencimiento MM/AA y no vencido (vale todo su mes)', () => {
    expect(falloVence('12/26', hoy)).toBe('');
    expect(falloVence('01/30', hoy)).toBe('');
    expect(falloVence('11/26', hoy)).toBe('Esa tarjeta ya venció.');
    expect(falloVence('12/25', hoy)).toBe('Esa tarjeta ya venció.');
    expect(falloVence('13/27', hoy)).toBe('El mes va entre 01 y 12.');
    expect(falloVence('1227', hoy)).toBe('Escríbelo como MM/AA.');
  });

  it('CVV de 3, o de 4 en American Express', () => {
    expect(largoCvv(VISA)).toBe(3);
    expect(largoCvv(AMEX)).toBe(4);
    expect(falloCvv('123', VISA)).toBe('');
    expect(falloCvv('1234', AMEX)).toBe('');
    expect(falloCvv('12', VISA)).toBe('Son los 3 dígitos del reverso.');
    expect(falloCvv('1234', MASTERCARD)).toBe('Son los 3 dígitos del reverso.');
    expect(falloCvv('123', AMEX)).toBe('Son los 4 dígitos del frente de la tarjeta.');
    expect(falloCvv('12a', VISA)).toBe('Son los 3 dígitos del reverso.');
  });

  it('el titular no puede quedar vacío', () => {
    expect(falloTitular('Ana Pérez')).toBe('');
    expect(falloTitular('   ')).toBe('Escribe el nombre del titular.');
    // "1234" o "A" no son un nombre.
    expect(falloTitular('1234')).toContain('sin números');
    expect(falloTitular('A')).toContain('como está en la tarjeta');
    expect(falloTitular('Ñu Ríos')).toBe('');
  });

  it('todo junto: solo los campos que fallan', () => {
    expect(fallosTarjeta({ numero: '3782 8224 6310 005', vence: '12/26', cvv: '1234', titular: 'Ana' }, hoy)).toEqual({});
    expect(fallosTarjeta({ numero: '4242 4242 4242 4241', vence: '11/26', cvv: '1', titular: '' }, hoy)).toEqual({
      numero: 'El número de la tarjeta no es válido: revisa los dígitos.',
      vence: 'Esa tarjeta ya venció.',
      cvv: 'Son los 3 dígitos del reverso.',
      titular: 'Escribe el nombre del titular.',
    });
  });

  it('para el recibo quedan solo la marca y los 4 últimos', () => {
    expect(tarjetaParaRecibo('4242 4242 4242 4242')).toBe('Visa terminada en 4242');
    expect(tarjetaParaRecibo(AMEX)).toBe('American Express terminada en 0005');
  });
});
