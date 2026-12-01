import { Pipe, PipeTransform } from '@angular/core';
import { formatearMonto } from '../core/format/dinero';

@Pipe({ name: 'monto' })
export class MontoPipe implements PipeTransform {
  transform(monto: string, moneda: string): string {
    return formatearMonto(monto, moneda);
  }
}
