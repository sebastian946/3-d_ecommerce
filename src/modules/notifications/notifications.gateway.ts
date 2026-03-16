// ============================================
// src/modules/notifications/notifications.gateway.ts
// ============================================
// ⭐ GATEWAY DE WEBSOCKETS ⭐
//
// Este es el componente central de comunicación en tiempo real.
// Usa Socket.IO bajo el capó y maneja:
//   - Conexión/desconexión de usuarios
//   - Autenticación por JWT en el handshake
//   - Salas privadas por usuario (para notificaciones personales)
//   - Salas por producto (para actualizaciones del modelo 3D)
//   - Mensajería en tiempo real entre comprador y vendedor
//
// CÓMO FUNCIONA:
// 1. El frontend se conecta con: io('ws://localhost:3000', { auth: { token: 'jwt...' } })
// 2. El gateway valida el JWT y asocia el socket al userId
// 3. El usuario se une automáticamente a su sala privada: 'user:{userId}'
// 4. El backend puede enviar eventos a usuarios específicos en cualquier momento

import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../config/prisma.service';

// Extender el tipo Socket para incluir datos del usuario
interface AuthenticatedSocket extends Socket {
  userId?: string;
  userEmail?: string;
}

@WebSocketGateway({
  // Configuración del WebSocket
  cors: {
    origin: [
      'http://localhost:3001',
      'http://localhost:5173',
      'https://tu-dominio.com',
    ],
    credentials: true,
  },
  namespace: '/', // Namespace raíz
  transports: ['websocket', 'polling'], // WebSocket primero, polling como fallback
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  // Mapa de usuarios conectados: userId -> Set<socketId>
  // Un usuario puede tener múltiples conexiones (tabs, dispositivos)
  private connectedUsers = new Map<string, Set<string>>();

  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  // ─── INICIALIZACIÓN ───
  afterInit() {
    this.logger.log('🔌 WebSocket Gateway inicializado');
  }

  // ─── NUEVA CONEXIÓN ───
  async handleConnection(client: AuthenticatedSocket) {
    try {
      // 1. Extraer y validar el JWT del handshake
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        throw new UnauthorizedException('Token no proporcionado');
      }

      const payload = this.jwtService.verify(token);
      const userId = payload.sub;

      // 2. Verificar que el usuario existe y está activo
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, isActive: true },
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException('Usuario no válido');
      }

      // 3. Asociar datos del usuario al socket
      client.userId = userId;
      client.userEmail = user.email;

      // 4. Unir al usuario a su sala privada
      client.join(`user:${userId}`);

      // 5. Registrar la conexión
      if (!this.connectedUsers.has(userId)) {
        this.connectedUsers.set(userId, new Set());
      }
      this.connectedUsers.get(userId)!.add(client.id);

      this.logger.log(
        `✅ Usuario ${user.email} conectado (socket: ${client.id}) ` +
        `[${this.connectedUsers.get(userId)!.size} conexión(es)]`,
      );

      // 6. Enviar confirmación al cliente
      client.emit('connected', {
        message: 'Conectado al servidor de notificaciones',
        userId,
      });

    } catch (error) {
      this.logger.warn(`❌ Conexión rechazada: ${error.message}`);
      client.emit('error', { message: 'Autenticación fallida' });
      client.disconnect();
    }
  }

  // ─── DESCONEXIÓN ───
  handleDisconnect(client: AuthenticatedSocket) {
    if (client.userId) {
      const userSockets = this.connectedUsers.get(client.userId);
      if (userSockets) {
        userSockets.delete(client.id);
        if (userSockets.size === 0) {
          this.connectedUsers.delete(client.userId);
        }
      }
      this.logger.log(`👋 Usuario ${client.userEmail} desconectado`);
    }
  }

  // ════════════════════════════════════════════
  // EVENTOS QUE EL CLIENTE PUEDE ENVIAR
  // ════════════════════════════════════════════

  // ─── Unirse a la sala de un producto (para ver actualizaciones del modelo 3D) ───
  @SubscribeMessage('product:join')
  handleJoinProduct(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { productId: string },
  ) {
    client.join(`product:${data.productId}`);
    this.logger.log(
      `👁️ Usuario ${client.userEmail} observando producto ${data.productId}`,
    );
    return { event: 'product:joined', data: { productId: data.productId } };
  }

  // ─── Salir de la sala de un producto ───
  @SubscribeMessage('product:leave')
  handleLeaveProduct(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { productId: string },
  ) {
    client.leave(`product:${data.productId}`);
    return { event: 'product:left', data: { productId: data.productId } };
  }

  // ─── Enviar mensaje directo (chat comprador ↔ vendedor) ───
  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: { receiverId: string; productId?: string; content: string },
  ) {
    if (!client.userId) return;

    // Guardar mensaje en la base de datos
    const message = await this.prisma.message.create({
      data: {
        senderId: client.userId,
        receiverId: data.receiverId,
        productId: data.productId,
        content: data.content,
      },
      include: {
        sender: {
          select: { id: true, firstName: true, avatarUrl: true },
        },
      },
    });

    // Enviar al receptor en tiempo real
    this.server.to(`user:${data.receiverId}`).emit('message:received', {
      id: message.id,
      sender: message.sender,
      content: message.content,
      productId: data.productId,
      createdAt: message.createdAt,
    });

    // Confirmar al emisor
    return { event: 'message:sent', data: { messageId: message.id } };
  }

  // ─── Marcar mensajes como leídos ───
  @SubscribeMessage('message:read')
  async handleMarkAsRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { messageIds: string[] },
  ) {
    if (!client.userId) return;

    await this.prisma.message.updateMany({
      where: {
        id: { in: data.messageIds },
        receiverId: client.userId,
      },
      data: { isRead: true },
    });

    return { event: 'message:read:confirmed', data: { count: data.messageIds.length } };
  }

  // ─── Marcar notificaciones como leídas ───
  @SubscribeMessage('notifications:read')
  async handleReadNotifications(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { notificationIds: string[] },
  ) {
    if (!client.userId) return;

    await this.prisma.notification.updateMany({
      where: {
        id: { in: data.notificationIds },
        userId: client.userId,
      },
      data: { isRead: true },
    });

    return { event: 'notifications:read:confirmed' };
  }

  // ════════════════════════════════════════════
  // MÉTODOS PARA ENVIAR DESDE EL BACKEND
  // (Usados por otros servicios: productos, órdenes, etc.)
  // ════════════════════════════════════════════

  // ─── Enviar evento a un usuario específico ───
  sendToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  // ─── Enviar evento a todos los que observan un producto ───
  sendToProduct(productId: string, event: string, data: any) {
    this.server.to(`product:${productId}`).emit(event, data);
  }

  // ─── Broadcast a todos los usuarios conectados ───
  broadcast(event: string, data: any) {
    this.server.emit(event, data);
  }

  // ─── Verificar si un usuario está conectado ───
  isUserOnline(userId: string): boolean {
    return this.connectedUsers.has(userId);
  }

  // ─── Obtener cantidad de usuarios conectados ───
  getOnlineUsersCount(): number {
    return this.connectedUsers.size;
  }
}
