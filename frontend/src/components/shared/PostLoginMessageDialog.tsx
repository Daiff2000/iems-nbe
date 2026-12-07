import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { brandLogoUrl, useBrandLogos } from '@/lib/branding';
import { fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types/iems';
import { IemsLogo } from '@/components/shared/IemsLogo';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const POPUP_TONE_META: Record<
  string,
  {
    label: string;
    iconWrap: string;
    labelColor: string;
    Icon: typeof Megaphone;
  }
> = {
  announcement: {
    label: 'تعميم إداري',
    iconWrap: 'border-primary/20 bg-primary/10 text-primary dark:bg-primary/15',
    labelColor: 'text-primary',
    Icon: Megaphone,
  },
  alert: {
    label: 'تنبيه هام',
    iconWrap:
      'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 dark:bg-rose-500/15',
    labelColor: 'text-rose-600 dark:text-rose-400',
    Icon: AlertTriangle,
  },
  reminder: {
    label: 'تذكير موعد',
    iconWrap:
      'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-400 dark:bg-amber-500/15',
    labelColor: 'text-amber-700 dark:text-amber-400',
    Icon: Clock,
  },
  achievement: {
    label: 'شكر وتقدير',
    iconWrap:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 dark:bg-emerald-500/15',
    labelColor: 'text-emerald-700 dark:text-emerald-400',
    Icon: Sparkles,
  },
};

export function parseBroadcastMessageBody(rawBody?: string | null): {
  bodyText: string;
  senderName: string | null;
} {
  let bodyText = String(rawBody || '').trim();
  let senderName: string | null = null;
  const suffixMatch = bodyText.match(/^(.*?)\s*—\s*\(([^)]+)\)\s*$/s);
  if (suffixMatch) {
    bodyText = suffixMatch[1].trim();
    senderName = suffixMatch[2].trim();
  } else {
    const onlySenderMatch = bodyText.match(/^مرسل من:\s*(.+)$/s);
    if (onlySenderMatch) {
      senderName = onlySenderMatch[1].trim();
      bodyText = '';
    }
  }
  return { bodyText, senderName };
}

interface MessageCardShellProps {
  type?: string;
  title: string;
  rawBody?: string | null;
  createdAt?: string | null;
  recipientName?: string | null;
  senderOverride?: string | null;
  activeIndex?: number;
  totalCount?: number;
  onPrev?: () => void;
  onNext?: () => void;
  hasCustomLink?: boolean;
  onOpenLink?: () => void;
  onAcknowledge?: () => void;
  isPreview?: boolean;
}

export function ExecutiveMessageCardContent({
  type = 'announcement',
  title,
  rawBody,
  createdAt,
  recipientName,
  senderOverride,
  activeIndex = 0,
  totalCount = 1,
  onPrev,
  onNext,
  hasCustomLink = false,
  onOpenLink,
  onAcknowledge,
  isPreview = false,
}: MessageCardShellProps) {
  const { branding } = useBrandLogos();
  const safeType = String(type || 'announcement').toLowerCase();
  const meta = POPUP_TONE_META[safeType] || POPUP_TONE_META.announcement;
  const Icon = meta.Icon;
  const parsed = parseBroadcastMessageBody(rawBody);
  const senderLabel = senderOverride || parsed.senderName || 'إدارة النظام';
  const signatureLabel = branding.showBankLogo
    ? `${branding.companyName} · ${branding.bankName}`
    : branding.companyName;

  const TitleWrapper = isPreview ? 'h3' : DialogTitle;
  const DescWrapper = isPreview ? 'p' : DialogDescription;
  const HeaderWrapper = isPreview ? 'div' : DialogHeader;
  const FooterWrapper = isPreview ? 'div' : DialogFooter;

  return (
    <div className="flex flex-col bg-card text-foreground">
      {/* Institutional Letterhead Strip */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/25 px-6 py-3.5',
          !isPreview && 'pl-12'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <IemsLogo size="sm" className="h-5 sm:h-6" />
          {branding.showBankLogo && (
            <>
              <span className="h-4 w-[1px] bg-border/80 shrink-0" aria-hidden="true" />
              <img
                src={brandLogoUrl('bankEmblem', branding.version)}
                alt={branding.bankName}
                referrerPolicy="no-referrer"
                className="h-5 sm:h-6 w-auto max-w-[90px] object-contain"
              />
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          <span className={cn('font-bold', meta.labelColor)}>{meta.label}</span>
          {createdAt && (
            <>
              <span className="text-muted-foreground/45" aria-hidden="true">
                ·
              </span>
              <span className="text-muted-foreground font-medium tabular-nums">
                {fmtDateTime(createdAt)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Subject & Recipient Header */}
      <div className="px-6 pt-5 pb-4">
        <HeaderWrapper className="text-right space-y-0">
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
                meta.iconWrap
              )}
              aria-hidden="true"
            >
              <Icon className="h-5 w-5" />
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              {recipientName && (
                <div className="text-xs font-semibold text-muted-foreground">
                  عزيزي / عزيزتي {recipientName}،
                </div>
              )}
              <TitleWrapper className="text-base sm:text-[18px] font-black leading-snug tracking-tight text-foreground text-balance">
                {title}
              </TitleWrapper>
              <DescWrapper className="text-xs font-medium text-muted-foreground">
                مرسل من: <span className="font-bold text-foreground/85">{senderLabel}</span>
              </DescWrapper>
            </div>
          </div>
        </HeaderWrapper>
      </div>

      {/* Clean Editorial Prose Body */}
      <div className="px-6 pb-5">
        <div className="border-t border-border/60 pt-4">
          {parsed.bodyText ? (
            <p className="text-sm sm:text-[15px] leading-7 text-foreground/95 whitespace-pre-line break-words">
              {parsed.bodyText}
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">
              تم توجيه هذا الإشعار إليك من إدارة النظام — يرجى الاطلاع والمتابعة.
            </p>
          )}
        </div>

        {totalCount > 1 && (
          <div className="mt-4 pt-3.5 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-muted-foreground tabular-nums">
              رسالة {activeIndex + 1} من {totalCount}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={activeIndex <= 0}
                onClick={onPrev}
                className="h-7 px-2.5 text-[11px] font-bold"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                <span>السابق</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={activeIndex >= totalCount - 1}
                onClick={onNext}
                className="h-7 px-2.5 text-[11px] font-bold"
              >
                <span>التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Executive Sign-off & Action Footer */}
      {!isPreview && (
        <FooterWrapper className="px-6 py-3.5 border-t border-border/70 bg-muted/20 flex flex-row flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-muted-foreground truncate">
            مع أطيب التحيات · {signatureLabel}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {hasCustomLink && onOpenLink && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenLink}
                className="font-bold"
              >
                عرض التفاصيل
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={onAcknowledge}
              className="px-5 font-bold"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{totalCount > 1 ? `تم الاطلاع (${totalCount})` : 'تم الاطلاع'}</span>
            </Button>
          </div>
        </FooterWrapper>
      )}
    </div>
  );
}

interface PostLoginMessageDialogProps {
  messages: NotificationItem[];
  recipientName?: string | null;
  onDismiss: (navigateToLink?: string | null) => void;
}

export function PostLoginMessageDialog({
  messages,
  recipientName,
  onDismiss,
}: PostLoginMessageDialogProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx(0);
  }, [messages.length, messages[0]?.id]);

  const safeIdx = Math.min(activeIdx, Math.max(0, messages.length - 1));
  const current = messages[safeIdx];
  const hasCustomLink =
    Boolean(current?.link) &&
    current?.link !== '/home.html' &&
    !String(current?.link || '').includes('missing-data');

  return (
    <Dialog
      open={messages.length > 0}
      onOpenChange={(open: boolean) => {
        if (!open) onDismiss();
      }}
    >
      <DialogContent
        dir="rtl"
        className="sm:max-w-[540px] max-h-[88dvh] overflow-y-auto p-0 gap-0 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
      >
        {current && (
          <ExecutiveMessageCardContent
            type={current.type}
            title={current.title}
            rawBody={current.body}
            createdAt={current.created_at}
            recipientName={recipientName}
            activeIndex={safeIdx}
            totalCount={messages.length}
            onPrev={() => setActiveIdx((i) => Math.max(0, i - 1))}
            onNext={() => setActiveIdx((i) => Math.min(messages.length - 1, i + 1))}
            hasCustomLink={hasCustomLink}
            onOpenLink={() => onDismiss(current.link)}
            onAcknowledge={() => onDismiss()}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
