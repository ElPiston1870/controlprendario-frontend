import { Maquina, Prestamo } from '../../prestamos/models/prestamo.interface';

export type TipoPrestamoPago = 'vehiculos' | 'maquinas';

interface DatosPagoConsulta {
  fechaPago: string;
  montoPagado: number;
  tipoPago: 'CAPITAL' | 'INTERES' | 'MORA';
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA';
  observaciones?: string | null;
}

export interface PagoVehiculoConsulta extends DatosPagoConsulta {
  idPago: number;
  prestamo: Prestamo;
}

export interface PagoMaquinaConsulta extends DatosPagoConsulta {
  idPagoMaquina: number;
  prestamoMaquina: Maquina;
}

export type PagoConsulta = PagoVehiculoConsulta | PagoMaquinaConsulta;

export function numeroPago(pago: PagoConsulta): number {
  return 'idPago' in pago ? pago.idPago : pago.idPagoMaquina;
}

export function prestamoDelPago(pago: PagoConsulta): Prestamo | Maquina {
  return 'prestamo' in pago ? pago.prestamo : pago.prestamoMaquina;
}

export function enlacePrestamoDelPago(pago: PagoConsulta): [string, number] {
  return 'prestamo' in pago ? ['/prestamos/ver', pago.prestamo.idPrestamo!]
    : ['/prestamos/maquina/ver', pago.prestamoMaquina.idPrestamoMaquina!];
}
