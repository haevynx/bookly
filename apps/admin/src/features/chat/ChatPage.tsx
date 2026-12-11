import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Call,
  Gallery,
  MessageText,
  SearchNormal1,
  Send2,
  Shop,
} from '../../components/ui/Icons';
import { ChatSenderRole } from '@bookly/shared-types';
import { toast } from 'sonner';
import {
  isVideoUrl,
  MediaLightboxModal,
} from '../../components/ui/MediaUploader';
import {
  Badge,
  Button,
  Card,
  Skeleton,
} from '../../components/ui/primitives';
import { cn, getInitials } from '../../lib/utils';
import {
  adminApi,
  resolveAdminMediaUrl,
} from '../../shared/api/adminApi';

const SHOP_QUICK_REPLIES = [
  'Dạ tiệm đã nhận được tin nhắn, hẹn gặp bạn đúng giờ nhé!',
  'Kiểu tóc này thợ bên mình cắt khoảng 40 phút ạ, bạn cứ đặt lịch nhé.',
  'Không sao đâu ạ, tiệm sẽ giữ ghế thêm 15 phút cho bạn nhé!',
];

export function ChatPage({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const messagesFeedRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const convsQuery = useQuery({
    queryKey: ['admin-chat-conversations', businessId],
    queryFn: () => adminApi.listBusinessConversations(businessId),
    refetchInterval: 6_000,
  });

  const conversations = useMemo(() => {
    const raw = convsQuery.data?.conversations ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (c) =>
        c.customer.fullName.toLowerCase().includes(q) ||
        c.branchName.toLowerCase().includes(q) ||
        (c.lastMessageText ?? '').toLowerCase().includes(q),
    );
  }, [convsQuery.data?.conversations, search]);

  const activeConversationId = selectedId ?? conversations[0]?.id ?? null;

  const threadQuery = useQuery({
    queryKey: ['admin-chat-messages', businessId, activeConversationId],
    queryFn: () =>
      adminApi.listBusinessConversationMessages(
        businessId,
        activeConversationId!,
      ),
    enabled: Boolean(activeConversationId),
    refetchInterval: 4_000,
  });

  const [uploadingMedia, setUploadingMedia] = useState(false);

  const sendMutation = useMutation({
    mutationFn: (payload: {
      content?: string;
      imageDataUrl?: string;
      mediaUrl?: string;
    }) => adminApi.sendShopMessage(businessId, activeConversationId!, payload),
    onSuccess: () => {
      setDraft('');
      void queryClient.invalidateQueries({
        queryKey: ['admin-chat-messages', businessId, activeConversationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['admin-chat-conversations', businessId],
      });
    },
    onError: (err) => toast.error(err.message),
  });

  const messages = threadQuery.data?.messages ?? [];
  const activeConv =
    threadQuery.data?.conversation ??
    conversations.find((c) => c.id === activeConversationId) ??
    null;

  useEffect(() => {
    const el = messagesFeedRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, activeConversationId]);

  const handleSendText = (customText?: string) => {
    const content = (customText ?? draft).trim();
    if (!content || !activeConversationId || sendMutation.isPending) return;
    sendMutation.mutate({ content });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConversationId) return;

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isImage && !isVideo) {
      toast.error('Chỉ hỗ trợ Ảnh (JPG, PNG, WebP, GIF) hoặc Video (MP4, WebM, MOV)');
      return;
    }
    const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(
        isVideo
          ? 'Video vượt quá giới hạn 50 MB'
          : 'Ảnh vượt quá giới hạn 10 MB',
      );
      return;
    }

    setUploadingMedia(true);
    try {
      const uploaded = await adminApi.uploadMedia(file, 'chat');
      sendMutation.mutate({
        mediaUrl: uploaded.url,
        ...(draft.trim() ? { content: draft.trim() } : {}),
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tải tệp đính kèm',
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="text-[11px] font-bold tracking-[0.14em] text-atelier-brand uppercase">
          LIVE CUSTOMER MESSAGING
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-atelier-text sm:text-3xl">
          Tin nhắn khách hàng
        </h1>
        <p className="mt-1 text-sm text-atelier-muted">
          Tư vấn kiểu tóc, nhận ảnh mẫu từ ứng dụng Bookly Mobile và phản hồi
          tức thì
        </p>
      </div>

      <Card className="h-[calc(100vh-210px)] min-h-[560px] overflow-hidden p-0">
        <div className="grid h-full min-h-0 w-full flex-1 grid-cols-1 md:grid-cols-12">
          {/* Left Conversation List */}
          <div className="flex min-h-0 flex-col overflow-hidden border-b border-atelier-border md:col-span-4 md:border-r md:border-b-0">
            <div className="shrink-0 border-b border-atelier-border p-3.5">
              <div className="relative">
                <SearchNormal1
                  size={15}
                  color="currentColor"
                  variant="Linear"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-atelier-muted"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên khách hàng, chi nhánh..."
                  className="h-9.5 w-full rounded-xl border border-atelier-border-strong bg-atelier-bg pr-3 pl-9 text-xs text-atelier-text outline-none focus:border-atelier-brand"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 divide-y divide-atelier-border overflow-y-auto">
            {convsQuery.isLoading ? (
              <div className="space-y-3 p-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-xs text-atelier-muted">
                <MessageText size={28} color="currentColor" variant="Bulk" />
                <span>Chưa có khách hàng nào nhắn tin.</span>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={cn(
                      'flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors',
                      isSelected
                        ? 'bg-atelier-brand-soft/65'
                        : 'hover:bg-atelier-subtle/50',
                    )}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                      {getInitials(conv.customer.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-atelier-text">
                          {conv.customer.fullName}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-atelier-muted">
                          {new Date(conv.lastMessageAt).toLocaleTimeString(
                            'vi-VN',
                            { hour: '2-digit', minute: '2-digit' },
                          )}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-atelier-muted">
                        <Shop size={11} color="currentColor" variant="Linear" />
                        <span className="truncate">{conv.branchName}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-atelier-secondary-text">
                          {conv.lastMessageText ?? 'Bắt đầu trò chuyện...'}
                        </span>
                        {conv.unreadCount > 0 ? (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-atelier-brand px-1.5 text-[10.5px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Active Thread */}
        <div className="flex min-h-0 flex-col overflow-hidden bg-atelier-bg/40 md:col-span-8">
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-sm text-atelier-muted">
              <MessageText size={34} color="currentColor" variant="Bulk" />
              <span>Chọn một hội thoại bên trái để bắt đầu trả lời khách hàng</span>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-atelier-border bg-atelier-surface px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9.5 w-9.5 items-center justify-center rounded-full bg-atelier-brand-soft text-xs font-bold text-atelier-brand">
                    {getInitials(activeConv.customer.fullName)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-atelier-text">
                        {activeConv.customer.fullName}
                      </span>
                      {activeConv.lastBookingCode ? (
                        <Badge variant="brand">
                          {activeConv.lastBookingCode}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="text-xs text-atelier-muted">
                      {activeConv.branchName} · {activeConv.customer.email}
                    </div>
                  </div>
                </div>
                {activeConv.customer.phone ? (
                  <a
                    href={`tel:${activeConv.customer.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-atelier-border-strong bg-atelier-bg px-3 py-1.5 text-xs font-semibold text-atelier-text hover:border-atelier-brand"
                  >
                    <Call size={14} color="currentColor" variant="Bold" />
                    <span>{activeConv.customer.phone}</span>
                  </a>
                ) : null}
              </div>

              {/* Messages Feed */}
              <div
                ref={messagesFeedRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5"
              >
                {messages.map((msg) => {
                  const isShop = msg.senderRole === ChatSenderRole.SHOP;
                  const imgUrl = resolveAdminMediaUrl(msg.imageUrl);
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex',
                        isShop ? 'justify-end' : 'justify-start',
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[75%] space-y-1.5 rounded-2xl px-4 py-2.5 text-sm shadow-xs',
                          isShop
                            ? 'bg-atelier-brand text-white'
                            : 'border border-atelier-border bg-atelier-surface text-atelier-text',
                        )}
                      >
                        {imgUrl ? (
                          isVideoUrl(imgUrl) ? (
                            <video
                              src={imgUrl}
                              controls
                              playsInline
                              className="max-h-60 w-full max-w-[280px] rounded-xl bg-black"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setZoomImageUrl(imgUrl)}
                              className="block overflow-hidden rounded-xl"
                            >
                              <img
                                src={imgUrl}
                                alt="Ảnh đính kèm"
                                className="max-h-56 w-auto rounded-xl object-cover"
                              />
                            </button>
                          )
                        ) : null}
                        {msg.content ? (
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        ) : null}
                        <div
                          className={cn(
                            'text-right text-[10.5px]',
                            isShop ? 'text-white/75' : 'text-atelier-muted',
                          )}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Shop Replies */}
              <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-atelier-border bg-atelier-surface/60 px-4 py-2">
                {SHOP_QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => handleSendText(qr)}
                    disabled={sendMutation.isPending}
                    className="shrink-0 rounded-full border border-atelier-border bg-atelier-surface px-3 py-1 text-[11.5px] font-medium text-atelier-secondary-text hover:border-atelier-brand hover:text-atelier-brand"
                  >
                    {qr}
                  </button>
                ))}
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
                className="flex shrink-0 items-center gap-2.5 border-t border-atelier-border bg-atelier-surface p-3.5"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => {
                    void handleFileChange(e);
                  }}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sendMutation.isPending || uploadingMedia}
                  aria-label="Gửi ảnh hoặc video"
                >
                  <Gallery size={18} color="currentColor" variant="Bulk" />
                </Button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Nhập tin nhắn trả lời khách hàng..."
                  className="h-10 flex-1 rounded-xl border border-atelier-border-strong bg-atelier-bg px-3.5 text-sm text-atelier-text outline-none focus:border-atelier-brand"
                />
                <Button
                  type="submit"
                  variant="brand"
                  size="md"
                  disabled={!draft.trim() || sendMutation.isPending}
                >
                  <Send2 size={16} color="currentColor" variant="Bold" />
                  <span>Gửi</span>
                </Button>
              </form>
            </>
          )}
        </div>
        </div>
      </Card>

      <MediaLightboxModal
        url={zoomImageUrl}
        title="Ảnh / Video đính kèm"
        onClose={() => setZoomImageUrl(null)}
      />
    </div>
  );
}
