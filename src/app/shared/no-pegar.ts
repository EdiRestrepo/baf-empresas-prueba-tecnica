import { Directive } from '@angular/core';

/** Solo para campos de «escriba de nuevo» (confirmación): evita copiar y pegar un error. No usar en el código OTP. */
@Directive({
  selector: '[noPegar]',
  host: { '(paste)': '$event.preventDefault()' },
})
export class NoPegar {}
