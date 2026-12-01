import { FormControl, FormGroup } from '@angular/forms';
import {
  coincideCon, cuentaValida, documentoValido, montoValido, nombreValido, normalizarOtp, otpValido, parsearMontoCop,
} from './transferencia.validators';

const valida = (validador: (c: FormControl) => unknown, valor: string) => validador(new FormControl(valor));

describe('parsearMontoCop', () => {
  it.each([
    ['12.500.000', '12500000.00'],
    ['12.500.000,5', '12500000.50'],
    ['1500,75', '1500.75'],
    ['0,99', '0.99'],
    ['007', '7.00'],
  ])('should_convert_%s_to_%s', (entrada, esperado) => {
    expect(parsearMontoCop(entrada)).toBe(esperado);
  });

  it.each(['', 'abc', '12,500,000', '12.50', '1.2345', '12,345', '1,234,5', '-5', '12 500'])(
    'should_reject_%s',
    (entrada) => expect(parsearMontoCop(entrada)).toBeNull(),
  );
});

describe('validadores de transferencia', () => {
  it('should_require_exactly_11_digits_in_destination_account', () => {
    expect(valida(cuentaValida, '77810023154')).toBeNull();
    expect(valida(cuentaValida, '7781002315')).toEqual({ cuentaFormato: true });
    expect(valida(cuentaValida, '778100231544')).toEqual({ cuentaFormato: true });
    expect(valida(cuentaValida, '7781002315a')).toEqual({ cuentaFormato: true });
  });

  it('should_flag_confirmation_that_differs_from_the_account', () => {
    const grupo = new FormGroup({ cuenta: new FormControl('77810023154'), confirmacion: new FormControl('77810023155', coincideCon('cuenta')) });
    expect(grupo.controls.confirmacion.errors).toEqual({ noCoincide: true });
    grupo.controls.confirmacion.setValue('77810023154');
    expect(grupo.controls.confirmacion.errors).toBeNull();
  });

  it('should_validate_document_length_by_type', () => {
    const grupo = (tipo: string, numero: string) => {
      const formulario = new FormGroup({ tipoDocumento: new FormControl(tipo), numero: new FormControl(numero, documentoValido) });
      formulario.controls.numero.updateValueAndValidity();
      return formulario.controls.numero.errors;
    };
    expect(grupo('NIT', '900123456')).toBeNull();
    expect(grupo('NIT', '12345678')).toEqual({ documentoFormato: true });
    expect(grupo('CC', '123456')).toBeNull();
    expect(grupo('CC', '12345')).toEqual({ documentoFormato: true });
    expect(grupo('CC', '12.345.678')).toEqual({ documentoFormato: true });
  });

  it('should_enforce_transaction_limit_of_50_million_cop', () => {
    expect(valida(montoValido, '50.000.000')).toBeNull();
    expect(valida(montoValido, '50.000.000,00')).toBeNull();
    expect(valida(montoValido, '50.000.000,01')).toEqual({ montoLimite: true });
    expect(valida(montoValido, '0')).toEqual({ montoCero: true });
    expect(valida(montoValido, 'doce')).toEqual({ montoFormato: true });
  });

  it('should_accept_otp_pasted_with_spaces_but_require_6_digits', () => {
    expect(normalizarOtp(' 482 913 ')).toBe('482913');
    expect(valida(otpValido, '482 913')).toBeNull();
    expect(valida(otpValido, '48291')).toEqual({ otpFormato: true });
    expect(valida(otpValido, '48291a')).toEqual({ otpFormato: true });
  });

  it('should_reject_markup_characters_in_beneficiary_name', () => {
    expect(valida(nombreValido, 'Empaques del Eje S.A.S.')).toBeNull();
    expect(valida(nombreValido, '<script>alert(1)</script>')).toEqual({ nombreFormato: true });
  });
});
