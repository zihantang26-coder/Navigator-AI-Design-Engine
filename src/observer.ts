/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 领航员 - 用户行为观察层 (Ambient Observer & Trigger Detector)
 */

export interface BehaviorEvent {
  id: string;
  type: 'select' | 'dwell' | 'fiddle' | 'idle';
  targetId: string;
  targetKind: 'main' | 'palette' | 'font' | 'text' | 'graphic' | string;
  timestamp: number;
  meta?: Record<string, any>;
}

export interface TriggerSignal {
  shouldSuggest: boolean;
  reason: 'fiddle_spacing' | 'dwell_color' | 'idle_after_generate' | 'fiddle_transform' | 'dwell_element' | 'none';
  targetId: string | null;
  targetKind?: string;
  description: string;
  timestamp: number;
}

export class AmbientObserver {
  private events: BehaviorEvent[] = [];
  private currentTarget: { id: string; kind: string; name: string; selectTime: number } | null = null;
  
  // Dwell detection timer
  private dwellTimer: number | null = null;
  private dwellThresholdMs = 4000; // 4 seconds

  // Fiddle detection tracking (targetId -> timestamps of fine-tune ticks)
  private fiddleTicks: Map<string, number[]> = new Map();
  private fiddleWindowMs = 8000; // 8 seconds
  private fiddleThresholdCount = 3; // > 3 actions within 8s
  private lastFiddleEmitted: Map<string, number> = new Map();

  // Idle after generate tracking
  private isAfterGenerateState = false;
  private lastUserActivityTime = Date.now();
  private idleTimerInterval: number | null = null;
  private idleThresholdMs = 6000; // 6 seconds
  private hasEmittedIdleForCurrentGen = false;

  // Listeners for debug UI
  private listeners: Array<() => void> = [];

  constructor() {
    this.setupGlobalActivityListeners();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  // 1. Record structured event
  public recordEvent(
    type: 'select' | 'dwell' | 'fiddle' | 'idle',
    targetId: string,
    targetKind: string,
    meta?: Record<string, any>
  ): BehaviorEvent {
    const event: BehaviorEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      targetId,
      targetKind,
      timestamp: Date.now(),
      meta
    };

    this.events.unshift(event);
    // Keep last 50 events max
    if (this.events.length > 50) {
      this.events = this.events.slice(0, 50);
    }

    this.notify();
    return event;
  }

  // 2. Select event & start dwell timer
  public onSelectObject(targetId: string, targetKind: string, targetName = '') {
    this.lastUserActivityTime = Date.now();

    // If selected same target, don't duplicate select event
    const isSameTarget = this.currentTarget?.id === targetId;
    
    this.currentTarget = {
      id: targetId,
      kind: targetKind,
      name: targetName,
      selectTime: Date.now()
    };

    if (!isSameTarget) {
      this.recordEvent('select', targetId, targetKind, { targetName });
    }

    // Reset dwell timer
    this.restartDwellTimer();
  }

  // Deselect / Clear selection
  public onDeselect() {
    this.currentTarget = null;
    this.clearDwellTimer();
  }

  private clearDwellTimer() {
    if (this.dwellTimer !== null) {
      window.clearTimeout(this.dwellTimer);
      this.dwellTimer = null;
    }
  }

  private restartDwellTimer() {
    this.clearDwellTimer();

    if (!this.currentTarget) return;

    const { id: targetId, kind: targetKind, name: targetName } = this.currentTarget;

    this.dwellTimer = window.setTimeout(() => {
      // If still selected and no interaction intervened
      if (this.currentTarget && this.currentTarget.id === targetId) {
        this.recordEvent('dwell', targetId, targetKind, {
          durationSec: 4.0,
          targetName
        });
      }
    }, this.dwellThresholdMs);
  }

  // 3. User fine-tuning / action on object (drag position, resize, spacing change)
  public onObjectAction(
    targetId: string,
    targetKind: string,
    actionType: 'move' | 'scale' | 'spacing' | 'transform'
  ) {
    this.lastUserActivityTime = Date.now();

    // Any action resets dwell timer (since user is active)
    this.restartDwellTimer();

    const now = Date.now();
    const ticks = this.fiddleTicks.get(targetId) || [];
    // Filter ticks within 8 seconds window
    const recentTicks = ticks.filter(t => now - t <= this.fiddleWindowMs);
    recentTicks.push(now);
    this.fiddleTicks.set(targetId, recentTicks);

    // Check fiddle condition (> 3 times in 8s)
    const lastFiddleTime = this.lastFiddleEmitted.get(targetId) || 0;
    if (recentTicks.length >= this.fiddleThresholdCount && (now - lastFiddleTime > this.fiddleWindowMs)) {
      this.lastFiddleEmitted.set(targetId, now);
      this.recordEvent('fiddle', targetId, targetKind, {
        count: recentTicks.length,
        timeWindowMs: this.fiddleWindowMs,
        actionType
      });
    }
  }

  // 4. Main artwork or exploration plan generated
  public onMainGenerate(mainTargetId = 'canvas-frame-main-work') {
    this.isAfterGenerateState = true;
    this.hasEmittedIdleForCurrentGen = false;
    this.lastUserActivityTime = Date.now();

    if (this.idleTimerInterval !== null) {
      window.clearInterval(this.idleTimerInterval);
    }

    // Start checking idle condition
    this.idleTimerInterval = window.setInterval(() => {
      if (!this.isAfterGenerateState || this.hasEmittedIdleForCurrentGen) return;

      const idleMs = Date.now() - this.lastUserActivityTime;
      if (idleMs >= this.idleThresholdMs) {
        this.hasEmittedIdleForCurrentGen = true;
        this.recordEvent('idle', mainTargetId, 'main', {
          idleSec: parseFloat((idleMs / 1000).toFixed(1))
        });
      }
    }, 1000);
  }

  private setupGlobalActivityListeners() {
    const updateActivity = () => {
      this.lastUserActivityTime = Date.now();
    };

    window.addEventListener('mousemove', updateActivity, { passive: true });
    window.addEventListener('mousedown', updateActivity, { passive: true });
    window.addEventListener('keydown', updateActivity, { passive: true });
  }

  // Get recent 5 behavior events
  public getRecentEvents(count = 5): BehaviorEvent[] {
    return this.events.slice(0, count);
  }

  // Clear all recorded events
  public clearEvents() {
    this.events = [];
    this.fiddleTicks.clear();
    this.notify();
  }

  // Simulation helpers for manual dev testing
  public simulate(type: 'select' | 'dwell' | 'fiddle' | 'idle', targetKind = 'palette') {
    const idMap: Record<string, string> = {
      main: 'canvas-frame-main-work',
      palette: 'canvas-frame-palette-demo',
      font: 'canvas-frame-font-demo',
      text: 'canvas-frame-text-demo',
      graphic: 'canvas-frame-graphic-demo'
    };
    const targetId = idMap[targetKind] || `canvas-frame-${targetKind}-demo`;

    if (type === 'select') {
      this.onSelectObject(targetId, targetKind, `测试${targetKind}对象`);
    } else if (type === 'dwell') {
      this.recordEvent('dwell', targetId, targetKind, { durationSec: 4.0, simulated: true });
    } else if (type === 'fiddle') {
      this.recordEvent('fiddle', targetId, targetKind, { count: 4, timeWindowMs: 8000, simulated: true });
    } else if (type === 'idle') {
      this.recordEvent('idle', 'canvas-frame-main-work', 'main', { idleSec: 6.0, simulated: true });
    }
  }

  // Trigger Detector evaluation
  public evaluateTrigger(): TriggerSignal {
    const recent = this.events[0]; // Most recent event
    const now = Date.now();

    if (!recent) {
      return {
        shouldSuggest: false,
        reason: 'none',
        targetId: null,
        description: '暂无观察行为，静默监控中',
        timestamp: now
      };
    }

    const eventAgeMs = now - recent.timestamp;

    // Only consider events within last 30 seconds
    if (eventAgeMs > 30000) {
      return {
        shouldSuggest: false,
        reason: 'none',
        targetId: null,
        description: '最近观察事件已超时，静默监控中',
        timestamp: now
      };
    }

    // Rule 1: Fiddle detection
    if (recent.type === 'fiddle') {
      if (['font', 'text', 'graphic'].includes(recent.targetKind)) {
        return {
          shouldSuggest: true,
          reason: 'fiddle_spacing',
          targetId: recent.targetId,
          targetKind: recent.targetKind,
          description: `检测到在 8 秒内对${getKindLabel(recent.targetKind)}反复微调超过 3 次，符合排版对齐建议条件`,
          timestamp: now
        };
      } else {
        return {
          shouldSuggest: true,
          reason: 'fiddle_transform',
          targetId: recent.targetId,
          targetKind: recent.targetKind,
          description: `检测到对${getKindLabel(recent.targetKind)}反复调整，符合微调/变体建议条件`,
          timestamp: now
        };
      }
    }

    // Rule 2: Dwell detection
    if (recent.type === 'dwell') {
      if (recent.targetKind === 'palette') {
        return {
          shouldSuggest: true,
          reason: 'dwell_color',
          targetId: recent.targetId,
          targetKind: recent.targetKind,
          description: '检测到在色板停留超过 4 秒无操作，符合配色与衍生调色建议条件',
          timestamp: now
        };
      } else {
        return {
          shouldSuggest: true,
          reason: 'dwell_element',
          targetId: recent.targetId,
          targetKind: recent.targetKind,
          description: `检测到在${getKindLabel(recent.targetKind)}停留思考超过 4 秒，符合同风格搭配启发建议条件`,
          timestamp: now
        };
      }
    }

    // Rule 3: Idle after generate
    if (recent.type === 'idle') {
      return {
        shouldSuggest: true,
        reason: 'idle_after_generate',
        targetId: recent.targetId,
        targetKind: 'main',
        description: '生成主作品后进入静止状态超 6 秒，符合探索衍生变体建议条件',
        timestamp: now
      };
    }

    // Rule 4: Select only (not enough yet to pop suggestion)
    return {
      shouldSuggest: false,
      reason: 'none',
      targetId: recent.targetId,
      targetKind: recent.targetKind,
      description: `已选中${getKindLabel(recent.targetKind)}，正在观察是否有停留或微调动作`,
      timestamp: now
    };
  }
}

export function getKindLabel(kind: string): string {
  switch (kind) {
    case 'main':
      return '主作品';
    case 'palette':
      return '色板';
    case 'font':
      return '字体';
    case 'text':
      return '文字';
    case 'graphic':
      return '图形元素';
    case 'moodboard':
      return '情绪板';
    default:
      return kind || '画布对象';
  }
}

// Global Singleton
export const ambientObserver = new AmbientObserver();
if (typeof window !== 'undefined') {
  (window as any).ambientObserver = ambientObserver;
}
