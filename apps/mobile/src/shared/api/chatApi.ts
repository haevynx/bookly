import type { ChatMessageItem, ConversationItem } from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const chatApi = {
  openConversation(payload: { branchId: string; bookingId?: string }) {
    return apiRequest<ConversationItem>('/chat/conversations', {
      method: 'POST',
      body: payload,
    });
  },

  listMyConversations() {
    return apiRequest<{
      conversations: ConversationItem[];
      totalUnread: number;
    }>('/chat/conversations');
  },

  listMessages(conversationId: string) {
    return apiRequest<{
      conversation: ConversationItem;
      messages: ChatMessageItem[];
    }>(`/chat/conversations/${conversationId}/messages`);
  },

  sendMessage(
    conversationId: string,
    payload: { content?: string; imageDataUrl?: string },
  ) {
    return apiRequest<ChatMessageItem>(
      `/chat/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },
};
