import React, { useEffect, useState } from 'react';
import { Loader2, Lock, Save, Settings, Users, Wifi, WifiOff } from '../ui/brandIcons';
import { LayoutActions } from './AppLayout';
import { useTranslation } from 'react-i18next';
import { minutesUntilLock } from '../../lib/session';
import { useAutosave } from '../../lib/autosave';
import { ThemeSwitch } from './ThemeSwitch';

export type NavKey = 'patients' | 'settings';

interface AppShellProps {
  activeNav: NavKey;
  onNavigate: (key: NavKey) => void;
  online: boolean;
  onLock: () => void;
  /** Full-bleed strip rendered flush under the fixed header. */
  banner?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Chrome for the unlocked app.
 *
 * Desktop puts the navigation in a full-height column on the left, in order of
 * use: patients, settings, lock. The top bar then carries only what must never
 * leave the screen — the brand on the far left and, on the far right, the two
 * status readings that used to be one: the signal (`online`) and where the data
 * is (`saved`). Phones keep the compact bar, nav included, because a
 * column would eat the width the records need.
 */
export const AppShell: React.FC<AppShellProps> = ({
  activeNav,
  onNavigate,
  online,
  onLock,
  banner,
  children,
}) => {
  const { t } = useTranslation();
  const { state: autosave } = useAutosave();
  const [minutesLeft, setMinutesLeft] = useState(() => minutesUntilLock());

  useEffect(() => {
    const timer = window.setInterval(() => setMinutesLeft(minutesUntilLock()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const saving = autosave?.status === 'saving';
  const saveLabel = saving ? t('app.saving') : t('app.saved');

  const itemClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-semibold transition ${
      active ? 'bg-accent-soft text-accent-ink' : 'text-ink-soft hover:bg-subtle hover:text-ink'
    }`;

  const sideClass = (active: boolean) =>
    `inline-flex w-full items-center gap-2.5 rounded px-3 py-2 text-sm font-semibold transition ${
      active ? 'bg-accent-soft text-accent-ink' : 'text-ink-soft hover:bg-subtle hover:text-ink'
    }`;

  const navButton = (key: NavKey, label: string, Icon: typeof Users) => (
    <button
      key={key}
      type="button"
      onClick={() => onNavigate(key)}
      aria-current={activeNav === key ? 'page' : undefined}
      className={itemClass(activeNav === key)}
    >
      <Icon className="h-4 w-4" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  const lockTooltip = t('app.lockTooltip', { minutes: minutesLeft });

  return (
    <div className="bg-canvas">
      <LayoutActions>
        <p className="hidden min-w-0 items-center gap-1.5 truncate text-xs text-ink-muted sm:flex">
          {online ? (
            <>
              <Wifi className="h-[18px] w-[18px] shrink-0 text-ok" /> {t('app.online')}
            </>
          ) : (
            <>
              <WifiOff className="h-[18px] w-[18px] shrink-0 text-danger" /> {t('app.offline')}
            </>
          )}
        </p>

        <p
          className="hidden min-w-0 items-center gap-1.5 truncate text-xs text-ink-muted sm:flex"
          aria-live="polite"
        >
          {saving ? (
            <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin text-warn-ink" />
          ) : (
            <Save className="h-[18px] w-[18px] shrink-0 text-ok" />
          )}
          {saveLabel}
        </p>

        <nav className="flex items-center gap-1 lg:hidden" aria-label={t('nav.primary')}>
          {navButton('patients', t('nav.patients'), Users)}
          {navButton('settings', t('nav.settings'), Settings)}
          <ThemeSwitch compact />
          <button
            type="button"
            onClick={onLock}
            title={lockTooltip}
            className="ml-1 inline-flex items-center gap-1.5 rounded border border-hairline px-2.5 py-1.5 text-sm font-semibold text-ink-soft hover:bg-subtle"
          >
            <Lock className="h-4 w-4" />
            <span className="hidden sm:inline">{t('nav.lock')}</span>
          </button>
        </nav>
      </LayoutActions>

      <div className="lg:flex lg:items-start">
        <aside className="no-print hidden lg:sticky lg:top-16 lg:block lg:h-[calc(100dvh-6.25rem)] lg:w-60 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:border-r lg:border-hairline lg:bg-surface">
          <nav aria-label={t('nav.primary')} className="flex h-full flex-col gap-1 px-3 py-4">
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              aria-current={activeNav === 'patients' ? 'page' : undefined}
              className={sideClass(activeNav === 'patients')}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>{t('nav.patients')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-current={activeNav === 'settings' ? 'page' : undefined}
              className={sideClass(activeNav === 'settings')}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>{t('nav.settings')}</span>
            </button>
            {/* Appearance sits with the other ways out of the working view:
                pick one, then lock. It pushes itself and the lock to the foot. */}
            <div className="mt-auto flex flex-col gap-3 pt-4">
              <ThemeSwitch />
              <button
                type="button"
                onClick={onLock}
                title={lockTooltip}
                className="inline-flex w-full items-center gap-2.5 rounded border border-hairline px-3 py-2 text-sm font-semibold text-ink-soft transition hover:bg-subtle"
              >
                <Lock className="h-4 w-4 shrink-0" />
                <span>{t('nav.lock')}</span>
              </button>
            </div>
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {banner}

          <main className="w-full p-4 pb-6 sm:p-6 sm:pb-8">{children}</main>
        </div>
      </div>
    </div>
  );
};

export default AppShell;
