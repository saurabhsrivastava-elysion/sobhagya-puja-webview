import { Camera, Check, Flame, Loader2, MoreVertical } from 'lucide-react';
import { disputeReasonText } from '@/features/puja/booking-options';
import { useState, type ReactNode } from 'react';

import {
  ActionSheet,
  ChoiceList,
  InitialsAvatar,
  PageBar,
  SheetSuccess,
  useGoBack,
} from '@/components/design/kit';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatCallTime, useVoiceCallTime } from '@/features/call/call-time';
import { ChatView } from '@/features/chat/chat-view';
import { earning, partnerStatus, timeRange } from '@/features/partner/format';
import { SuggestSheet } from '@/features/partner/request-view';
import { ASTROLOGER_CANCEL_REASONS } from '@/features/puja/decline-reasons';
import { usePartnerBookingAction } from '@/features/puja/hooks';
import type { Booking } from '@/features/puja/schemas';

type SheetName = 'none' | 'done' | 'doneOk' | 'cancel' | 'suggest' | 'needMedia';
type CancelReason = (typeof ASTROLOGER_CANCEL_REASONS)[number];

/** Partner Level 2 · the chat of an accepted booking, with Photo / video and Mark done. */
export function BookingChat({ booking: b }: { booking: Booking }) {
  const action = usePartnerBookingAction();
  const goBack = useGoBack('/a');
  const [sheet, setSheet] = useState<SheetName>('none');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState<CancelReason | ''>('');
  const live = b.status === 'LIVE';
  const confirmed = b.status === 'CONFIRMED';
  const media = Number(b.mediaCount) || 0;
  const userName = b.user.name || 'User';
  const firstName = userName.split(' ')[0] ?? userName;
  const status = partnerStatus(b);
  const voice = useVoiceCallTime(b.id, live || confirmed);
  const close = () => setSheet('none');

  const markDone = () =>
    action.mutate({ type: 'markDone', id: b.id, note: note.trim() }, { onSuccess: () => setSheet('doneOk') });
  // A cancel before the pooja hands the booking to the user to choose another pandit, and this pandit
  // loses access to it (puja-service then answers 404), so leave the page.
  const cancel = () =>
    reason &&
    action.mutate(
      { type: 'cancel', id: b.id, reason },
      {
        onSuccess: () => {
          close();
          goBack();
        },
      },
    );

  return (
    <>
      <ChatView
        bookingId={b.id}
        emptyHint={`Say namaste to ${firstName}. Photos and videos of the pooja go here too.`}
        renderHeader={(ctx) => (
          <PageBar
            fallback="/a"
            leading={<InitialsAvatar name={userName} src={b.user.avatar} size={40} />}
            title={userName}
            subtitle={
              ctx.otherTyping ? (
                <span className="font-medium text-live-text">typing…</span>
              ) : (
                `${b.puja?.name || 'Pooja'} · ${timeRange(b.slotStart, b.slotEnd)}`
              )
            }
            trailing={
              <div className="flex items-center gap-1">
                <Badge variant={status.tone}>{status.label}</Badge>
                {confirmed && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Booking options">
                        <MoreVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem variant="destructive" onSelect={() => setSheet('cancel')}>
                        Cancel booking
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            }
          />
        )}
        top={<StatusNotes booking={b} firstName={firstName} />}
        renderActions={(ctx) =>
          confirmed || live ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-2.5">
                <Button variant="outline" size="md" className="flex-1 font-bold" onClick={ctx.pickMedia}>
                  <Camera className="size-5" />
                  Photo / video
                </Button>
                {live && (
                  // Looks locked until a photo or video is shared, but still answers a tap: it explains
                  // why and offers the picker, rather than a disabled button that does nothing.
                  <Button
                    size="md"
                    className={media === 0 ? 'flex-1 opacity-50' : 'flex-1'}
                    aria-disabled={media === 0}
                    onClick={() => setSheet(media === 0 ? 'needMedia' : 'done')}
                  >
                    <Check className="size-5" strokeWidth={2.2} />
                    Mark done
                  </Button>
                )}
              </div>
              {live && media === 0 && (
                <span className="text-center text-xs text-muted-foreground">
                  Share a photo or video first, then mark it done.
                </span>
              )}

              <ActionSheet
                open={sheet === 'needMedia'}
                onOpenChange={(o) => !o && close()}
                title="Share the pooja first"
                description={`Send at least one photo or video of the pooja in this chat, so ${firstName} can see it being done. Then you can mark it done.`}
              >
                <div className="flex items-center gap-3 rounded-[14px] bg-[#fff6dd] px-4 py-3 text-saffron-text">
                  <Camera className="size-[22px] shrink-0" />
                  <span className="text-sm font-semibold">No photos or videos shared yet</span>
                </div>
                <Button
                  size="lg"
                  onClick={() => {
                    close();
                    ctx.pickMedia();
                  }}
                >
                  <Camera className="size-5" />
                  Share photo or video
                </Button>
                <Button variant="quiet" size="md" onClick={close}>
                  Not now
                </Button>
              </ActionSheet>
            </div>
          ) : null
        }
        footer={
          (live || confirmed) && (
            <span className="text-center text-xs text-muted-foreground">
              {firstName} can call you
              {voice.remainingSeconds !== null &&
                ` · ${formatCallTime(voice.remainingSeconds)} call time left`}
            </span>
          )
        }
      />

      <ActionSheet
        open={sheet === 'done'}
        onOpenChange={(o) => !o && close()}
        title="Is the pooja over?"
        description={`${b.puja?.name || 'Pooja'} for ${userName}`}
        dismissible={!action.isPending}
      >
        <span className="text-sm font-semibold text-ink-soft">
          {media} photo{media === 1 ? '' : 's'} or video{media === 1 ? '' : 's'} shared in the chat
        </span>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="done-note" className="text-sm font-semibold">
            Message for {firstName} <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="done-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Write a short message"
            className="resize-none"
          />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          After {firstName} says OK (or in 2 days), <b className="text-ink">{earning(b)}</b> will come to your
          wallet.
        </p>
        <Button size="lg" disabled={action.isPending} onClick={markDone}>
          {action.isPending && <Loader2 className="animate-spin" />}
          Yes, pooja is over
        </Button>
        <Button variant="quiet" size="md" onClick={close} disabled={action.isPending}>
          Not yet
        </Button>
      </ActionSheet>

      <ActionSheet
        open={sheet === 'doneOk'}
        onOpenChange={(o) => !o && close()}
        title="Pooja marked as done"
        hideTitle
      >
        <SheetSuccess title="Pooja marked as done">
          We are waiting for {firstName} to say OK. You will get {earning(b)} in 2 days or less.
        </SheetSuccess>
        <Button variant="ink" size="lg" onClick={close}>
          Back to chat
        </Button>
      </ActionSheet>

      <ActionSheet
        open={sheet === 'cancel'}
        onOpenChange={(o) => !o && close()}
        title="Cancel this booking?"
        description={`${firstName} will choose another pandit or take a full refund, and this booking leaves your list. Cancelling a confirmed pooja lowers your rating.`}
        dismissible={!action.isPending}
      >
        <ChoiceList
          label="Cancel reason"
          value={reason}
          onChange={setReason}
          options={ASTROLOGER_CANCEL_REASONS.map((r) => ({ value: r, label: r }))}
        />
        <Button variant="ink" size="lg" disabled={!reason || action.isPending} onClick={cancel}>
          {action.isPending && <Loader2 className="animate-spin" />}
          Cancel booking
        </Button>
        {/* Allowed once per booking; puja-service refuses a second time with a clear message. */}
        <Button variant="link" size="sm" onClick={() => setSheet('suggest')} disabled={action.isPending}>
          Can't make this time? Suggest other times instead
        </Button>
        <Button variant="quiet" size="md" onClick={close} disabled={action.isPending}>
          Keep booking
        </Button>
      </ActionSheet>

      {/* Sent: the booking becomes TIME_SUGGESTED and this page shows the request with the times sent. */}
      {confirmed && <SuggestSheet booking={b} open={sheet === 'suggest'} onClose={close} onSent={close} />}
    </>
  );
}

/** The notes above the messages: what this booking's state means for the pandit. */
function StatusNotes({ booking: b, firstName }: { booking: Booking; firstName: string }) {
  const notes: ReactNode[] = [];
  if (['CONFIRMED', 'LIVE'].includes(b.status)) {
    notes.push(
      <SystemNote key="accepted">
        You accepted this booking. You can chat here until the pooja is over.
      </SystemNote>,
    );
  }
  if (b.status === 'LIVE') {
    notes.push(
      <div
        key="live"
        className="flex max-w-80 items-start gap-2.5 self-center rounded-xl border border-[#ffd699] bg-saffron-soft px-3.5 py-3 text-sm leading-relaxed text-saffron-strong"
      >
        <Flame className="mt-0.5 size-[18px] shrink-0" />
        <span>
          <b>Pooja time.</b> Please send photos or a video of the pooja here.
        </span>
      </div>,
    );
  }
  if (b.status === 'MARKED_DONE')
    notes.push(<SystemNote key="done">Marked done. Waiting for {firstName} to say OK.</SystemNote>);
  if (b.status === 'DISPUTED')
    notes.push(
      <SystemNote key="dispute">
        {firstName} reported a problem{disputeReasonText(b) ? `: “${disputeReasonText(b)}”` : ''}. Our team is
        checking.
      </SystemNote>,
    );
  if (b.status === 'COMPLETED')
    notes.push(<SystemNote key="completed">Pooja done. {earning(b)} is yours.</SystemNote>);
  if (b.status === 'REFUNDED')
    notes.push(
      <SystemNote key="refunded">
        {b.endReason || 'This booking was cancelled. The user got the money back.'}
      </SystemNote>,
    );
  return notes.length ? <>{notes}</> : null;
}

function SystemNote({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-[300px] self-center rounded-xl bg-elevated px-3.5 py-2 text-center text-[13px] leading-relaxed text-ink-soft">
      {children}
    </div>
  );
}
