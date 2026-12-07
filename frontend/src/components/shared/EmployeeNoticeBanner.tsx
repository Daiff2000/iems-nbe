import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Megaphone,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SystemNoticeTone } from '@/types/iems';

export const SYSTEM_NOTICE_TONES: {
  id: SystemNoticeTone;
  label: string;
  description: string;
}[] = [
  {
    id: 'official',
    label: 'تعميم إداري',
    description: 'أسلوب مؤسسي هادئ للقرارات والتوجيهات العامة',
  },
  {
    id: 'important',
    label: 'تنبيه هام',
    description: 'لفت انتباه فوري للمواعيد النهائية أو الإجراءات الإلزامية',
  },
  {
    id: 'warning',
    label: 'تنويه للمتابعة',
    description: 'تذكير أو تنويه حول قواعد الحضور أو المواعيد',
  },
  {
    id: 'celebration',
    label: 'إشعار تهنئة',
    description: 'تهنئة بالمناسبات أو الإنجازات الجماعية',
  },
];

const TONE_STYLES: Record<
  SystemNoticeTone,
  {
    label: string;
    container: string;
    iconWell: string;
    titleColor: string;
    Icon: typeof Megaphone;
  }
> = {
  official: {
    label: 'تعميم إداري',
    container:
      'border-primary/20 bg-gradient-to-l from-primary/[0.05] via-card to-card dark:from-primary/[0.11] dark:via-card dark:to-card',
    iconWell: 'border-primary/20 bg-primary/10 text-primary dark:bg-primary/15',
    titleColor: 'text-foreground',
    Icon: Megaphone,
  },
  important: {
    label: 'تنبيه هام',
    container:
      'border-rose-500/25 bg-gradient-to-l from-rose-500/[0.06] via-card to-card dark:from-rose-500/[0.11] dark:via-card dark:to-card',
    iconWell:
      'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 dark:bg-rose-500/15',
    titleColor: 'text-rose-950 dark:text-rose-100',
    Icon: AlertCircle,
  },
  warning: {
    label: 'تنويه للمتابعة',
    container:
      'border-amber-500/30 bg-gradient-to-l from-amber-500/[0.07] via-card to-card dark:from-amber-500/[0.11] dark:via-card dark:to-card',
    iconWell:
      'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-400 dark:bg-amber-500/15',
    titleColor: 'text-amber-950 dark:text-amber-100',
    Icon: AlertTriangle,
  },
  celebration: {
    label: 'إشعار تهنئة',
    container:
      'border-emerald-500/25 bg-gradient-to-l from-emerald-500/[0.06] via-card to-card dark:from-emerald-500/[0.11] dark:via-card dark:to-card',
    iconWell:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 dark:bg-emerald-500/15',
    titleColor: 'text-emerald-950 dark:text-emerald-100',
    Icon: Sparkles,
  },
};

function hashNoticeKey(tone: string, title: string, text: string): string {
  const input = `${tone}|${title}|${text}`;
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return `iems_notice_dismissed_${(h >>> 0).toString(36)}`;
}

interface EmployeeNoticeBannerProps {
  title?: string | null;
  text: string;
  tone?: SystemNoticeTone | null;
  organizationLabel?: string | null;
  preview?: boolean;
  className?: string;
}

export function EmployeeNoticeBanner({
  title,
  text,
  tone = 'official',
  organizationLabel = 'الإدارة',
  preview = false,
  className,
}: EmployeeNoticeBannerProps) {
  const cleanText = String(text || '').trim();
  const safeTone: SystemNoticeTone =
    tone && tone in TONE_STYLES ? tone : 'official';
  const style = TONE_STYLES[safeTone];
  const Icon = style.Icon;
  const resolvedTitle = String(title || '').trim() || 'تعميم وإعلان إداري';
  const storageKey = useMemo(
    () => hashNoticeKey(safeTone, resolvedTitle, cleanText),
    [safeTone, resolvedTitle, cleanText]
  );

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (preview || typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (preview) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(sessionStorage.getItem(storageKey) === '1');
    } catch {
      setDismissed(false);
    }
  }, [storageKey, preview]);

  if (!cleanText) return null;
  if (!preview && dismissed) return null;

  const handleDismiss = () => {
    if (preview) return;
    setDismissed(true);
    try {
      sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage quota errors
    }
  };

  return (
    <section
      role="status"
      aria-live="polite"
      className={cn(
        'relative rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 shadow-xs transition-colors',
        style.container,
        className
      )}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            style.iconWell
          )}
          aria-hidden="true"
        >
          <Icon className="h-4.5 w-4.5" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className={cn('text-sm font-extrabold tracking-tight', style.titleColor)}>
              {resolvedTitle}
            </h2>
            <span className="text-[11px] font-medium text-muted-foreground">
              {style.label}
              {organizationLabel ? ` · ${organizationLabel}` : ''}
            </span>
          </div>

          <p className="text-xs sm:text-[13px] leading-relaxed text-foreground/90 whitespace-pre-line break-words">
            {cleanText}
          </p>
        </div>

        {!preview && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إخفاء الرسالة مؤقتاً"
            title="إخفاء الرسالة مؤقتاً"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}
