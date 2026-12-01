import { MONEDA_TRANSFERENCIA } from '../../core/config/app.constants';

export type TipoDocumento = 'CC' | 'CE' | 'NIT';

export const TIPOS_DOCUMENTO: readonly { valor: TipoDocumento; etiqueta: string }[] = [
  { valor: 'CC', etiqueta: 'CC – Cédula de ciudadanía' },
  { valor: 'CE', etiqueta: 'CE – Cédula de extranjería' },
  { valor: 'NIT', etiqueta: 'NIT' },
];

export interface SolicitudTransferencia {
  cuentaOrigen: string;
  cuentaDestino: string;
  tipoDocumentoBeneficiario: TipoDocumento;
  numeroDocumentoBeneficiario: string;
  nombreBeneficiario: string;
  monto: string;
  moneda: typeof MONEDA_TRANSFERENCIA;
  concepto: string;
  otp: string;
}

export interface TransferenciaCreada {
  idTransferencia: string;
  estado: 'APLICADA' | 'EN_PROCESO';
  fechaHora: string;
}

export interface Comprobante {
  idTransferencia: string;
  estado: TransferenciaCreada['estado'];
  fechaHora: string;
  monto: string;
  destinoEnmascarado: string;
}
