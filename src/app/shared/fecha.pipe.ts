import { Pipe, PipeTransform } from '@angular/core';
import { formatearFecha } from '../core/format/fechas';

@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(fecha: string): string {
    return formatearFecha(fecha);
  }
}
