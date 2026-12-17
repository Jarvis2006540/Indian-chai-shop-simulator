import type { DayPhase, ShopConfig, TimeSnapshot } from './types';

export const MINUTES_PER_DAY = 24 * 60;
export const ALLOWED_TIME_SCALES = [1, 5, 15] as const;

export function formatClock12h(minuteOfDay: number): string {
  const clamped = ((Math.floor(minuteOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour24 = Math.floor(clamped / 60);
  const minute = clamped % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const hStr = String(hour12).padStart(2, '0');
  const mStr = String(minute).padStart(2, '0');
  return `${hStr}:${mStr} ${suffix}`;
}

export function getDayPhase(hour24: number): DayPhase {
  if (hour24 >= 5 && hour24 < 12) return 'Morning';
  if (hour24 >= 12 && hour24 < 17) return 'Afternoon';
  if (hour24 >= 17 && hour24 < 20) return 'Evening';
  return 'Night';
}

export function computeSunElevation(minuteOfDay: number): number {
  // Sunrise at 06:00 (360m), solar noon at 12:30 (750m), sunset at 19:00 (1140m)
  const sunrise = 6 * 60;
  const sunset = 19 * 60;
  if (minuteOfDay <= sunrise || minuteOfDay >= sunset) return 0;
  const t = (minuteOfDay - sunrise) / (sunset - sunrise);
  return Math.max(0, Math.sin(t * Math.PI));
}

export class GameTimeManager {
  private day: number;
  private minuteOfDay: number;
  private timeScale: number;
  private afterHoursMode = false;
  private readonly config: ShopConfig;

  constructor(config: ShopConfig, initialDay = 1, initialMinuteOfDay?: number) {
    this.config = config;
    this.day = Math.max(1, Math.floor(initialDay));
    this.minuteOfDay =
      initialMinuteOfDay !== undefined
        ? this.clampMinute(initialMinuteOfDay)
        : this.config.openingHour * 60;
    this.timeScale = 1;
  }

  private clampMinute(m: number): number {
    return Math.max(0, Math.min(MINUTES_PER_DAY - 1, m));
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0, Math.min(30, scale));
  }

  public cycleTimeScale(): number {
    const idx = ALLOWED_TIME_SCALES.indexOf(this.timeScale as (typeof ALLOWED_TIME_SCALES)[number]);
    const next = ALLOWED_TIME_SCALES[(idx + 1) % ALLOWED_TIME_SCALES.length];
    this.timeScale = next;
    return next;
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  public setClock(day: number, minuteOfDay: number): void {
    this.day = Math.max(1, Math.floor(day));
    this.minuteOfDay = this.clampMinute(minuteOfDay);
  }

  public setAfterHoursMode(enabled: boolean): void {
    this.afterHoursMode = enabled;
  }

  public isAfterHoursMode(): boolean {
    return this.afterHoursMode;
  }

  /**
   * Advances game time by real-world delta seconds (clamped for safety).
   * Returns { minuteChanged, reachedClosingTime } so GameManager can trigger end-of-day cleanly.
   */
  public advance(realDtSeconds: number): { minuteChanged: boolean; reachedClosingTime: boolean } {
    const dt = Math.max(0, Math.min(realDtSeconds, 0.25));
    if (dt === 0 || this.timeScale === 0) {
      return { minuteChanged: false, reachedClosingTime: false };
    }

    const prevWholeMinute = Math.floor(this.minuteOfDay);
    const closingMinute = this.config.closingHour * 60;
    const gameMinutesDelta = (dt / this.config.realSecondsPerGameMinute) * this.timeScale;

    if (this.afterHoursMode) {
      this.minuteOfDay += gameMinutesDelta;
      while (this.minuteOfDay >= MINUTES_PER_DAY) {
        this.minuteOfDay -= MINUTES_PER_DAY;
        this.day += 1;
      }
      const newWholeMinute = Math.floor(this.minuteOfDay);
      return {
        minuteChanged: newWholeMinute !== prevWholeMinute,
        reachedClosingTime: false,
      };
    }

    this.minuteOfDay = Math.min(closingMinute, this.minuteOfDay + gameMinutesDelta);
    const newWholeMinute = Math.floor(this.minuteOfDay);

    return {
      minuteChanged: newWholeMinute !== prevWholeMinute,
      reachedClosingTime: this.minuteOfDay >= closingMinute,
    };
  }

  public skipMinutes(minutes: number): boolean {
    const delta = Math.max(0, minutes);
    if (this.afterHoursMode) {
      this.minuteOfDay += delta;
      while (this.minuteOfDay >= MINUTES_PER_DAY) {
        this.minuteOfDay -= MINUTES_PER_DAY;
        this.day += 1;
      }
      return false;
    }
    const closingMinute = this.config.closingHour * 60;
    this.minuteOfDay = Math.min(closingMinute, this.minuteOfDay + delta);
    return this.minuteOfDay >= closingMinute;
  }

  public startNextDay(): void {
    this.day += 1;
    this.minuteOfDay = this.config.openingHour * 60;
    this.timeScale = 1;
    this.afterHoursMode = false;
  }

  public resetToDayOne(): void {
    this.day = 1;
    this.minuteOfDay = this.config.openingHour * 60;
    this.timeScale = 1;
    this.afterHoursMode = false;
  }

  public getSnapshot(): TimeSnapshot {
    const whole = Math.floor(this.minuteOfDay);
    const hour = Math.floor(whole / 60);
    const minute = whole % 60;
    const isShopOpen = hour >= this.config.openingHour && whole < this.config.closingHour * 60;

    return {
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      hour,
      minute,
      formattedTime: formatClock12h(whole),
      dayPhase: getDayPhase(hour),
      timeScale: this.timeScale,
      isShopOpen,
      sunElevation: computeSunElevation(this.minuteOfDay),
    };
  }
}
