import { Icon } from '@/components/base/Icon';
import { IconButton } from '@/components/common/IconButton';
import { Moon, Sunny } from '@/components/icons';
import { useThemeStore } from '@/store/themeStore';

export function ThemeToggle() {
  const { theme, toggle } = useThemeStore();
  const isDark = theme === 'dark';
  return (
    <IconButton
      label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="w-8 px-0"
      onClick={toggle}
    >
      {/* The key restarts the turn-in animation when the icon changes */}
      <span
        key={theme}
        className="inline-flex transition duration-200 starting:-rotate-90 starting:scale-75 starting:opacity-0"
      >
        <Icon icon={isDark ? Moon : Sunny} size={16} className={isDark ? 'text-warning' : undefined} />
      </span>
    </IconButton>
  );
}
