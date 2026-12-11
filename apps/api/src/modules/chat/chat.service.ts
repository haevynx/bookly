import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessStatus,
  type ChatMessageItem,
  ChatSenderRole,
  type ConversationItem,
} from '@bookly/shared-types';
import { saveBase64Image } from '../../common/utils/image-upload.util';
import { PrismaService } from '../../database/prisma.service';
import { OpenConversationDto } from './dto/open-conversation.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';

const CONVERSATION_INCLUDE = {
  business: { select: { id: true, name: true, coverUrl: true } },
  branch: {
    select: {
      id: true,
      name: true,
      district: true,
      city: true,
      images: {
        where: { isCover: true },
        take: 1,
        select: { url: true },
      },
    },
  },
  lastBooking: { select: { id: true, bookingCode: true } },
} as const;

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async openConversation(
    customerId: string,
    dto: OpenConversationDto,
  ): Promise<ConversationItem> {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: dto.branchId,
        deletedAt: null,
        isActive: true,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: { id: true, businessId: true, name: true },
    });

    if (!branch) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy chi nhánh',
      });
    }

    let validBookingId: string | null = null;
    if (dto.bookingId) {
      const booking = await this.prisma.booking.findFirst({
        where: {
          id: dto.bookingId,
          customerId,
          branchId: branch.id,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (booking) {
        validBookingId = booking.id;
      }
    }

    const existing = await this.prisma.conversation.findUnique({
      where: {
        branchId_customerId: { branchId: branch.id, customerId },
      },
      include: CONVERSATION_INCLUDE,
    });

    if (existing) {
      if (validBookingId && existing.lastBookingId !== validBookingId) {
        const updated = await this.prisma.conversation.update({
          where: { id: existing.id },
          data: { lastBookingId: validBookingId },
          include: CONVERSATION_INCLUDE,
        });
        return this.serializeConversation(updated);
      }
      return this.serializeConversation(existing);
    }

    const welcomeText = `Xin chào! ${branch.name} có thể hỗ trợ tư vấn kiểu tóc hoặc lịch hẹn gì cho bạn?`;
    const created = await this.prisma.conversation.create({
      data: {
        businessId: branch.businessId,
        branchId: branch.id,
        customerId,
        lastBookingId: validBookingId,
        lastMessageText: welcomeText,
        lastMessageAt: new Date(),
        customerUnreadCount: 0,
        messages: {
          create: {
            senderRole: ChatSenderRole.SHOP,
            content: welcomeText,
          },
        },
      },
      include: CONVERSATION_INCLUDE,
    });

    return this.serializeConversation(created);
  }

  async listMyConversations(customerId: string): Promise<{
    conversations: ConversationItem[];
    totalUnread: number;
  }> {
    const rows = await this.prisma.conversation.findMany({
      where: { customerId },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      include: CONVERSATION_INCLUDE,
    });

    const conversations = rows.map((row) => this.serializeConversation(row));
    const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    return { conversations, totalUnread };
  }

  async listConversationMessages(
    customerId: string,
    conversationId: string,
  ): Promise<{
    conversation: ConversationItem;
    messages: ChatMessageItem[];
  }> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, customerId },
      include: CONVERSATION_INCLUDE,
    });

    if (!conversation) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy hội thoại',
      });
    }

    if (conversation.customerUnreadCount > 0) {
      await this.prisma.conversation.update({
        where: { id: conversation.id },
        data: { customerUnreadCount: 0 },
      });
      conversation.customerUnreadCount = 0;
    }

    const messages = await this.prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 100,
      include: {
        senderUser: { select: { fullName: true } },
      },
    });

    return {
      conversation: this.serializeConversation(conversation),
      messages: messages.map((m) =>
        this.serializeMessage(m, conversation.branch.name),
      ),
    };
  }

  async sendCustomerMessage(
    customerId: string,
    conversationId: string,
    dto: SendChatMessageDto,
  ): Promise<ChatMessageItem> {
    const content = dto.content?.trim() || null;
    if (!content && !dto.imageDataUrl && !dto.mediaUrl) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Vui lòng nhập nội dung tin nhắn hoặc chọn ảnh/video.',
      });
    }

    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, customerId },
      include: {
        branch: { select: { name: true } },
      },
    });
    if (!conversation) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy hội thoại',
      });
    }

    let imageUrl: string | null = dto.mediaUrl?.trim() || null;
    if (!imageUrl && dto.imageDataUrl) {
      imageUrl = await saveBase64Image({
        dataUrl: dto.imageDataUrl,
        subdir: 'chat',
        prefix: customerId.slice(0, 8),
        maxBytes: 2 * 1024 * 1024,
      });
    }

    const isVideo = Boolean(imageUrl && /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(imageUrl));
    const previewText = content
      ? content.slice(0, 280)
      : isVideo
        ? 'Đã gửi một video'
        : 'Đã gửi một hình ảnh';

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: {
          conversationId: conversation.id,
          senderUserId: customerId,
          senderRole: ChatSenderRole.CUSTOMER,
          content,
          imageUrl,
        },
        include: {
          senderUser: { select: { fullName: true } },
        },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageText: previewText,
          lastMessageAt: created.createdAt,
          shopUnreadCount: { increment: 1 },
          customerUnreadCount: 0,
        },
      });

      return created;
    });

    return this.serializeMessage(message, conversation.branch.name);
  }

  async listBusinessConversations(businessId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { businessId },
      orderBy: { lastMessageAt: 'desc' },
      take: 60,
      include: {
        ...CONVERSATION_INCLUDE,
        customer: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
      },
    });

    const conversations = rows.map((row) => ({
      ...this.serializeConversation(row),
      unreadCount: row.shopUnreadCount,
      customer: row.customer,
    }));
    const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    return { conversations, totalUnread };
  }

  async listBusinessConversationMessages(
    businessId: string,
    conversationId: string,
  ) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, businessId },
      include: {
        ...CONVERSATION_INCLUDE,
        customer: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Conversation not found in this business',
      });
    }

    if (conversation.shopUnreadCount > 0) {
      await this.prisma.conversation.update({
        where: { id: conversation.id },
        data: { shopUnreadCount: 0 },
      });
      conversation.shopUnreadCount = 0;
    }

    const messages = await this.prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 150,
      include: {
        senderUser: { select: { fullName: true } },
      },
    });

    return {
      conversation: {
        ...this.serializeConversation(conversation),
        unreadCount: 0,
        customer: conversation.customer,
      },
      messages: messages.map((m) =>
        this.serializeMessage(m, conversation.branch.name),
      ),
    };
  }

  async sendShopMessage(
    businessId: string,
    staffUserId: string,
    conversationId: string,
    dto: SendChatMessageDto,
  ): Promise<ChatMessageItem> {
    const content = dto.content?.trim() || null;
    if (!content && !dto.imageDataUrl && !dto.mediaUrl) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Message content or media is required',
      });
    }

    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, businessId },
      include: { branch: { select: { name: true } } },
    });
    if (!conversation) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Conversation not found in this business',
      });
    }

    let imageUrl: string | null = dto.mediaUrl?.trim() || null;
    if (!imageUrl && dto.imageDataUrl) {
      imageUrl = await saveBase64Image({
        dataUrl: dto.imageDataUrl,
        subdir: 'chat',
        prefix: staffUserId.slice(0, 8),
        maxBytes: 2 * 1024 * 1024,
      });
    }

    const isVideo = Boolean(imageUrl && /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(imageUrl));
    const previewText = content
      ? content.slice(0, 280)
      : isVideo
        ? 'Cửa hàng đã gửi một video'
        : 'Cửa hàng đã gửi một hình ảnh';

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: {
          conversationId: conversation.id,
          senderUserId: staffUserId,
          senderRole: ChatSenderRole.SHOP,
          content,
          imageUrl,
        },
        include: {
          senderUser: { select: { fullName: true } },
        },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageText: previewText,
          lastMessageAt: created.createdAt,
          customerUnreadCount: { increment: 1 },
          shopUnreadCount: 0,
        },
      });

      return created;
    });

    return this.serializeMessage(message, conversation.branch.name);
  }

  private serializeConversation(record: {
    id: string;
    businessId: string;
    branchId: string;
    lastBookingId: string | null;
    lastMessageText: string | null;
    lastMessageAt: Date;
    customerUnreadCount: number;
    business: { id: string; name: string; coverUrl: string | null };
    branch: {
      id: string;
      name: string;
      district: string;
      city: string;
      images: Array<{ url: string }>;
    };
    lastBooking: { id: string; bookingCode: string } | null;
  }): ConversationItem {
    return {
      id: record.id,
      businessId: record.businessId,
      businessName: record.business.name,
      branchId: record.branchId,
      branchName: record.branch.name,
      branchDistrict: record.branch.district,
      branchCity: record.branch.city,
      branchCoverUrl:
        record.branch.images[0]?.url ?? record.business.coverUrl ?? null,
      lastBookingId: record.lastBookingId,
      lastBookingCode: record.lastBooking?.bookingCode ?? null,
      lastMessageText: record.lastMessageText,
      lastMessageAt: record.lastMessageAt.toISOString(),
      unreadCount: record.customerUnreadCount,
    };
  }

  private serializeMessage(
    record: {
      id: string;
      conversationId: string;
      senderRole: string;
      content: string | null;
      imageUrl: string | null;
      createdAt: Date;
      senderUser: { fullName: string } | null;
    },
    branchName: string,
  ): ChatMessageItem {
    return {
      id: record.id,
      conversationId: record.conversationId,
      senderRole: record.senderRole as ChatSenderRole,
      senderName:
        record.senderRole === ChatSenderRole.SHOP
          ? branchName
          : (record.senderUser?.fullName ?? 'Bạn'),
      content: record.content,
      imageUrl: record.imageUrl,
      createdAt: record.createdAt.toISOString(),
    };
  }
}
