/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 领航员 - 行为观察层 调试面板 (Debug Panel)
 */

import { ambientObserver, BehaviorEvent, TriggerSignal, getKindLabel } from './observer';

export function mountDebugPanel() {
  if (typeof document === 'undefined') return;

  // Avoid duplicate mounting
  if (document.getElementById('nav-observer-debug-panel')) {
    return;
  }

  // Create panel wrapper in bottom-left next to zoom controls
  const container = document.createElement('div');
  container.id = 'nav-observer-debug-panel';
  container.className = 'fixed z-[150] font-sans text-xs select-none transition-all duration-300';
  document.body.appendChild(container);

  // Default to minimized (collapsed) state as requested
  let isCollapsed = true;

  // Dynamically position the panel to the right of zoom-controls
  const updatePosition = () => {
    const zoomControls = document.getElementById('zoom-controls');
    if (zoomControls) {
      const rect = zoomControls.getBoundingClientRect();
      if (rect && rect.right > 0) {
        container.style.left = `${Math.round(rect.right + 12)}px`;
        container.style.bottom = '32px';
        return;
      }
    }
    // Fallback if zoom controls not found
    container.style.left = '276px';
    container.style.bottom = '32px';
  };

  window.addEventListener('resize', updatePosition);

  const render = () => {
    updatePosition();
    const recentEvents = ambientObserver.getRecentEvents(5);
    const triggerSignal = ambientObserver.evaluateTrigger();

    if (isCollapsed) {
      // Collapsed Pill view (Ultra-compact, matching canvas-free zoom controls UI)
      const hasCandidate = triggerSignal.shouldSuggest;
      const statusBorder = hasCandidate 
        ? 'border-emerald-300/80 bg-white/95 text-emerald-700 shadow-emerald-500/10' 
        : 'border-white/40 bg-white/90 text-gray-700';

      const indicatorPulse = hasCandidate 
        ? `<span class="relative flex h-2 w-2 shrink-0"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span></span>` 
        : `<span class="h-2 w-2 rounded-full bg-gray-300 shrink-0"></span>`;

      container.innerHTML = `
        <div id="debug-pill" class="cursor-pointer flex items-center space-x-2 px-3 h-9 ${statusBorder} backdrop-blur-md rounded-xl shadow-lg hover:bg-white active:scale-95 transition-all text-xs font-medium border">
          ${indicatorPulse}
          <span class="font-bold text-gray-800 text-[11.5px] tracking-tight">观察层</span>
          ${hasCandidate 
            ? `<span class="text-gray-300">|</span><span class="text-emerald-600 font-bold text-[11px] truncate max-w-[110px]">💡 ${triggerSignal.reason}</span>` 
            : `<span class="text-gray-400 text-[10px] font-mono">(${recentEvents.length})</span>`}
        </div>
      `;

      const pill = container.querySelector('#debug-pill');
      if (pill) {
        pill.addEventListener('click', () => {
          isCollapsed = false;
          render();
        });
      }
      return;
    }

    // Expanded view (styled with light canvas glassmorphism UI)
    const triggerCardClass = triggerSignal.shouldSuggest
      ? 'bg-emerald-50/90 text-emerald-900 border-emerald-200'
      : 'bg-gray-50/80 text-gray-700 border-gray-200/80';

    const eventsHTML = recentEvents.length === 0
      ? `<div class="text-gray-400 text-[11px] py-3 text-center italic">暂无检测到的行为事件，操作画布触发...</div>`
      : recentEvents.map((evt: BehaviorEvent) => {
          const timeStr = new Date(evt.timestamp).toTimeString().substring(0, 8);
          let badgeBg = 'bg-blue-50 text-blue-600 border-blue-200/80';
          let badgeIcon = '👆';

          if (evt.type === 'dwell') {
            badgeBg = 'bg-purple-50 text-purple-600 border-purple-200/80';
            badgeIcon = '⏱️';
          } else if (evt.type === 'fiddle') {
            badgeBg = 'bg-amber-50 text-amber-600 border-amber-200/80';
            badgeIcon = '⚡';
          } else if (evt.type === 'idle') {
            badgeBg = 'bg-cyan-50 text-cyan-600 border-cyan-200/80';
            badgeIcon = '💤';
          }

          let metaStr = '';
          if (evt.meta?.durationSec) metaStr = `停留 ${evt.meta.durationSec}s`;
          else if (evt.meta?.count) metaStr = `8s内微调 ${evt.meta.count} 次`;
          else if (evt.meta?.idleSec) metaStr = `生成后静止 ${evt.meta.idleSec}s`;
          else if (evt.meta?.targetName) metaStr = `${evt.meta.targetName}`;

          return `
            <div class="flex items-center justify-between bg-white/80 hover:bg-white border border-gray-100 rounded-xl px-2.5 py-1.5 transition-colors shadow-sm">
              <div class="flex items-center space-x-2">
                <span class="text-[10px] font-mono text-gray-400">${timeStr}</span>
                <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold border ${badgeBg} flex items-center gap-1">
                  <span>${badgeIcon}</span>
                  <span>${evt.type.toUpperCase()}</span>
                </span>
                <span class="text-gray-800 font-medium text-[11px]">${getKindLabel(evt.targetKind)}</span>
              </div>
              <span class="text-[10px] text-gray-500 truncate max-w-[110px] font-mono">${metaStr}</span>
            </div>
          `;
        }).join('');

    container.innerHTML = `
      <div class="w-[340px] bg-white/95 backdrop-blur-2xl border border-white/60 rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.12)] text-gray-800 space-y-3 relative origin-bottom-left animate-in fade-in zoom-in-95 duration-150">
        <!-- Header -->
        <div class="flex items-center justify-between pb-2 border-b border-gray-100">
          <div class="flex items-center space-x-2">
            <span class="w-2.5 h-2.5 rounded-full bg-[#5BB5B7] animate-pulse"></span>
            <span class="font-bold text-[12px] tracking-wide text-gray-900">行为观察层调试面板</span>
            <span class="bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded text-[9px] uppercase font-mono font-medium">Dev</span>
          </div>
          <div class="flex items-center space-x-1">
            <button id="btn-clear-observer" class="text-[10px] text-gray-400 hover:text-gray-700 hover:bg-gray-100 px-2 py-0.5 rounded transition-colors" title="清空记录">
              清空
            </button>
            <button id="btn-collapse-observer" class="text-[11px] text-gray-400 hover:text-gray-700 hover:bg-gray-100 w-5 h-5 rounded flex items-center justify-center transition-colors" title="最小化">
              ✕
            </button>
          </div>
        </div>

        <!-- 1. Trigger Detector Output -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            <span>triggerDetector 判断状态</span>
            <span class="font-mono text-[9px] text-gray-400">Signal</span>
          </div>
          <div class="p-2.5 rounded-xl border ${triggerCardClass} space-y-1">
            <div class="flex items-center justify-between">
              <span class="font-bold text-[11px] flex items-center space-x-1.5">
                <span>${triggerSignal.shouldSuggest ? '💡 候选建议已触发' : '💤 监控中（不弹卡片）'}</span>
              </span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 bg-black/5 rounded text-gray-600">
                reason: ${triggerSignal.reason}
              </span>
            </div>
            <p class="text-[11px] text-gray-600 leading-snug">
              ${triggerSignal.description}
            </p>
          </div>
        </div>

        <!-- 2. Recent 5 Events List -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            <span>最近 5 条行为事件 (Realtime)</span>
            <span class="font-mono text-[9px] text-gray-400">Last 5</span>
          </div>
          <div class="space-y-1.5 max-h-[150px] overflow-y-auto no-scrollbar">
            ${eventsHTML}
          </div>
        </div>

        <!-- 3. Manual Test Quick Trigger Buttons -->
        <div class="pt-2 border-t border-gray-100 space-y-1.5">
          <div class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">模拟测试事件</div>
          <div class="grid grid-cols-2 gap-1.5 text-[10px]">
            <button class="btn-sim-evt px-2 py-1.5 bg-gray-50 hover:bg-gray-100 active:scale-95 text-gray-700 rounded-lg border border-gray-200/80 font-medium transition-all text-center" data-type="select" data-kind="palette">
              👆 模拟选中色板
            </button>
            <button class="btn-sim-evt px-2 py-1.5 bg-gray-50 hover:bg-gray-100 active:scale-95 text-gray-700 rounded-lg border border-gray-200/80 font-medium transition-all text-center" data-type="dwell" data-kind="palette">
              ⏱️ 模拟色板停留 4s
            </button>
            <button class="btn-sim-evt px-2 py-1.5 bg-gray-50 hover:bg-gray-100 active:scale-95 text-gray-700 rounded-lg border border-gray-200/80 font-medium transition-all text-center" data-type="fiddle" data-kind="font">
              ⚡ 模拟字体微调 >3次
            </button>
            <button class="btn-sim-evt px-2 py-1.5 bg-gray-50 hover:bg-gray-100 active:scale-95 text-gray-700 rounded-lg border border-gray-200/80 font-medium transition-all text-center" data-type="idle" data-kind="main">
              💤 模拟生成静止 6s
            </button>
          </div>
        </div>
      </div>
    `;

    // Event handlers for Debug Panel buttons
    const collapseBtn = container.querySelector('#btn-collapse-observer');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        isCollapsed = true;
        render();
      });
    }

    const clearBtn = container.querySelector('#btn-clear-observer');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        ambientObserver.clearEvents();
      });
    }

    // Simulation buttons handler
    const simBtns = container.querySelectorAll('.btn-sim-evt');
    simBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const type = target.dataset.type as any;
        const kind = target.dataset.kind || 'palette';
        ambientObserver.simulate(type, kind);
      });
    });
  };

  // Subscribe to updates from ambientObserver
  ambientObserver.subscribe(() => {
    render();
  });

  // Initial render
  render();
}

