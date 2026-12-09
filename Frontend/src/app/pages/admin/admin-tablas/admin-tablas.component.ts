import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../../core/service/product.service';

@Component({
  selector: 'app-admin-tablas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-tablas.component.html',
  styleUrls: ['./admin-tablas.component.css']
})
export class AdminTablasComponent implements OnInit {
  private productService = inject(ProductService);

  productos: Product[] = [];
  productosFiltrados: Product[] = [];
  categoriaSeleccionada: string = 'Todas';

  cargando: boolean = false;
  mensajeExito: string = '';
  mensajeError: string = '';

  // Control del Modal de Edición Completa
  productoEditando: any = null;
  
  // Campos del formulario en el Modal
  editNombre: string = '';
  editCategoria: string = 'Microorganismos';
  editDescripcion: string = '';
  editDosisUso: string = '';
  editComposicionGarantizada: string = '';
  editPrecio: number = 0;
  
  editTieneDescuento: boolean = false;
  editPorcentajeDescuento: number = 0;

  editStock: number = 0;
  editStockInicial: number = 0;
  editEnvioGratis: boolean = false;
  editMasComprado: boolean = false;
  editUltimoAgregado: boolean = false;

  // Imagen nueva (opcional al editar)
  archivoImagen: File | null = null;
  vistaPrevia: string | null = null;

  ngOnInit(): void {
    this.cargarProductos();
  }

  cargarProductos(): void {
    this.cargando = true;
    this.productService.getProductos().subscribe({
      next: (data: Product[]) => {
        this.productos = data;
        this.filtrarPorCategoria(this.categoriaSeleccionada);
        this.cargando = false;
      },
      error: (err: any) => {
        console.error(err);
        this.cargando = false;
        this.mensajeError = 'Error al cargar el inventario.';
      }
    });
  }

  calcularPorcentajeStock(prod: any): number {
    const inicial = prod.stockInicial && prod.stockInicial > 0 ? prod.stockInicial : prod.stock;
    if (!inicial || inicial <= 0) return 0;
    const porcentaje = Math.round((prod.stock / inicial) * 100);
    return Math.min(100, Math.max(0, porcentaje));
  }

  obtenerClaseStock(prod: any): string {
    const porcentaje = this.calcularPorcentajeStock(prod);
    if (porcentaje <= 25) return 'stock-bajo';
    if (porcentaje <= 60) return 'stock-medio';
    return 'stock-bueno';
  }

  private normalizarTexto(texto: string): string {
    if (!texto) return '';
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  filtrarPorCategoria(categoria: string): void {
    this.categoriaSeleccionada = categoria;
    const catNormalizada = this.normalizarTexto(categoria);

    if (catNormalizada === 'todas' || catNormalizada === 'todos') {
      this.productosFiltrados = [...this.productos];
    } else {
      this.productosFiltrados = this.productos.filter(
        p => this.normalizarTexto(p.categoria) === catNormalizada
      );
    }
  }

  get precioFinalEdit(): number {
    if (!this.editPrecio) return 0;
    if (this.editTieneDescuento && this.editPorcentajeDescuento > 0) {
      const descuento = (this.editPrecio * this.editPorcentajeDescuento) / 100;
      return Number((this.editPrecio - descuento).toFixed(2));
    }
    return this.editPrecio;
  }

  // Abrir modal y cargar los datos actuales del producto
  abrirModalEditar(producto: any): void {
    this.productoEditando = producto;
    this.editNombre = producto.nombre;
    this.editCategoria = producto.categoria || 'Microorganismos';
    this.editDescripcion = producto.descripcion || '';
    this.editDosisUso = producto.dosisUso || '';
    this.editComposicionGarantizada = producto.composicionGarantizada || '';
    this.editPrecio = producto.precioAnterior ? producto.precioAnterior : producto.precio;
    
    if (producto.descuento) {
      this.editTieneDescuento = true;
      const numDesc = parseInt(producto.descuento.replace('% OFF', '').trim());
      this.editPorcentajeDescuento = isNaN(numDesc) ? 0 : numDesc;
    } else {
      this.editTieneDescuento = false;
      this.editPorcentajeDescuento = 0;
    }

    this.editStock = producto.stock;
    this.editStockInicial = producto.stockInicial || producto.stock;
    this.editEnvioGratis = producto.envioGratis;
    this.editMasComprado = producto.masComprado;
    this.editUltimoAgregado = producto.ultimoAgregado;

    this.archivoImagen = null;
    this.vistaPrevia = producto.imagen;
  }

  cerrarModal(): void {
    this.productoEditando = null;
    this.archivoImagen = null;
    this.vistaPrevia = null;
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.archivoImagen = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.vistaPrevia = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  guardarCambiosProducto(): void {
    if (!this.productoEditando) return;

    const formData = new FormData();
    formData.append('nombre', this.editNombre);
    formData.append('categoria', this.editCategoria);
    formData.append('descripcion', this.editDescripcion);
    formData.append('dosisUso', this.editDosisUso);
    formData.append('composicionGarantizada', this.editComposicionGarantizada);

    if (this.editTieneDescuento && this.editPorcentajeDescuento > 0) {
      formData.append('precio', this.precioFinalEdit.toString());
      formData.append('precioAnterior', this.editPrecio.toString());
      formData.append('descuento', `${this.editPorcentajeDescuento}% OFF`);
    } else {
      formData.append('precio', this.editPrecio.toString());
      formData.append('precioAnterior', '');
      formData.append('descuento', '');
    }

    formData.append('stock', this.editStock.toString());
    formData.append('stockInicial', this.editStockInicial.toString());
    formData.append('envioGratis', this.editEnvioGratis.toString());
    formData.append('masComprado', this.editMasComprado.toString());
    formData.append('ultimoAgregado', this.editUltimoAgregado.toString());

    if (this.archivoImagen) {
      formData.append('file', this.archivoImagen);
    }

    this.productService.actualizarProducto(this.productoEditando.id, formData).subscribe({
      next: () => {
        this.mensajeExito = '¡Producto actualizado correctamente!';
        this.cerrarModal();
        this.cargarProductos();
        setTimeout(() => this.mensajeExito = '', 4000);
      },
      error: (err: any) => {
        console.error(err);
        this.mensajeError = 'Error al actualizar el producto.';
        setTimeout(() => this.mensajeError = '', 4000);
      }
    });
  }

  eliminarProducto(id: string): void {
    if (confirm('¿Estás seguro de que deseas eliminar este producto del inventario?')) {
      this.productService.eliminarProducto(id).subscribe({
        next: () => {
          this.mensajeExito = 'Producto eliminado con éxito.';
          this.cargarProductos();
          setTimeout(() => this.mensajeExito = '', 4000);
        },
        error: (err: any) => {
          console.error(err);
          this.mensajeError = 'No se pudo eliminar el producto.';
        }
      });
    }
  }
}