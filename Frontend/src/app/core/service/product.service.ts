import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface Product {
  id: string;
  nombre: string;
  categoria: string;
  descripcion?: string;
  precio: number;
  precioAnterior?: number;
  descuento?: string;
  envioGratis: boolean;
  imagen: string;
  stock: number;
  masComprado: boolean;
  ultimoAgregado: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private apiUrl = 'https://teya-d5iz.onrender.com/productos';

  constructor(private http: HttpClient) {}

  createProduct(formData: FormData): Observable<Product> {
    return this.http.post<Product>(this.apiUrl, formData);
  }

  // Obtener todos los productos reales desde NestJS / Supabase (excluye banners del Home)
  getProductos(): Observable<Product[]> {
    return this.http.get<Product[]>(this.apiUrl).pipe(
      map((lista) => (lista || []).filter((p) => p.categoria !== '__BANNER_HOME__'))
    );
  }

  getProductoById(id: string): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/${id}`);
  }

  comprarProducto(id: string, cantidad: number = 1): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/comprar`, { cantidad });
  }

  actualizarProducto(id: string, formData: FormData): Observable<Product> {
    return this.http.put<Product>(`${this.apiUrl}/${id}`, formData);
  }

  eliminarProducto(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
}