import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../../core/service/product.service';
import { BannerService, BannerPromocional } from '../../../core/service/banner.service';

type VistaProductos = 'registrar' | 'banners';

@Component({
  selector: 'app-admin-productos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-productos.component.html',
  styleUrl: './admin-productos.component.css'
})
export class AdminProductosComponent implements OnInit {
  private productService = inject(ProductService);
  private bannerService = inject(BannerService);
  private route = inject(ActivatedRoute);

  vistaActiva: VistaProductos = 'registrar';

  // =========================================================
  // PROPIEDADES ORIGINALES DEL FORMULARIO DE PRODUCTOS
  // =========================================================
  nombre: string = '';
  categoria: string = 'Microorganismos';
  stock: number | null = null;
  precio: number | null = null;

  tieneDescuento: boolean = false;
  porcentajeDescuento: number | null = null;

  descripcion: string = '';
  dosisUso: string = '';
  composicionGarantizada: string = '';

  envioGratis: boolean = false;
  masComprado: boolean = false;
  ultimoAgregado: boolean = false;

  archivoSeleccionado: File | null = null;
  vistaPrevia: string | null = null;
  cargando: boolean = false;

  mensajeExito: string = '';
  mensajeError: string = '';

  // =========================================================
  // PROPIEDADES DE BANNERS PROMOCIONALES (CREAR Y EDITAR)
  // =========================================================
  banners: BannerPromocional[] = [];
  cargandoBanners: boolean = false;
  guardandoBanner: boolean = false;

  bannerEditandoId: string | null = null;

  formBanner = {
    titulo: '',
    subtitulo: '',
    orden: 1
  };
  bannerImagenFile: File | null = null;
  bannerPreviewUrl: string | null = null;

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.vistaActiva = params['vista'] === 'banners' ? 'banners' : 'registrar';
      this.mensajeExito = '';
      this.mensajeError = '';

      if (this.vistaActiva === 'banners') {
        this.cancelarEdicionBanner();
        this.cargarBanners();
      }
    });
  }

  get precioFinal(): number {
    const base = Number(this.precio || 0);
    if (!this.tieneDescuento || !this.porcentajeDescuento || this.porcentajeDescuento <= 0) {
      return base;
    }
    const descuento = base * (this.porcentajeDescuento / 100);
    return Math.max(0, base - descuento);
  }

  // =========================================================
  // MÉTODOS ORIGINALES DE REGISTRO DE PRODUCTO
  // =========================================================
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.archivoSeleccionado = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        this.vistaPrevia = reader.result as string;
      };
      reader.readAsDataURL(this.archivoSeleccionado);
    }
  }

  onSubmit(): void {
    if (this.cargando) return;

    this.mensajeExito = '';
    this.mensajeError = '';

    if (!this.nombre.trim() || this.precio === null || this.stock === null) {
      this.mensajeError = 'Por favor completa los campos obligatorios (*).';
      return;
    }

    this.cargando = true;

    const formData = new FormData();
    formData.append('nombre', this.nombre.trim());
    formData.append('categoria', this.categoria);
    formData.append('stock', String(this.stock));
    formData.append('precio', String(this.tieneDescuento ? this.precioFinal : this.precio));

    if (this.tieneDescuento && this.porcentajeDescuento) {
      formData.append('precioAnterior', String(this.precio));
      formData.append('descuento', `${this.porcentajeDescuento}% OFF`);
    }

    formData.append('descripcion', this.descripcion.trim());
    formData.append('dosisUso', this.dosisUso.trim());
    formData.append('composicionGarantizada', this.composicionGarantizada.trim());
    formData.append('envioGratis', String(this.envioGratis));
    formData.append('masComprado', String(this.masComprado));
    formData.append('ultimoAgregado', String(this.ultimoAgregado));

    if (this.archivoSeleccionado) {
      formData.append('imagen', this.archivoSeleccionado);
    }

    this.productService.createProduct(formData).subscribe({
      next: () => {
        this.cargando = false;
        this.mensajeExito = 'Producto registrado correctamente en el catálogo.';
        this.limpiarFormularioProducto();
        setTimeout(() => (this.mensajeExito = ''), 4000);
      },
      error: (err: any) => {
        console.error(err);
        this.cargando = false;
        this.mensajeError = 'Ocurrió un error al registrar el producto.';
      }
    });
  }

  private limpiarFormularioProducto(): void {
    this.nombre = '';
    this.categoria = 'Microorganismos';
    this.stock = null;
    this.precio = null;
    this.tieneDescuento = false;
    this.porcentajeDescuento = null;
    this.descripcion = '';
    this.dosisUso = '';
    this.composicionGarantizada = '';
    this.envioGratis = false;
    this.masComprado = false;
    this.ultimoAgregado = false;
    this.archivoSeleccionado = null;
    this.vistaPrevia = null;
  }

  // =========================================================
  // MÉTODOS DE BANNERS PROMOCIONALES (CREAR, EDITAR, ELIMINAR)
  // =========================================================
  cargarBanners(): void {
    this.cargandoBanners = true;
    this.bannerService.obtenerBanners().subscribe({
      next: (lista: BannerPromocional[]) => {
        this.banners = lista;
        if (!this.bannerEditandoId) {
          this.formBanner.orden = lista.length + 1;
        }
        this.cargandoBanners = false;
      },
      error: (err: any) => {
        console.error(err);
        this.cargandoBanners = false;
        this.mensajeError = 'No se pudieron cargar los banners promocionales.';
      }
    });
  }

  onArchivoBannerSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.bannerImagenFile = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        this.bannerPreviewUrl = reader.result as string;
      };
      reader.readAsDataURL(this.bannerImagenFile);
    }
  }

  iniciarEdicionBanner(banner: BannerPromocional): void {
    this.mensajeError = '';
    this.mensajeExito = '';
    this.bannerEditandoId = banner.id;
    this.formBanner = {
      titulo: banner.titulo,
      subtitulo: banner.subtitulo,
      orden: banner.orden
    };
    this.bannerImagenFile = null;
    this.bannerPreviewUrl = banner.imagenUrl;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicionBanner(): void {
    this.bannerEditandoId = null;
    this.formBanner = {
      titulo: '',
      subtitulo: '',
      orden: this.banners.length + 1
    };
    this.bannerImagenFile = null;
    this.bannerPreviewUrl = null;
  }

  guardarBanner(): void {
    if (this.guardandoBanner) return;

    this.mensajeError = '';
    this.mensajeExito = '';

    if (!this.bannerEditandoId && !this.bannerImagenFile) {
      this.mensajeError = 'Selecciona una imagen panorámica para el banner promocional.';
      return;
    }

    this.guardandoBanner = true;

    if (this.bannerEditandoId) {
      this.bannerService
        .actualizarBanner(this.bannerEditandoId, {
          titulo: this.formBanner.titulo || 'Promoción KABNIA',
          subtitulo: this.formBanner.subtitulo || '',
          orden: this.formBanner.orden || 1,
          archivo: this.bannerImagenFile
        })
        .subscribe({
          next: () => {
            this.guardandoBanner = false;
            this.mensajeExito = 'Banner promocional actualizado correctamente.';
            this.cancelarEdicionBanner();
            this.cargarBanners();
            setTimeout(() => (this.mensajeExito = ''), 4000);
          },
          error: (err: any) => {
            console.error(err);
            this.guardandoBanner = false;
            this.mensajeError = 'No se pudo actualizar el banner promocional.';
          }
        });
    } else {
      this.bannerService
        .crearBanner({
          titulo: this.formBanner.titulo || 'Promoción KABNIA',
          subtitulo: this.formBanner.subtitulo || '',
          orden: this.formBanner.orden || this.banners.length + 1,
          archivo: this.bannerImagenFile!
        })
        .subscribe({
          next: () => {
            this.guardandoBanner = false;
            this.mensajeExito = 'Banner promocional publicado en la página de inicio.';
            this.cancelarEdicionBanner();
            this.cargarBanners();
            setTimeout(() => (this.mensajeExito = ''), 4000);
          },
          error: (err: any) => {
            console.error(err);
            this.guardandoBanner = false;
            this.mensajeError = 'No se pudo subir el banner promocional.';
          }
        });
    }
  }

  eliminarBanner(banner: BannerPromocional): void {
    if (!confirm(`¿Deseas quitar el banner "${banner.titulo}" de la página de inicio?`)) {
      return;
    }

    if (this.bannerEditandoId === banner.id) {
      this.cancelarEdicionBanner();
    }

    this.bannerService.eliminarBanner(banner.id).subscribe({
      next: () => {
        this.mensajeExito = 'Banner eliminado correctamente.';
        this.cargarBanners();
        setTimeout(() => (this.mensajeExito = ''), 3500);
      },
      error: (err: any) => {
        console.error(err);
        this.mensajeError = 'No se pudo eliminar el banner.';
      }
    });
  }
}