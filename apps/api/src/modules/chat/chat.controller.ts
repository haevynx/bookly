import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BusinessMemberRole } from '@bookly/shared-types';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ChatService } from './chat.service';
import { OpenConversationDto } from './dto/open-conversation.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';

@ApiTags('Chat')
@ApiBearerAuth()
@Controller()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('chat/conversations')
  @ApiOperation({ summary: 'Open or create a 1-on-1 conversation with a branch' })
  @ApiCreatedResponse({ description: 'Conversation opened' })
  async openConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: OpenConversationDto,
  ) {
    return this.chatService.openConversation(user.id, dto);
  }

  @Get('chat/conversations')
  @ApiOperation({ summary: 'List current customer conversations' })
  @ApiOkResponse({ description: 'Conversations returned' })
  async listMyConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listMyConversations(user.id);
  }

  @Get('chat/conversations/:conversationId/messages')
  @ApiOperation({
    summary: 'List messages in a customer conversation and mark as read',
  })
  @ApiOkResponse({ description: 'Conversation messages returned' })
  async listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' }))
    conversationId: string,
  ) {
    return this.chatService.listConversationMessages(user.id, conversationId);
  }

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post('chat/conversations/:conversationId/messages')
  @ApiOperation({ summary: 'Send a text or photo message to a shop' })
  @ApiCreatedResponse({ description: 'Message sent' })
  async sendCustomerMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' }))
    conversationId: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendCustomerMessage(user.id, conversationId, dto);
  }

  @Get('businesses/:businessId/chat/conversations')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List all customer conversations for a business' })
  @ApiOkResponse({ description: 'Business conversations returned' })
  async listBusinessConversations(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.chatService.listBusinessConversations(businessId);
  }

  @Get('businesses/:businessId/chat/conversations/:conversationId/messages')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({
    summary: 'List messages for a business conversation and mark shop unread as read',
  })
  @ApiOkResponse({ description: 'Business conversation messages returned' })
  async listBusinessConversationMessages(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' }))
    conversationId: string,
  ) {
    return this.chatService.listBusinessConversationMessages(
      businessId,
      conversationId,
    );
  }

  @Post('businesses/:businessId/chat/conversations/:conversationId/messages')
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'Reply to a customer conversation as shop staff' })
  @ApiCreatedResponse({ description: 'Shop reply sent' })
  async sendShopMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('conversationId', new ParseUUIDPipe({ version: '4' }))
    conversationId: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendShopMessage(
      businessId,
      user.id,
      conversationId,
      dto,
    );
  }
}
