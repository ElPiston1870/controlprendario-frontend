import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { FiltrosConsulta, Pagina, parametrosPagina } from '../../core/models/pagina';
import { Cliente } from '../models/cliente.interface';
import { environment } from '../../core/enviroment';

@Injectable({
    providedIn: 'root'
})
export class ClienteService {
    private apiUrl =  `${environment.apiUrl}/clientes`;

    private httpOptions = {
        headers: new HttpHeaders({
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        }),
        withCredentials: true
      };

    constructor(private http: HttpClient) { }

    crearCliente(cliente: Cliente): Observable<Cliente> {
        return this.http.post<Cliente>(this.apiUrl, cliente);
    }

    obtenerClientes(): Observable<Cliente[]> {
        return this.http.get<Cliente[]>(this.apiUrl);
    }

    obtenerClientePorId(id: number): Observable<Cliente> {
        return this.http.get<Cliente>(`${this.apiUrl}/${id}`);
    }
    actualizarCliente(id: number, cliente: Cliente): Observable<Cliente> {
        return this.http.put<Cliente>(`${this.apiUrl}/${id}`, cliente);
    }
    
    eliminarCliente(id: number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }
    obtenerPagina(page: number, size: number, filtros: FiltrosConsulta = {}): Observable<Pagina<Cliente>> {
      return this.http.get<Pagina<Cliente>>(`${this.apiUrl}/pagina`, {
        params: parametrosPagina(page, size, filtros)
      });
    }

    buscarClientes(nombre = '', numeroDocumento = ''): Observable<Cliente[]> {
      const filtros = nombre.trim() === numeroDocumento.trim()
        ? { termino: nombre } : { nombre, numeroDocumento };
      return this.obtenerPagina(0, 10, filtros).pipe(map(pagina => pagina.content));
    }
}
