import { Pipe, PipeTransform } from '@angular/core';
import { formatCents } from '../../core/models/format';

/** Céntimos enteros → «2,10 €». */
@Pipe({ name: 'cents' })
export class CentsPipe implements PipeTransform {
  transform(value: number | null | undefined): string { return formatCents(value ?? 0); }
}
