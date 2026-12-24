interface InactivityEvents {
  onWarning: (remainingMs: number) => void;
  onExpired: (reason: string) => void;
}

/** How long the warning waits for an answer. */
const WARNING_ANSWER_MS = 60_000;

/** Counts the time since the last activity. Starts running when created. */
export class InactivityTimer {
  private lastActivityAt = Date.now();
  private warning = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private timeoutMs: number,
    private events: InactivityEvents,
  ) {
    this.reschedule();
  }

  /** Activity while the warning is open does not answer it. */
  recordActivity(): void {
    if (this.warning) return;
    this.lastActivityAt = Date.now();
    this.reschedule();
  }

  /**
   * Works from the elapsed time, because timers of background tabs are throttled. As in the Vue
   * application, coming back while the warning is open stops its countdown: it then waits for an answer.
   */
  reschedule(): void {
    clearTimeout(this.timer);
    if (this.warning) return;
    const untilWarning = (this.timeoutMs * 2) / 3 - (Date.now() - this.lastActivityAt);
    if (untilWarning > 0) this.timer = setTimeout(() => this.warn(), untilWarning);
    else this.warn();
  }

  /** The user answered "Yes". */
  continue(): void {
    this.warning = false;
    this.recordActivity();
  }

  expire(reason: string): void {
    this.stop();
    this.events.onExpired(reason);
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private warn(): void {
    this.warning = true;
    this.timer = setTimeout(() => this.expire('warning timer elapsed'), WARNING_ANSWER_MS);
    this.events.onWarning(Math.max(0, this.timeoutMs - (Date.now() - this.lastActivityAt)));
  }
}
