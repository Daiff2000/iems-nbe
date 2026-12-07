import { useCallback, useEffect, useState } from 'react';
import type { BrandLogoSlot, BrandLogosConfig } from '@/types/iems';

export const DEFAULT_BRAND_LOGOS_CONFIG: BrandLogosConfig = {
  bankName: 'البنك الأهلي المصري',
  companyName: 'Intercom',
  showBankLogo: true,
  showCompanyLogo: true,
  version: 1,
  updatedAt: null,
  customSlots: {
    bankLight: false,
    bankDark: false,
    bankEmblem: false,
    companyLight: false,
    companyDark: false,
    platformLight: false,
    platformDark: false,
    loginBg: false,
  },
};

export const BRANDING_UPDATED_EVENT = 'iems:branding-updated';
const CACHE_TTL_MS = 30_000;

let cachedBranding: BrandLogosConfig | null = null;
let cachedAt = 0;
let inflightPromise: Promise<BrandLogosConfig> | null = null;

export function getBrandLogosSnapshot(): BrandLogosConfig {
  return cachedBranding || DEFAULT_BRAND_LOGOS_CONFIG;
}

export function brandLogoUrl(slot: BrandLogoSlot, version?: number | null): string {
  const v = version ?? cachedBranding?.version ?? 1;
  return `/api/admin/branding/logo/${slot}?v=${encodeURIComponent(String(v))}`;
}

export function publishBrandLogosUpdate(next: BrandLogosConfig): BrandLogosConfig {
  cachedBranding = next;
  cachedAt = Date.now();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BrandLogosConfig>(BRANDING_UPDATED_EVENT, { detail: next }));
  }
  return next;
}

export function invalidateBrandLogosCache() {
  cachedBranding = null;
  cachedAt = 0;
}

export async function getBrandLogosConfig(force = false): Promise<BrandLogosConfig> {
  if (!force && cachedBranding && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedBranding;
  }
  if (!force && inflightPromise) {
    return inflightPromise;
  }
  inflightPromise = fetch('/api/admin/branding', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('failed');
      const data = (await res.json()) as { ok?: boolean; branding?: BrandLogosConfig };
      if (data?.branding) {
        cachedBranding = data.branding;
        cachedAt = Date.now();
        return data.branding;
      }
      return cachedBranding || DEFAULT_BRAND_LOGOS_CONFIG;
    })
    .catch(() => cachedBranding || DEFAULT_BRAND_LOGOS_CONFIG)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function useBrandLogos() {
  const [branding, setBranding] = useState<BrandLogosConfig>(
    () => cachedBranding || DEFAULT_BRAND_LOGOS_CONFIG
  );
  const [loading, setLoading] = useState<boolean>(() => !cachedBranding);

  const refresh = useCallback(async (force = true) => {
    setLoading(true);
    try {
      const cfg = await getBrandLogosConfig(force);
      setBranding(cfg);
      return cfg;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getBrandLogosConfig(false)
      .then((cfg) => {
        if (active) setBranding(cfg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const onUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<BrandLogosConfig>;
      if (custom.detail && active) {
        setBranding(custom.detail);
      }
    };

    window.addEventListener(BRANDING_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(BRANDING_UPDATED_EVENT, onUpdated);
    };
  }, []);

  return { branding, loading, refresh };
}
