import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Product } from './product.service';

export interface BannerPromocional {
  id: string;
  titulo: string;
  subtitulo: string;
  imagenUrl: string;
  orden: number;
}

@Injectable({
  providedIn: 'root'
})
export class BannerService {
  private http = inject(HttpClient);
  private readonly API_URL = 'https://teya-d5iz.onrender.com/productos';
  public static readonly CATEGORIA_BANNER = '__BANNER_HOME__';

  obtenerBanners(): Observable<BannerPromocional[]> {
    return this.http.get<Product[]>(this.API_URL).pipe(
      map((items) =>
        (items || [])
          .filter((item) => item.categoria === BannerService.CATEGORIA_BANNER)
          .map((item) => ({
            id: item.id,
            titulo: item.nombre || 'Promoción KABNIA',
            subtitulo: item.descripcion || '',
            imagenUrl: item.imagen || '',
            orden: Number(item.stock ?? 1)
          }))
          .sort((a, b) => a.orden - b.orden)
      )
    );
  }

  crearBanner(datos: {
    titulo: string;
    subtitulo: string;
    orden: number;
    archivo: File;
  }): Observable<Product> {
    const formData = new FormData();
    formData.append('nombre', datos.titulo.trim() || 'Banner Promocional');
    formData.append('descripcion', datos.subtitulo.trim());
    formData.append('precio', '0');
    formData.append('stock', String(datos.orden || 1));
    formData.append('categoria', BannerService.CATEGORIA_BANNER);
    formData.append('imagen', datos.archivo);

    return this.http.post<Product>(this.API_URL, formData);
  }

  actualizarBanner(
    id: string,
    datos: {
      titulo: string;
      subtitulo: string;
      orden: number;
      archivo?: File | null;
    }
  ): Observable<Product> {
    const formData = new FormData();
    formData.append('nombre', datos.titulo.trim() || 'Banner Promocional');
    formData.append('descripcion', datos.subtitulo.trim());
    formData.append('precio', '0');
    formData.append('stock', String(datos.orden || 1));
    formData.append('categoria', BannerService.CATEGORIA_BANNER);

    if (datos.archivo) {
      formData.append('imagen', datos.archivo);
    }

    return this.http.put<Product>(`${this.API_URL}/${id}`, formData);
  }

  eliminarBanner(id: string): Observable<any> {
    return this.http.delete(`${this.API_URL}/${id}`);
  }
}