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

  // ==========================================
  // DATOS PARA REGISTRO DE PRODUCTOS
  // ==========================================
  nuevoProducto = {
    nombre: '',
    descripcion: '',
    precio: null as number | null,
    stock: null as number | null,
    categoria: ''
  };

  categoriasDisponibles: string[] = [
    'Biofertilizantes',
    'Bioestimulantes',
    'Control Biológico',
    'Sustratos y Mejoradores',
    'Inoculantes',
    'Otros'
  ];

  imagenSeleccionada: File | null = null;
  vistaPreviaUrl: string | null = null;
  guardandoProducto: boolean = false;

  // ==========================================
  // DATOS PARA BANNERS PROMOCIONALES (CREAR Y EDITAR)
  // ==========================================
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

  mensajeExito: string = '';
  mensajeError: string = '';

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

  // ==========================================
  // MÉTODOS DE PRODUCTOS
  // ==========================================
  onArchivoProductoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.imagenSeleccionada = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        this.vistaPreviaUrl = reader.result as string;
      };
      reader.readAsDataURL(this.imagenSeleccionada);
    }
  }

  registrarProducto(): void {
    if (this.guardandoProducto) return;

    this.mensajeError = '';
    this.mensajeExito = '';

    if (
      !this.nuevoProducto.nombre.trim() ||
      this.nuevoProducto.precio === null ||
      this.nuevoProducto.stock === null ||
      !this.nuevoProducto.categoria
    ) {
      this.mensajeError = 'Completa todos los campos obligatorios del producto.';
      return;
    }

    this.guardandoProducto = true;

    const formData = new FormData();
    formData.append('nombre', this.nuevoProducto.nombre.trim());
    formData.append('descripcion', this.nuevoProducto.descripcion.trim());
    formData.append('precio', String(this.nuevoProducto.precio));
    formData.append('stock', String(this.nuevoProducto.stock));
    formData.append('categoria', this.nuevoProducto.categoria);

    if (this.imagenSeleccionada) {
      formData.append('imagen', this.imagenSeleccionada);
    }

    this.productService.createProduct(formData).subscribe({
      next: () => {
        this.guardandoProducto = false;
        this.mensajeExito = 'Producto registrado correctamente en el catálogo.';
        this.nuevoProducto = {
          nombre: '',
          descripcion: '',
          precio: null,
          stock: null,
          categoria: ''
        };
        this.imagenSeleccionada = null;
        this.vistaPreviaUrl = null;
        setTimeout(() => (this.mensajeExito = ''), 4000);
      },
      error: (err: any) => {
        console.error(err);
        this.guardandoProducto = false;
        this.mensajeError = 'Ocurrió un error al guardar el producto.';
      }
    });
  }

  // ==========================================
  // MÉTODOS DE BANNERS PROMOCIONALES (CREAR, EDITAR, ELIMINAR)
  // ==========================================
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