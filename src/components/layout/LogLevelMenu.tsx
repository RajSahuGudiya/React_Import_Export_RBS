import { useState } from 'react';
import { Dropdown, type DropdownItem } from '@/components/base/Dropdown';
import { Icon } from '@/components/base/Icon';
import { ArrowDown, Check, Download } from '@/components/icons';
import { appLogger, isLogLevel, loggingLog, type LogLevelName } from '@/logging';

const LEVEL_COLORS: Record<LogLevelName, string> = {
  verbose: '#9ca3af',
  debug: '#2f9bff',
  info: '#5fbf63',
  warning: '#f59e0b',
  error: '#ef4444',
  critical: '#9c27b0',
};

/** Developer mode: change the log level or download the collected log. */
export function LogLevelMenu() {
  const [selected, setSelected] = useState(appLogger.levelName);

  const items: DropdownItem[] = [
    ...Object.entries(LEVEL_COLORS).map(([level, color]) => ({
      key: level,
      className: level === selected ? 'font-semibold' : undefined,
      content: (
        <>
          <span
            className="mr-2 inline-block size-2 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span className="flex-1">{level.toUpperCase()}</span>
          {level === selected && <Icon icon={Check} className="ml-3 text-primary" />}
        </>
      ),
    })),
    { key: 'download', content: 'Download LOG', icon: Download, divided: true },
  ];

  const onSelect = (key: string) => {
    if (!isLogLevel(key)) return appLogger.download();
    setSelected(key);
    appLogger.setLevel(key);
    loggingLog.info('LOG LEVEL CHANGED', { level: key });
  };

  return (
    <Dropdown label="App log level" items={items} onSelect={onSelect}>
      <span className="font-semibold max-sm:hidden">{selected.toUpperCase()}</span>
      <Icon icon={ArrowDown} className="ml-2 max-sm:hidden" />
    </Dropdown>
  );
}
