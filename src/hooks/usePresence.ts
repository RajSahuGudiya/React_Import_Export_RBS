import { useEffect, useEffectEvent, useState } from 'react';

export type PresencePhase = 'hidden' | 'enter-from' | 'enter-to' | 'shown' | 'leave-from' | 'leave-to';

const NEXT: Partial<Record<PresencePhase, PresencePhase>> = {
  'enter-from': 'enter-to',
  'enter-to': 'shown',
  'leave-from': 'leave-to',
  'leave-to': 'hidden',
};

/**
 * Keeps an element mounted while its CSS transition runs. Unmount it in phase "hidden";
 * `onHidden` runs when the leave transition has finished.
 */
export function usePresence(open: boolean, durationMs: number, onHidden?: () => void): PresencePhase {
  const [phase, setPhase] = useState<PresencePhase>(open ? 'enter-from' : 'hidden');
  const notifyHidden = useEffectEvent(() => onHidden?.());

  const closing = phase === 'hidden' || phase.startsWith('leave');
  if (open && closing) setPhase('enter-from');
  if (!open && !closing) setPhase('leave-from');

  useEffect(() => {
    const next = NEXT[phase];
    if (!next) return undefined;
    // The browser must have computed the "from" styles before "to" replaces them
    if (phase.endsWith('-from')) void document.body.offsetHeight;
    const timer = setTimeout(
      () => {
        setPhase(next);
        if (next === 'hidden') notifyHidden();
      },
      phase.endsWith('-from') ? 0 : durationMs,
    );
    return () => clearTimeout(timer);
  }, [phase, durationMs]);

  return phase;
}

/** Transition class names of the vendored stylesheet, e.g. "dialog-fade-enter-active dialog-fade-enter-from". */
export function transitionClasses(phase: PresencePhase, name: string): string {
  if (phase === 'hidden' || phase === 'shown') return '';
  const direction = phase.startsWith('enter') ? 'enter' : 'leave';
  return `${name}-${direction}-active ${name}-${phase}`;
}

/** The same with utility classes: `active` while moving, `hidden` in the invisible end state. */
export function phaseClasses(
  phase: PresencePhase,
  { active, hidden }: { active: string; hidden: string },
): string {
  if (phase === 'shown') return '';
  return phase === 'enter-from' || phase === 'leave-to' ? `${active} ${hidden}` : active;
}
