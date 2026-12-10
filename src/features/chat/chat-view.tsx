import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import imageCompression from 'browser-image-compression';
import {
  Check,
  CheckCheck,
  ImagePlus,
  Info,
  Loader2,
  Lock,
  MessageCircleHeart,
  SendHorizontal,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';

import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import * as api from '@/features/puja/api';
import { pujaKeys, pujaQueries } from '@/features/puja/queries';
import { messageSchema, type Message } from '@/features/puja/schemas';
import { emitWithAck, useRealtime } from '@/features/realtime/puja-socket';
import { formatDay, formatTime, toDateKey } from '@/lib/format';
import { cn, errorMessage } from '@/lib/utils';

const PAGE = 30;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp'];

type Pages = InfiniteData<Message[], string | undefined>;

function newClientId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

/** Puts a message in the cache once, newest first (the socket, the ack and HTTP can all deliver it). */
function upsert(data: Pages | undefined, message: Message): Pages {
  const pages = data?.pages ?? [[]];
  const exists = pages.some((page) =>
    page.some(
      (m) =>
        m._id === message._id || (message.clientMessageId && m.clientMessageId === message.clientMessageId),
    ),
  );
  if (exists) {
    return {
      pageParams: data?.pageParams ?? [undefined],
      pages: pages.map((page) =>
        page.map((m) =>
          m._id === message._id || (message.clientMessageId && m.clientMessageId === message.clientMessageId)
            ? message
            : m,
        ),
      ),
    };
  }
  return {
    pageParams: data?.pageParams ?? [undefined],
    pages: [[message, ...(pages[0] ?? [])], ...pages.slice(1)],
  };
}

export interface ChatContext {
  role: 'user' | 'astrologer' | undefined;
  otherName: string;
  otherAvatar: string;
  otherTyping: boolean;
  writable: boolean;
  /** Opens the photo/video picker of the composer (the pandit's "Photo / video" button). */
  pickMedia: () => void;
}

interface ChatViewProps {
  bookingId: string;
  /** False while the chat is not open yet (a booking waiting for the pandit): no chat requests are made. */
  enabled?: boolean;
  /** The page header; it gets who the other side is. */
  renderHeader: (ctx: ChatContext) => ReactNode;
  /** Inside the scroll area, above the messages: the booking status card, "Was it done?" and so on. */
  top?: ReactNode;
  /** Above the composer while the chat can be written to (the pandit's Photo / video and Mark done). */
  renderActions?: (ctx: ChatContext) => ReactNode;
  /** Under the composer (call time left). */
  footer?: ReactNode;
  /** In place of the composer when the chat is read-only. */
  closedNote?: ReactNode;
  /** Shown instead of the composer when `enabled` is false. */
  disabledNote?: ReactNode;
  /** Text of the empty-chat hint. */
  emptyHint?: string;
}

/**
 * The pooja chat, laid out as one page: header, scrolling messages (with `top` above them), and the
 * composer. The user's booking page and the pandit's chat page both embed it.
 */
export function ChatView({
  bookingId,
  enabled = true,
  renderHeader,
  top,
  renderActions,
  footer,
  closedNote,
  disabledNote,
  emptyHint = 'Messages, photos and videos about this pooja appear here.',
}: ChatViewProps) {
  const queryClient = useQueryClient();
  const { socket, connected } = useRealtime();
  const thread = useQuery({ ...pujaQueries.thread(bookingId), enabled });
  const messages = useInfiniteQuery({
    queryKey: pujaKeys.messages(bookingId),
    queryFn: ({ pageParam }) => api.listMessages(bookingId, pageParam, PAGE),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last[last.length - 1]?.createdAt),
    staleTime: Infinity,
    enabled,
  });
  const [otherTyping, setOtherTyping] = useState(false);
  // "Photo / video" outside the composer asks it to open its picker (the composer owns the input).
  const [pickRequest, setPickRequest] = useState(0);

  const role = thread.data?.role;
  const otherName = (role === 'user' ? thread.data?.providerName : thread.data?.userName) ?? '';
  const otherAvatar = (role === 'user' ? thread.data?.providerAvatar : thread.data?.userAvatar) ?? '';
  const writable = Boolean(enabled && thread.data?.writable);
  const ctx: ChatContext = {
    role,
    otherName,
    otherAvatar,
    otherTyping,
    writable,
    pickMedia: () => setPickRequest((n) => n + 1),
  };

  const addMessage = useCallback(
    (message: Message) =>
      queryClient.setQueryData<Pages>(pujaKeys.messages(bookingId), (old) => upsert(old, message)),
    [queryClient, bookingId],
  );

  // Join the booking's room for live messages and typing.
  useEffect(() => {
    if (!enabled || !socket || !connected) return;
    void emitWithAck(socket, 'register', { threadId: bookingId }).catch(() => undefined);
    const onMessage = (payload: unknown) => {
      const parsed = messageSchema.safeParse(payload);
      if (!parsed.success || parsed.data.threadId !== bookingId) return;
      addMessage(parsed.data);
      setOtherTyping(false);
      void api.markThreadRead(bookingId).catch(() => undefined);
      if (parsed.data.senderRole === 'system') {
        void queryClient.invalidateQueries({ queryKey: pujaKeys.thread(bookingId) });
        void queryClient.invalidateQueries({ queryKey: pujaKeys.booking(bookingId) });
      }
      // A photo or video counts toward "Mark done".
      if (parsed.data.messageType === 'image' || parsed.data.messageType === 'video')
        void queryClient.invalidateQueries({ queryKey: pujaKeys.booking(bookingId) });
    };
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    const onTyping = (payload: { threadId?: string; isTyping?: boolean }) => {
      if (payload.threadId !== bookingId) return;
      setOtherTyping(Boolean(payload.isTyping));
      clearTimeout(typingTimer);
      if (payload.isTyping) typingTimer = setTimeout(() => setOtherTyping(false), 5_000);
    };
    socket.on('receive_message', onMessage);
    socket.on('typing', onTyping);
    return () => {
      clearTimeout(typingTimer);
      socket.off('receive_message', onMessage);
      socket.off('typing', onTyping);
      socket.emit('leave_thread', { threadId: bookingId });
    };
  }, [enabled, socket, connected, bookingId, addMessage, queryClient]);

  // Opening the chat reads it.
  useEffect(() => {
    if (!thread.data) return;
    void api
      .markThreadRead(bookingId)
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: pujaKeys.bookings() }),
          queryClient.invalidateQueries({ queryKey: pujaKeys.threads() }),
        ]),
      )
      .catch(() => undefined);
  }, [thread.data, bookingId, queryClient]);

  // Oldest at the top for display.
  const list = [...(messages.data?.pages.flat() ?? [])].reverse();

  const scroller = useRef<HTMLDivElement>(null);
  const newestId = list[list.length - 1]?._id;
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [newestId]);

  const onSentMedia = (m: Message) => {
    addMessage(m);
    if (!m._id.startsWith('local-') && (m.messageType === 'image' || m.messageType === 'video'))
      void queryClient.invalidateQueries({ queryKey: pujaKeys.booking(bookingId) });
  };

  return (
    <div className="mx-auto flex h-svh w-full max-w-md flex-col bg-background">
      {renderHeader(ctx)}

      <div ref={scroller} className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3.5">
        {top && <div className="mb-1 flex flex-col gap-3">{top}</div>}
        {!enabled ? null : thread.isError ? (
          <QueryError error={thread.error} onRetry={() => void thread.refetch()} />
        ) : messages.isPending ? (
          <ChatSkeleton />
        ) : messages.isError ? (
          <QueryError error={messages.error} onRetry={() => void messages.refetch()} />
        ) : list.length === 0 ? (
          <div className="m-auto flex max-w-64 flex-col items-center gap-2 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-saffron-soft">
              <MessageCircleHeart className="size-7 text-saffron-text" strokeWidth={1.6} />
            </div>
            <p className="font-semibold">Say namaste</p>
            <p className="text-[13px] text-muted-foreground">{emptyHint}</p>
          </div>
        ) : (
          <>
            {messages.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                className="mb-2 self-center rounded-full"
                disabled={messages.isFetchingNextPage}
                onClick={() => void messages.fetchNextPage()}
              >
                {messages.isFetchingNextPage && <Loader2 className="animate-spin" />}
                Earlier messages
              </Button>
            )}
            {list.map((m, i) => {
              const prev = list[i - 1];
              const newDay =
                !prev || toDateKey(new Date(prev.createdAt)) !== toDateKey(new Date(m.createdAt));
              // Consecutive messages from the same side sit closer together.
              const sameSide = !newDay && prev?.senderRole === m.senderRole;
              return (
                <div key={m._id} className="contents">
                  {newDay && (
                    <span className="my-3 self-center text-xs font-semibold text-muted-foreground">
                      {formatDay(m.createdAt)}
                    </span>
                  )}
                  <MessageBubble message={m} mine={m.senderRole === role} tight={sameSide} />
                </div>
              );
            })}
            {otherTyping && (
              <span className="mt-2 self-start text-xs font-medium text-live-text">
                {otherName || 'They'} {otherName ? 'is' : 'are'} typing…
              </span>
            )}
          </>
        )}
      </div>

      {!enabled ? (
        disabledNote
      ) : thread.data ? (
        writable ? (
          <div className="flex flex-col gap-2.5 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-bar">
            {renderActions?.(ctx)}
            <Composer bookingId={bookingId} role={role} onSent={onSentMedia} pickRequest={pickRequest} />
            {footer}
          </div>
        ) : (
          (closedNote ?? (
            <div className="flex items-center justify-center gap-2 bg-white px-4 py-4 text-[13px] text-muted-foreground shadow-bar">
              <Lock className="size-4" />
              This chat is closed. You can still read it.
            </div>
          ))
        )
      ) : null}
    </div>
  );
}

function ChatSkeleton() {
  const rows = [
    { mine: false, w: 'w-40' },
    { mine: true, w: 'w-52' },
    { mine: false, w: 'w-56', h: 'h-14' },
    { mine: true, w: 'w-32' },
    { mine: true, w: 'w-60', h: 'h-40' },
  ];
  return (
    <div className="flex flex-1 flex-col justify-end gap-2" aria-busy="true" aria-label="Loading">
      {rows.map((r, i) => (
        <Skeleton
          key={i}
          className={cn(
            'rounded-2xl bg-card',
            r.w,
            r.h ?? 'h-10',
            r.mine ? 'self-end bg-primary-soft' : 'self-start',
          )}
        />
      ))}
    </div>
  );
}

function MessageBubble({ message: m, mine, tight }: { message: Message; mine: boolean; tight?: boolean }) {
  if (m.senderRole === 'system' || m.messageType === 'informative') {
    return (
      <div className="my-2 flex max-w-[92%] gap-2 self-center rounded-xl bg-elevated px-3.5 py-2 text-center text-[13px] leading-relaxed text-ink-soft">
        <Info className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
        <p>{m.message}</p>
      </div>
    );
  }
  // A photo or video still uploading (shown at once from the phone, like WhatsApp), or one that failed.
  const pending = m._id.startsWith('local-');
  const failed = pending && m.status === 'failed';
  const isMedia = (m.messageType === 'image' || m.messageType === 'video') && Boolean(m.fileLink);
  const overlay = pending && (
    <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-foreground/35">
      {failed ? (
        <span className="rounded-full bg-foreground/70 px-2.5 py-1 text-xs font-semibold text-background">
          Failed
        </span>
      ) : (
        <Loader2 className="size-8 animate-spin text-background" aria-label="Uploading" />
      )}
    </div>
  );
  // Media fills the bubble (WhatsApp style); a fixed width keeps tall or tiny images from breaking the layout.
  const mediaClass = 'block aspect-[4/5] w-full max-h-80 rounded-xl bg-muted object-cover';

  const meta = (
    <span
      className={cn(
        'flex items-center gap-1 text-[11px] leading-none',
        isMedia && !m.message
          ? 'absolute right-2.5 bottom-2.5 rounded-full bg-foreground/55 px-2 py-1 text-background'
          : 'self-end',
        !(isMedia && !m.message) && (mine ? 'text-white/65' : 'text-muted-foreground'),
      )}
    >
      {formatTime(m.createdAt)}
      {mine &&
        (failed ? (
          <span className="font-semibold text-danger-text">Not sent</span>
        ) : pending ? (
          <Loader2 className="size-3 animate-spin" />
        ) : m.status === 'read' ? (
          <CheckCheck className={cn('size-3.5', !(isMedia && !m.message) && 'text-saffron')} />
        ) : (
          <Check className="size-3.5" />
        ))}
    </span>
  );

  return (
    <div
      className={cn(
        'relative flex flex-col gap-1 text-[15px] leading-normal',
        tight ? 'mt-1' : 'mt-3',
        isMedia ? 'w-[64%] max-w-60 rounded-2xl p-1' : 'max-w-[78%] rounded-2xl px-3.5 py-2.5',
        mine
          ? 'self-end rounded-br-[4px] bg-ink text-white'
          : 'self-start rounded-bl-[4px] border border-border bg-white text-ink',
      )}
    >
      {m.messageType === 'image' && m.fileLink && (
        <div className="relative">
          {pending ? (
            <img src={m.fileLink} alt="" className={mediaClass} />
          ) : (
            <a href={m.fileLink} target="_blank" rel="noreferrer">
              <img src={m.fileLink} alt="Photo" className={mediaClass} loading="lazy" />
            </a>
          )}
          {overlay}
          {!m.message && meta}
        </div>
      )}
      {m.messageType === 'video' && m.fileLink && (
        <div className="relative">
          <video src={m.fileLink} controls={!pending} playsInline preload="metadata" className={mediaClass} />
          {overlay}
          {!m.message && meta}
        </div>
      )}
      {(m.messageType === 'image' || m.messageType === 'video') && !m.fileLink && (
        <span className="text-[13px] text-muted-foreground italic">
          {pending ? 'Uploading…' : 'Media no longer available'}
        </span>
      )}
      {m.message && (
        <span className={cn('break-words whitespace-pre-wrap', isMedia && 'px-2.5 pt-1')}>{m.message}</span>
      )}
      {(!isMedia || m.message) && <span className={cn(isMedia && 'px-2.5 pb-1.5', 'self-end')}>{meta}</span>}
    </div>
  );
}

function Composer({
  bookingId,
  role,
  onSent,
  pickRequest,
}: {
  bookingId: string;
  role: 'user' | 'astrologer' | undefined;
  onSent: (m: Message) => void;
  /** Bumped by the page's own Photo / video button: opens the picker. */
  pickRequest: number;
}) {
  const queryClient = useQueryClient();
  const { socket, connected } = useRealtime();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (pickRequest > 0) fileInput.current?.click();
  }, [pickRequest]);
  const typingSent = useRef(0);

  const deliver = async (
    body: {
      message?: string;
      messageType: 'text' | 'image' | 'video';
      fileLink?: string;
    },
    clientMessageId: string = newClientId(),
  ) => {
    // Socket first (as the app does); HTTP when the socket is down. Same clientMessageId, so never twice.
    if (socket && connected) {
      try {
        const ack = await emitWithAck<unknown>(socket, 'send_message', {
          threadId: bookingId,
          ...body,
          clientMessageId,
        });
        if (!ack.success) throw new Error(ack.message || 'Message not sent');
        const parsed = messageSchema.safeParse(ack.data);
        if (parsed.success) onSent(parsed.data);
        return;
      } catch (err) {
        if (!(err instanceof Error) || !/timed out|timeout/i.test(err.message)) throw err;
      }
    }
    onSent(await api.sendMessage(bookingId, { ...body, clientMessageId }));
  };

  const sendText = async () => {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    try {
      await deliver({ message, messageType: 'text' });
      setText('');
    } catch (err) {
      toast.error(errorMessage(err));
      void queryClient.invalidateQueries({ queryKey: pujaKeys.thread(bookingId) });
    } finally {
      setBusy(false);
    }
  };

  const sendFile = async (picked: File) => {
    const isImage = IMAGE_TYPES.includes(picked.type);
    const isVideo = VIDEO_TYPES.includes(picked.type);
    if (!isImage && !isVideo) {
      toast.error('Only photos (JPG, PNG, WEBP, HEIC) and videos (MP4, MOV, WEBM, 3GP) can be sent.');
      return;
    }
    if (fileInput.current) fileInput.current.value = '';
    const clientMessageId = newClientId();
    const caption = text.trim() || undefined;
    const preview = URL.createObjectURL(picked);
    const local: Message = {
      _id: `local-${clientMessageId}`,
      threadId: bookingId,
      sentBy: null,
      senderRole: role ?? 'user',
      message: caption ?? '',
      messageType: isImage ? 'image' : 'video',
      fileLink: preview,
      mimeType: picked.type,
      durationSeconds: 0,
      clientMessageId,
      status: 'uploading',
      createdAt: new Date().toISOString(),
    };
    onSent(local);
    setText('');

    try {
      let file: File = picked;
      if (isImage && picked.type !== 'image/heic' && picked.size > 1024 * 1024) {
        file = await imageCompression(picked, { maxSizeMB: 1, maxWidthOrHeight: 2048, useWebWorker: true });
      }
      const ticket = await api.requestUpload(bookingId, file.type, file.size);
      if (Number(ticket.maxSizeBytes) && file.size > Number(ticket.maxSizeBytes)) {
        throw new Error(
          `File is too large (max ${Math.round(Number(ticket.maxSizeBytes) / 1024 / 1024)} MB).`,
        );
      }
      const put = await fetch(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': ticket.contentType },
        body: file,
      });
      if (!put.ok) throw new Error(`Upload failed (${put.status}).`);
      await deliver(
        {
          messageType: isImage ? 'image' : 'video',
          fileLink: ticket.fileUrl,
          message: caption,
        },
        clientMessageId,
      );
      setTimeout(() => URL.revokeObjectURL(preview), 30_000);
    } catch (err) {
      onSent({ ...local, status: 'failed' });
      toast.error(errorMessage(err, 'Could not send the file'));
    }
  };

  const onType = (value: string) => {
    setText(value);
    // Tell the other side at most every 3 s.
    if (socket && connected && Date.now() - typingSent.current > 3_000) {
      typingSent.current = Date.now();
      socket.emit('typing', { threadId: bookingId, isTyping: true });
    }
  };

  return (
    <div className="flex items-end gap-2">
      <input
        ref={fileInput}
        type="file"
        accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(',')}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void sendFile(f);
        }}
      />
      {/* The pandit has a full-width Photo / video button above; the user picks media from here. */}
      {role !== 'astrologer' && (
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Send a photo or video"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          <ImagePlus />
        </Button>
      )}
      <label htmlFor={`msg-${bookingId}`} className="sr-label">
        Message
      </label>
      <Textarea
        id={`msg-${bookingId}`}
        value={text}
        onChange={(e) => onType(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void sendText();
          }
        }}
        rows={1}
        maxLength={4000}
        placeholder="Write a message"
        className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border-border bg-canvas px-4 py-2.5 text-[15px] focus-visible:bg-white"
      />
      <Button
        variant="ink"
        size="icon-lg"
        aria-label="Send"
        disabled={busy || !text.trim()}
        onClick={() => void sendText()}
      >
        {busy ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
      </Button>
    </div>
  );
}
