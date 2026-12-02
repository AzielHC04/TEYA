import {
  Injectable,
  UnauthorizedException,
  BadRequestException
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

import {
  RegisterDto,
  LoginDto,
  ChangePasswordDto
} from './users.dto';

import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {

  constructor(
    private prisma: PrismaService
  ) {}

  // ==========================================
  // OBTENER USUARIOS
  // ==========================================

  async obtenerUsuarios() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      }
    });
  }

  // ==========================================
  // REGISTRAR USUARIO
  // ==========================================

  async registrar(dto: RegisterDto) {
    const emailLimpio = dto.email.trim();

    // Verifica si existe sin importar mayúsculas o minúsculas
    const existe = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: emailLimpio,
          mode: 'insensitive'
        }
      }
    });

    if (existe) {
      throw new BadRequestException(
        'El correo electrónico ya está registrado.'
      );
    }

    const hashedPassword = await bcrypt.hash(
      dto.password,
      10
    );

    return this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: emailLimpio.toLowerCase(),
        password: hashedPassword,
        role: 'CLIENT'
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      }
    });
  }

  // ==========================================
  // INICIAR SESIÓN (ACEPTA MAYÚSCULAS Y MINÚSCULAS)
  // ==========================================

  async login(dto: LoginDto) {
    const emailLimpio = dto.email.trim();

    const user = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: emailLimpio,
          mode: 'insensitive'
        }
      }
    });

    if (!user) {
      throw new UnauthorizedException(
        'Credenciales inválidas.'
      );
    }

    const isMatch = await bcrypt.compare(
      dto.password,
      user.password
    );

    if (!isMatch) {
      throw new UnauthorizedException(
        'Credenciales inválidas.'
      );
    }

    return {
      mensaje: 'Inicio de sesión exitoso',
      usuario: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    };
  }

  // ==========================================
  // CAMBIAR CONTRASEÑA
  // ==========================================

  async cambiarContrasena(
    dto: ChangePasswordDto
  ) {
    if (
      typeof dto?.email !== 'string' ||
      typeof dto?.currentPassword !== 'string' ||
      typeof dto?.newPassword !== 'string'
    ) {
      throw new BadRequestException(
        'Debes proporcionar el correo y ambas contraseñas.'
      );
    }

    const email = dto.email.trim();
    const currentPassword = dto.currentPassword;
    const newPassword = dto.newPassword;

    const patronCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!patronCorreo.test(email)) {
      throw new BadRequestException(
        'Introduce un correo electrónico válido.'
      );
    }

    if (!currentPassword) {
      throw new BadRequestException(
        'La contraseña actual es obligatoria.'
      );
    }

    if (newPassword.length < 8) {
      throw new BadRequestException(
        'La nueva contraseña debe tener al menos 8 caracteres.'
      );
    }

    if (newPassword.length > 128) {
      throw new BadRequestException(
        'La nueva contraseña no puede superar 128 caracteres.'
      );
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'La nueva contraseña debe ser diferente de la actual.'
      );
    }

    const usuario = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: 'insensitive'
        }
      }
    });

    if (!usuario) {
      throw new UnauthorizedException(
        'No fue posible verificar las credenciales actuales.'
      );
    }

    const contrasenaCorrecta = await bcrypt.compare(
      currentPassword,
      usuario.password
    );

    if (!contrasenaCorrecta) {
      throw new UnauthorizedException(
        'No fue posible verificar las credenciales actuales.'
      );
    }

    const nuevoHash = await bcrypt.hash(
      newPassword,
      10
    );

    await this.prisma.user.update({
      where: {
        id: usuario.id
      },
      data: {
        password: nuevoHash
      }
    });

    return {
      mensaje: 'Contraseña actualizada correctamente.'
    };
  }

  // ==========================================
  // ELIMINAR USUARIO
  // ==========================================

  async eliminarUsuario(id: string) {
    return this.prisma.user.delete({
      where: {
        id
      }
    });
  }
}