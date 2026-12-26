import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Pago } from '../interfaces/pago.interface';
import { PagoConsulta, TipoPrestamoPago } from '../interfaces/pago-consulta.interface';
import { environment } from '../../core/enviroment';
import { FiltrosConsulta, Pagina, parametrosPagina } from '../../core/models/pagina';
import { LoggerService } from '../../core/services/logger.service';


@Injectable({
  providedIn: 'root'
})
export class PagoService {
  private apiUrlPrestamos =  `${environment.apiUrl}/pagos`;
  private apiUrlMaquinas =  `${environment.apiUrl}/pagos-maquinas`;

  private httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }),
    withCredentials: true
  };

  constructor(
    private http: HttpClient,
    private logger: LoggerService
  ) { }

  crearPago(tableName: string ,pago: Pago): Observable<PagoConsulta> {
    if (tableName === 'vehiculos') {
      this.logger.log('Pago :', pago);
      return this.http.post<PagoConsulta>(this.apiUrlPrestamos, pago);
    } else {
      this.logger.log('Pago :', pago);
      return this.http.post<PagoConsulta>(this.apiUrlMaquinas, pago);
    }
  }
  

  obtenerTodosPagos(tableName : string): Observable<any[]> {
    if(tableName === 'vehiculos'){
    return this.http.get<any[]>(this.apiUrlPrestamos);
    } else {
      return this.http.get<any[]>(`${this.apiUrlPrestamos}/maquina`);
    }
  }
  
  obtenerPorId(tipo: TipoPrestamoPago, id: number): Observable<PagoConsulta> {
    const url = tipo === 'vehiculos' ? this.apiUrlPrestamos : this.apiUrlMaquinas;
    return this.http.get<PagoConsulta>(`${url}/${id}`);
  }

  obtenerPagina(tableName: string, page: number, size: number, filtros: FiltrosConsulta = {}): Observable<Pagina<PagoConsulta>> {
    const ruta = tableName === 'vehiculos' ? 'pagina' : 'maquina/pagina';
    return this.http.get<Pagina<PagoConsulta>>(`${this.apiUrlPrestamos}/${ruta}`, {
      params: parametrosPagina(page, size, filtros)
    });
  }
}
