import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap, map } from 'rxjs';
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

  private adaptarImagenBanner(
    archivo: File,
    anchoObjetivo = 1600,
    altoObjetivo = 550
  ): Promise<File> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const urlTemporal = URL.createObjectURL(archivo);

      img.onload = () => {
        URL.revokeObjectURL(urlTemporal);

        const canvas = document.createElement('canvas');
        canvas.width = anchoObjetivo;
        canvas.height = altoObjetivo;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(archivo);
          return;
        }

        const escala = Math.max(anchoObjetivo / img.width, altoObjetivo / img.height);
        const anchoDibujo = img.width * escala;
        const altoDibujo = img.height * escala;
        const offsetX = (anchoObjetivo - anchoDibujo) / 2;
        const offsetY = (altoObjetivo - altoDibujo) / 2;

        ctx.drawImage(img, offsetX, offsetY, anchoDibujo, altoDibujo);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(archivo);
              return;
            }
            const nombreLimpio = archivo.name.replace(/\.[^/.]+$/, '') + '.jpg';
            resolve(new File([blob], nombreLimpio, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.88
        );
      };

      img.onerror = (err) => {
        URL.revokeObjectURL(urlTemporal);
        reject(err);
      };

      img.src = urlTemporal;
    });
  }

  private construirFormDataBanner(
    datos: { titulo: string; subtitulo: string; orden: number },
    imagen?: File
  ): FormData {
    const formData = new FormData();
    formData.append('nombre', datos.titulo.trim() || 'Banner Promocional');
    formData.append('descripcion', datos.subtitulo.trim());
    formData.append('precio', '0');
    formData.append('stock', String(datos.orden || 1));
    formData.append('categoria', BannerService.CATEGORIA_BANNER);
    formData.append('envioGratis', 'false');
    formData.append('masComprado', 'false');
    formData.append('ultimoAgregado', 'false');

    if (imagen) {
      formData.append('imagen', imagen);
    }

    return formData;
  }

  crearBanner(datos: {
    titulo: string;
    subtitulo: string;
    orden: number;
    archivo: File;
  }): Observable<Product> {
    return from(this.adaptarImagenBanner(datos.archivo)).pipe(
      switchMap((imagenAdaptada: File) => {
        const formData = this.construirFormDataBanner(datos, imagenAdaptada);
        return this.http.post<Product>(this.API_URL, formData);
      })
    );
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
    if (datos.archivo) {
      return from(this.adaptarImagenBanner(datos.archivo)).pipe(
        switchMap((imagenAdaptada: File) => {
          const formData = this.construirFormDataBanner(datos, imagenAdaptada);
          return this.http.put<Product>(`${this.API_URL}/${id}`, formData);
        })
      );
    }

    const formData = this.construirFormDataBanner(datos);
    return this.http.put<Product>(`${this.API_URL}/${id}`, formData);
  }

  eliminarBanner(id: string): Observable<any> {
    return this.http.delete(`${this.API_URL}/${id}`);
  }
}