<div align="center">

  <img src="Frontend/src/assets/TeyaLogo.png" alt="TEYA / KABNIA Logo" width="140" />

  # TEYA / KABNIA — Plataforma E-Commerce de Bioinsumos

  **Plataforma web full-stack para la comercialización en línea de bioinsumos agrícolas, con gestión administrativa integral de productos, inventario, banners promocionales, usuarios, pedidos y reportes.**

  ![Angular](https://img.shields.io/badge/Angular_17.3.17-DD0031?style=for-the-badge&logo=angular&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
  ![RxJS](https://img.shields.io/badge/RxJS-B7178C?style=for-the-badge&logo=reactivex&logoColor=white)
  ![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
  ![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
  ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
  ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
  ![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)

  [Sitio en producción](https://kabnia.com) · [API Backend](https://teya-d5iz.onrender.com) · [Repositorio](https://github.com/AzielHC04/TEYA)

</div>

---

## Acerca del Proyecto

**TEYA / KABNIA** es una aplicación web *full-stack* desarrollada para la venta de insumos agrícolas orgánicos y la administración operativa del negocio desde un único ecosistema web.

* **Tienda para clientes:** Exploración de catálogo, banners dinámicos, carrito de compras, gestión de perfil y direcciones de envío.
* **Panel administrativo:** Control de inventario, alta y edición de productos, gestión de banners promocionales en inicio, administración de usuarios, seguimiento de pedidos y generación de reportes.

---

## Funcionalidades Principales

### Tienda (Frontend — Cliente)
* **Inicio dinámico (`/home`):** Carrusel promocional conectado en tiempo real al backend, además de secciones destacadas de *Los más comprados* y *Últimos agregados*.
* **Catálogo (`/products`):** Filtrado por categorías (`Microorganismos`, `Fungicidas`, `Insecticidas`, `Adherentes`, `Antiestresantes`), visualización de precios, descuentos y disponibilidad de envío gratis.
* **Carrito de compras (`/carrito`):** Gestión de cantidades, resumen y flujo de compra.
* **Mi perfil (`/miperfil`):** Información de usuario, foto de perfil y gestión de direcciones.
* **Nosotros (`/nosotros`):** Información institucional y soporte técnico.

### Panel de Administración (`/admin`)
* **Productos e inventario:** Registro, edición, control de stock, descuentos porcentuales, etiquetas promocionales y tabla general de inventario.
* **Banners promocionales (CRUD):** Creación, edición de título/subtítulo/orden, reemplazo de imagen y eliminación con redimensionamiento automático a `1600 × 550 px` antes de subir a Cloudinary.
* **Usuarios:** Consulta y administración de cuentas registradas.
* **Pedidos, envíos y reportes:** Seguimiento de órdenes y generación de reportes de ventas.

---

## Arquitectura y Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | Angular 17.3.17, TypeScript, HTML5, CSS3, RxJS |
| **Backend** | NestJS, TypeScript, Multer |
| **Base de datos y ORM** | PostgreSQL, Supabase, Prisma ORM |
| **Almacenamiento multimedia** | Cloudinary |
| **Despliegue Backend** | Render |

---

## Estructura del Proyecto

```text
Teya/
├── Backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20260929202844_init
│   │   │   ├── 20261105214630_add_users_and_orders
│   │   │   └── 20261109020913_add_addresses_and_user_fields
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── addresses/       # Gestión de direcciones de envío
│   │   ├── orders/          # Pedidos y compras
│   │   ├── prisma/          # Servicio y módulo de conexión Prisma
│   │   ├── productos/       # Catálogo, banners y CloudinaryService
│   │   ├── users/           # Usuarios y autenticación
│   │   ├── app.module.ts
│   │   └── main.ts
│   └── package.json
│
├── Frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/
│   │   │   │   ├── guards/  # Protección de rutas
│   │   │   │   └── service/ # Servicios HTTP (productos, banners, auth, etc.)
│   │   │   ├── pages/
│   │   │   │   ├── admin/
│   │   │   │   ├── carrito/
│   │   │   │   ├── home/
│   │   │   │   ├── miperfil/
│   │   │   │   ├── nosotros/
│   │   │   │   └── products/
│   │   │   ├── shared/
│   │   │   │   └── navbar/
│   │   │   ├── app.config.ts
│   │   │   └── app.routes.ts
│   │   └── assets/
│   └── package.json
│
└── README.md