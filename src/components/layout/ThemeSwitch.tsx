import React from 'react';
import { useTranslation } from 'react-i18next';
import { Monitor, Moon, Sun } from '../ui/brandIcons';
import { THEME_MODES, useThemeMode, type ThemeMode } from '../../lib/theme';

const ICONS: Record<ThemeMode, React.FC<React.SVGProps<SVGSVGElement>>> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

interface ThemeSwitchProps {
  /**
   * `true` on the phone bar, where there is room for one icon: the button
   * cycles sistema → claro → oscuro. The side panel uses the three-way group.
   */
  compact?: boolean;
}

/**
 * Where the doctor chooses how the app looks.
 *
 * Nothing here writes clinical data: the choice is a viewing preference kept in
 * `localStorage` (`mp.theme.v1`), so it survives a lock, a reload and a closed
 * browser, and it applies before the first paint. `Sistema` is the default and
 * follows the device's own light/dark setting live.
 */
export const ThemeSwitch: React.FC<ThemeSwitchProps> = ({ compact = false }) => {
  const { t } = useTranslation();
  const [mode, setMode] = useThemeMode();
  const label = (value: ThemeMode) => t(`theme.${value}`);

  if (compact) {
    const Current = ICONS[mode];
    const next = THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % THEME_MODES.length];
    return (
      <button
        type="button"
        onClick={() => setMode(next)}
        title={t('theme.current', { mode: label(mode) })}
        aria-label={t('theme.set', { mode: label(next) })}
        className="inline-flex items-center justify-center rounded border border-hairline px-2.5 py-1.5 text-ink-soft transition hover:bg-subtle hover:text-ink"
      >
        <Current className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <p className="px-1 text-xs font-semibold text-ink-muted">{t('theme.label')}</p>
      <div
        role="group"
        aria-label={t('theme.label')}
        className="flex items-center gap-1 rounded border border-hairline bg-surface p-1"
      >
        {THEME_MODES.map((value) => {
          const Icon = ICONS[value];
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={active}
              title={label(value)}
              aria-label={t('theme.set', { mode: label(value) })}
              className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-sm transition ${
                active
                  ? 'bg-accent-soft text-accent-ink'
                  : 'text-ink-soft hover:bg-subtle hover:text-ink'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ThemeSwitch;
