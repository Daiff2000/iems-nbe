import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  FolderUp,
  ImageIcon,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api';
import {
  brandLogoUrl,
  publishBrandLogosUpdate,
  useBrandLogos,
} from '@/lib/branding';
import { cn } from '@/lib/utils';
import type { BrandLogoSlot, BrandLogosConfig } from '@/types/iems';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

interface SlotDef {
  slot: BrandLogoSlot;
  title: string;
  hint: string;
  surface: 'light' | 'dark' | 'photo';
  inheritsFrom?: BrandLogoSlot;
}

const LOGO_SLOTS: SlotDef[] = [
  {
    slot: 'bankLight',
    title: 'شعار البنك (الوضع الفاتح — أساسي)',
    hint: 'يكفي رفع هذا الشعار عند النقل لبنك جديد؛ ويُستخدم تلقائياً للوضع الداكن والأيقونة العلوية ما لم تُرفع نسخ مخصصة.',
    surface: 'light',
  },
  {
    slot: 'bankDark',
    title: 'شعار البنك (الوضع الداكن)',
    hint: 'اختياري — نسخة بيضاء أو فاتحة للعرض على الخلفيات الداكنة.',
    surface: 'dark',
    inheritsFrom: 'bankLight',
  },
  {
    slot: 'bankEmblem',
    title: 'أيقونة البنك المصغّرة (الشريط العلوي)',
    hint: 'اختياري — تظهر بجوار شعار الشركة في أعلى جميع الصفحات.',
    surface: 'light',
    inheritsFrom: 'bankLight',
  },
  {
    slot: 'companyLight',
    title: 'شعار الشركة المشغّلة (الوضع الفاتح والتقارير)',
    hint: 'يظهر في شاشة الدخول، الشريط العلوي، وترويسة تقارير PDF.',
    surface: 'light',
  },
  {
    slot: 'companyDark',
    title: 'شعار الشركة المشغّلة (الوضع الداكن)',
    hint: 'اختياري — نسخة مخصصة للوضع الليلي.',
    surface: 'dark',
    inheritsFrom: 'companyLight',
  },
  {
    slot: 'platformLight',
    title: 'شعار المنصة الرئيسي (الفاتح والتقارير)',
    hint: 'شعار النظام الظاهر في الشريط العلوي وبطاقة الدخول والتقارير.',
    surface: 'light',
  },
  {
    slot: 'platformDark',
    title: 'شعار المنصة الرئيسي (الوضع الداكن)',
    hint: 'اختياري — نسخة شعار المنصة للوضع الليلي.',
    surface: 'dark',
    inheritsFrom: 'platformLight',
  },
  {
    slot: 'loginBg',
    title: 'خلفية شاشة تسجيل الدخول',
    hint: 'صورة المقر أو الواجهة المعمارية الظاهرة بصفحة تسجيل الدخول.',
    surface: 'photo',
  },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

export function BrandLogosManager() {
  const { branding, refresh } = useBrandLogos();
  const [bankName, setBankName] = useState(branding.bankName);
  const [companyName, setCompanyName] = useState(branding.companyName);
  const [showBankLogo, setShowBankLogo] = useState(branding.showBankLogo);
  const [showCompanyLogo, setShowCompanyLogo] = useState(branding.showCompanyLogo);
  const [savingMeta, setSavingMeta] = useState(false);
  const [busySlot, setBusySlot] = useState<BrandLogoSlot | null>(null);
  const fileRefs = useRef<Partial<Record<BrandLogoSlot, HTMLInputElement | null>>>({});

  useEffect(() => {
    setBankName(branding.bankName);
    setCompanyName(branding.companyName);
    setShowBankLogo(branding.showBankLogo);
    setShowCompanyLogo(branding.showCompanyLogo);
  }, [
    branding.bankName,
    branding.companyName,
    branding.showBankLogo,
    branding.showCompanyLogo,
  ]);

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const res = await api<{ ok: boolean; branding: BrandLogosConfig; message?: string }>(
        '/api/admin/branding',
        {
          method: 'PUT',
          body: JSON.stringify({
            bankName: bankName.trim(),
            companyName: companyName.trim(),
            showBankLogo,
            showCompanyLogo,
          }),
        }
      );
      if (res.branding) publishBrandLogosUpdate(res.branding);
      toast.success(res.message || 'تم حفظ بيانات الهوية والشعارات.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات الهوية.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleUploadSlot = async (slot: BrandLogoSlot, file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error('حجم الصورة يتجاوز الحد الأقصى المسموح به (5MB).');
      return;
    }

    setBusySlot(slot);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api<{ ok: boolean; branding: BrandLogosConfig; message?: string }>(
        `/api/admin/branding/logo/${slot}`,
        {
          method: 'PUT',
          body: JSON.stringify({ data: dataUrl, filename: file.name }),
        }
      );
      if (res.branding) publishBrandLogosUpdate(res.branding);
      else await refresh(true);
      toast.success(res.message || 'تم رفع الشعار وتطبيقه فوراً.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر رفع الشعار.');
    } finally {
      setBusySlot(null);
      const input = fileRefs.current[slot];
      if (input) input.value = '';
    }
  };

  const handleResetSlot = async (slot: BrandLogoSlot) => {
    setBusySlot(slot);
    try {
      const res = await api<{ ok: boolean; branding: BrandLogosConfig; message?: string }>(
        `/api/admin/branding/logo/${slot}`,
        { method: 'DELETE' }
      );
      if (res.branding) publishBrandLogosUpdate(res.branding);
      else await refresh(true);
      toast.success(res.message || 'تمت استعادة الشعار الافتراضي.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر استعادة الشعار.');
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm sm:text-base font-extrabold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <span>هوية الجهة والبنك والشركة المشغّلة</span>
          </CardTitle>
          <CardDescription className="text-xs">
            عدّل أسماء الجهات وتحكم في إظهار الشعارات لتخصيص المنصة لأي بنك أو مؤسسة جديدة دون تعديل الكود.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveMeta} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">اسم البنك / العميل</Label>
                <Input
                  value={bankName}
                  maxLength={80}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="مثال: البنك الأهلي المصري"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">اسم الشركة المشغّلة</Label>
                <Input
                  value={companyName}
                  maxLength={80}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="مثال: Intercom"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/20 p-3 cursor-pointer">
                <div>
                  <div className="font-bold text-foreground">إظهار شعار البنك</div>
                  <div className="text-[11px] text-muted-foreground">
                    يظهر في شاشة الدخول والشريط العلوي
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showBankLogo}
                  onChange={(e) => setShowBankLogo(e.target.checked)}
                  className="h-4 w-4 accent-primary shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/20 p-3 cursor-pointer">
                <div>
                  <div className="font-bold text-foreground">إظهار شعار الشركة المشغّلة</div>
                  <div className="text-[11px] text-muted-foreground">
                    يظهر في شاشة الدخول، الشريط العلوي، وتقارير PDF
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showCompanyLogo}
                  onChange={(e) => setShowCompanyLogo(e.target.checked)}
                  className="h-4 w-4 accent-primary shrink-0"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingMeta} className="font-bold">
                {savingMeta ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{savingMeta ? 'جاري الحفظ...' : 'حفظ بيانات الهوية'}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm sm:text-base font-extrabold flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-primary" />
            <span>إدارة الشعارات والخلفيات</span>
          </CardTitle>
          <CardDescription className="text-xs">
            ارفع صورة PNG أو JPG أو WEBP (بحد أقصى 5MB) ليتم تطبيقها فوراً في جميع صفحات النظام وتقارير الطباعة.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {LOGO_SLOTS.map((def) => {
              const isCustom = Boolean(branding.customSlots?.[def.slot]);
              const isInheritedCustom =
                !isCustom &&
                Boolean(def.inheritsFrom && branding.customSlots?.[def.inheritsFrom]);
              const isBusy = busySlot === def.slot;

              const statusText = isCustom
                ? 'شعار مرفوع مخصص'
                : isInheritedCustom
                  ? 'مستخدم من النسخة الأساسية المرفوعة'
                  : 'الشعار الافتراضي';

              return (
                <div
                  key={def.slot}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-foreground">
                          {def.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground leading-relaxed">
                          {def.hint}
                        </div>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border',
                        def.surface === 'dark'
                          ? 'border-zinc-800 bg-zinc-950 p-3'
                          : def.surface === 'photo'
                            ? 'border-border bg-muted'
                            : 'border-slate-200 bg-white p-3'
                      )}
                    >
                      <img
                        src={brandLogoUrl(def.slot, branding.version)}
                        alt={def.title}
                        className={cn(
                          def.surface === 'photo'
                            ? 'h-full w-full object-cover'
                            : 'max-h-14 max-w-full w-auto object-contain'
                        )}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span
                      className={cn(
                        'text-[11px] font-semibold',
                        isCustom
                          ? 'text-primary'
                          : isInheritedCustom
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-muted-foreground'
                      )}
                    >
                      {statusText}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <input
                        ref={(el) => {
                          fileRefs.current[def.slot] = el;
                        }}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadSlot(def.slot, e.target.files?.[0])
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => fileRefs.current[def.slot]?.click()}
                        className="h-8 text-[11px] font-bold"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FolderUp className="h-3.5 w-3.5" />
                        )}
                        <span>رفع صورة</span>
                      </Button>

                      {isCustom && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => handleResetSlot(def.slot)}
                          className="h-8 text-[11px] font-semibold text-muted-foreground hover:text-destructive"
                          title="استعادة الشعار الافتراضي"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>افتراضي</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
