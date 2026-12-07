/**
 * TranslationMenu — the small "LSG ▾" dropdown that lives under the
 * verse title in the Memorization Workspace header.
 *
 * Rendered via a body portal (`.mem4-tr-popover`) with opaque card material
 * and elevated stacking so it never collides or blends with the mode tabs
 * or memorization cards underneath.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  ChevronDownIcon as ChevronDown,
  Loading03Icon as Loader2,
} from '@/components/ui/solar-icons';
import { useSettingsStore } from '@/store/settings-store';
import {
  BIBLE_DATASET_CATALOG,
  hasBundledDataset,
  isBibleAvailable,
} from '@/services/bible-text-service';
import {
  bibleTranslationDisplayName,
  getTranslationDisplayInfo,
} from '@/services/bible-translation-names';

interface PopoverPosition {
  top: number;
  left: number;
  width: number;
}

export function TranslationMenu({
  translationId,
  onSelect,
}: {
  translationId: string;
  onSelect: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const setBibleTranslation = useSettingsStore((s) => s.setBibleTranslation);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [availableIds, setAvailableIds] = useState<Set<string>>(() => {
    const initial = new Set<string>([translationId]);
    for (const entry of BIBLE_DATASET_CATALOG) {
      if (hasBundledDataset(entry.id)) initial.add(entry.id);
    }
    return initial;
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<PopoverPosition>({ top: 0, left: 0, width: 256 });

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(264, Math.max(216, window.innerWidth - 24));
    const centeredLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.max(12, Math.min(centeredLeft, window.innerWidth - width - 12));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 160);
    setPos({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void Promise.all(
      BIBLE_DATASET_CATALOG.map(async (entry) => {
        if (hasBundledDataset(entry.id)) return entry.id;
        const ok = await isBibleAvailable(entry.id).catch(() => false);
        return ok ? entry.id : null;
      }),
    ).then((ids) => {
      if (cancelled) return;
      const next = new Set<string>([translationId]);
      for (const id of ids) {
        if (id) next.add(id);
      }
      setAvailableIds(next);
    });
    return () => {
      cancelled = true;
    };
  }, [open, translationId]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onViewport = () => updatePosition();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewport);
    window.addEventListener('scroll', onViewport, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewport);
      window.removeEventListener('scroll', onViewport, true);
    };
  }, [open, updatePosition]);

  const orderedEntries = useMemo(() => {
    const uiLang = (i18n.resolvedLanguage || i18n.language || 'fr').slice(0, 2);
    const preferredLanguage = uiLang === 'en' ? 'Anglais' : 'Français';
    const baseIds = new Set<string>(availableIds);
    baseIds.add(translationId);
    const list = Array.from(baseIds);
    list.sort((a, b) => {
      if (a === translationId) return -1;
      if (b === translationId) return 1;
      const infoA = getTranslationDisplayInfo(a);
      const infoB = getTranslationDisplayInfo(b);
      const prefA = infoA.language === preferredLanguage ? 0 : 1;
      const prefB = infoB.language === preferredLanguage ? 0 : 1;
      if (prefA !== prefB) return prefA - prefB;
      return infoA.name.localeCompare(infoB.name);
    });
    return list;
  }, [availableIds, i18n.language, i18n.resolvedLanguage, translationId]);

  const display = bibleTranslationDisplayName(translationId);

  const handlePick = (id: string) => {
    if (id === translationId) {
      setOpen(false);
      return;
    }
    setBusy(id);
    try {
      onSelect(id);
      setBibleTranslation(id);
      setOpen(false);
    } catch {
      /* the workspace will surface the error banner */
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('workspace.chooseTranslation', 'Traduction')}
        className="mem4-chip transition active:scale-95"
      >
        <span>{display}</span>
        <DuoIcon icon={ChevronDown} size={16} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            aria-label={t('workspace.chooseTranslation', 'Traduction')}
            className="mem4-tr-popover"
            style={{
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
            }}
          >
            <p className="mem4-tr-heading">
              {t('workspace.chooseTranslation', 'Traduction')}
            </p>
            <div className="mem4-tr-list">
              {orderedEntries.map((id) => {
                const isCurrent = id === translationId;
                const isBusy = busy === id;
                const info = getTranslationDisplayInfo(id);
                return (
                  <button
                    key={id}
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    disabled={isBusy}
                    onClick={() => void handlePick(id)}
                    className={`mem4-tr-item${isCurrent ? ' is-active' : ''}`}
                  >
                    <span className="mem4-tr-item-text">
                      <span className="mem4-tr-item-code">
                        {bibleTranslationDisplayName(id)}
                      </span>
                      <span className="mem4-tr-item-sub">
                        {info.name}
                        {info.language ? ` · ${info.language}` : ''}
                      </span>
                    </span>
                    {isBusy ? (
                      <DuoIcon icon={Loader2} size={16} className="animate-spin" />
                    ) : isCurrent ? (
                      <DuoIcon icon={Check} size={16} />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="mem4-tr-manage"
              onClick={() => {
                setOpen(false);
                navigate('/settings/available-translations');
              }}
            >
              {t('settings.availableTranslations', 'Versions de la Bible')} →
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default TranslationMenu;
