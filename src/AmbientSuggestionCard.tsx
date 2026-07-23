/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 领航员 - 情境化建议气泡卡片 (Ambient Suggestion Speech Bubble)
 * 在领航员左上方呼出，具备流体智能动效与精准对齐领航员左上角的气泡尾巴
 */

import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Palette, 
  Layout, 
  Wand2, 
  Lightbulb, 
  Maximize2, 
  Compass, 
  X, 
  Check,
  ArrowUpRight
} from 'lucide-react';
import { useAmbientObserver } from './useAmbientObserver';
import { TriggerSignal, getKindLabel } from './observer';

interface SuggestionMeta {
  category: string;
  badgeBg: string;
  icon: React.ComponentType<{ id?: string; className?: string }>;
  title: string;
  suggestion: string;
}

const SUGGESTION_MAP: Record<string, SuggestionMeta> = {
  fiddle_spacing: {
    category: '留白 / 排版',
    badgeBg: 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300',
    icon: Layout,
    title: '排版对齐建议',
    suggestion: '这版留白有点挤，要不要给标题上下各松一档？'
  },
  dwell_color: {
    category: '配色建议',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    icon: Palette,
    title: '调色盘灵感',
    suggestion: '在色板停留挺久了，要不要尝试把主色调微调为莫兰迪灰绿？'
  },
  idle_after_generate: {
    category: '衍生探索',
    badgeBg: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-700 dark:text-cyan-300',
    icon: Lightbulb,
    title: '变体探索',
    suggestion: '主作品已成型，需要为你生成几组不同构图与材质的衍生变体吗？'
  },
  fiddle_transform: {
    category: '图层与结构',
    badgeBg: 'bg-purple-500/10 border-purple-500/20 text-purple-700 dark:text-purple-300',
    icon: Maximize2,
    title: '尺寸微调提示',
    suggestion: '注意到你在频繁调整尺寸，要开启智能比例锁与自动居中对齐吗？'
  },
  dwell_element: {
    category: '风格搭配',
    badgeBg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-700 dark:text-indigo-300',
    icon: Wand2,
    title: '元素搭配推荐',
    suggestion: '正在思考元素搭配？推荐尝试同系列的极简线描矢量图形。'
  },
  default: {
    category: '设计启发',
    badgeBg: 'bg-[#009FBE]/10 border-[#009FBE]/20 text-[#009FBE]',
    icon: Compass,
    title: '情境建议',
    suggestion: '检测到思考停顿，需要为你匹配当前氛围的最佳图文排版方案吗？'
  }
};

export const AmbientSuggestionCard: React.FC = () => {
  const { signal } = useAmbientObserver();
  
  // Track ignored suggestions: Set of "targetId_reason"
  const [ignoredKeys, setIgnoredKeys] = useState<Set<string>>(() => new Set());
  
  // Currently displayed card state
  const [activeSignal, setActiveSignal] = useState<TriggerSignal | null>(null);
  
  // Adopted feedback state
  const [adoptedFeedback, setAdoptedFeedback] = useState<string | null>(null);

  // Dynamic positioning relative to Navigator Avatar (default offsets match right:404px, bottom:40px)
  const [pos, setPos] = useState<{ right: number; bottom: number }>({ right: 460, bottom: 98 });

  const cardRef = useRef<HTMLDivElement>(null);

  // Track position of navigator avatar orb dynamically
  useEffect(() => {
    const updatePosition = () => {
      const orbEl = document.getElementById('navigator-ai-orb') || document.getElementById('orb-original-parent');
      if (orbEl) {
        const rect = orbEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const orbLeft = rect.left;
          const orbTop = rect.top;
          
          // Position card bottom-right corner slightly offset top-left of orb
          const rightVal = window.innerWidth - orbLeft + 6;
          const bottomVal = window.innerHeight - orbTop + 6;
          
          setPos({ right: Math.max(20, rightVal), bottom: Math.max(20, bottomVal) });
        }
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const interval = setInterval(updatePosition, 300);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      clearInterval(interval);
    };
  }, []);

  // Reaction to trigger signal from observer
  useEffect(() => {
    if (!signal || !signal.shouldSuggest || !signal.targetId) {
      return;
    }

    const triggerKey = `${signal.targetId}_${signal.reason}`;
    
    // Ignore if user previously dismissed this exact trigger
    if (ignoredKeys.has(triggerKey)) {
      return;
    }

    // Only update if it's a new or different trigger
    if (!activeSignal || activeSignal.targetId !== signal.targetId || activeSignal.reason !== signal.reason) {
      setAdoptedFeedback(null);
      setActiveSignal(signal);
    }
  }, [signal, ignoredKeys, activeSignal]);

  // Handle canvas interactions to auto-dismiss (non-sticky behavior)
  useEffect(() => {
    if (!activeSignal) return;

    const handleGlobalClick = (e: MouseEvent | TouchEvent) => {
      if (cardRef.current && cardRef.current.contains(e.target as Node)) {
        return;
      }
      dismissCard(false);
    };

    window.addEventListener('mousedown', handleGlobalClick);
    return () => {
      window.removeEventListener('mousedown', handleGlobalClick);
    };
  }, [activeSignal]);

  const dismissCard = (permanentlyIgnore = false) => {
    if (!activeSignal) return;

    if (permanentlyIgnore && activeSignal.targetId) {
      const triggerKey = `${activeSignal.targetId}_${activeSignal.reason}`;
      setIgnoredKeys(prev => new Set(prev).add(triggerKey));
    }

    setActiveSignal(null);
    setAdoptedFeedback(null);
  };

  const handleAdopt = () => {
    if (!activeSignal) return;

    setAdoptedFeedback('✓ 已采纳此建议，属性已自动调整');

    setTimeout(() => {
      dismissCard(true);
    }, 1200);
  };

  const meta = activeSignal ? (SUGGESTION_MAP[activeSignal.reason] || SUGGESTION_MAP.default) : SUGGESTION_MAP.default;
  const IconComponent = meta.icon;
  const targetKindText = activeSignal ? getKindLabel(activeSignal.targetKind || '') : '';

  return (
    <AnimatePresence>
      {activeSignal && (
        <motion.div
          id="ambient-suggestion-card"
          ref={cardRef}
          initial={{ opacity: 0, scale: 0.82, y: 16, x: -8 }}
          animate={{ 
            opacity: 1, 
            scale: 1, 
            y: [0, -6, 0],
            x: 0,
            transition: {
              opacity: { duration: 0.22 },
              scale: { type: 'spring', stiffness: 380, damping: 25 },
              y: {
                repeat: Infinity,
                duration: 4,
                ease: 'easeInOut',
                delay: 0.25
              }
            }
          }}
          exit={{ 
            opacity: 0, 
            scale: 0.85, 
            y: 10,
            transition: { duration: 0.18, ease: 'easeIn' } 
          }}
          style={{ 
            position: 'fixed',
            right: `${pos.right}px`, 
            bottom: `${pos.bottom}px`,
            transformOrigin: 'bottom right' 
          }}
          className="z-[155] max-w-[340px] w-[90vw] sm:w-[320px] pointer-events-auto select-none"
        >
          {/* Target Indicator Header Pill */}
          <div id="ambient-suggestion-target-indicator" className="flex items-center justify-end mb-1.5 pr-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 bg-slate-900/80 dark:bg-slate-800/90 text-slate-200 text-[10px] font-medium rounded-full shadow-md border border-slate-700/60 backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-[#009FBE] animate-ping" />
              <span>指向对象: <strong id="ambient-suggestion-target-kind" className="text-emerald-300 font-semibold">{targetKindText}</strong></span>
            </span>
          </div>

          {/* Speech Bubble Container */}
          <div id="ambient-suggestion-bubble" className="relative overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-white/80 dark:border-slate-700/80 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.18)] p-4 text-slate-800 dark:text-slate-100">
            
            {/* Ambient Lighting Glow Background Accent */}
            <div className="absolute -right-10 -bottom-10 w-28 h-28 bg-gradient-to-br from-[#009FBE]/20 to-[#8FE1C3]/25 rounded-full blur-2xl pointer-events-none" />

            {/* Adopted Feedback Toast Mode */}
            {adoptedFeedback ? (
              <motion.div 
                id="ambient-suggestion-feedback"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="py-2 px-1 flex items-center space-x-3 text-emerald-600 dark:text-emerald-400 font-medium text-xs"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="flex-1 leading-snug">
                  <div className="font-bold text-slate-900 dark:text-slate-100 text-[13px]">采纳成功</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{adoptedFeedback}</div>
                </div>
              </motion.div>
            ) : (
              /* Normal Speech Bubble Suggestion Content */
              <div id="ambient-suggestion-content" className="space-y-2.5">
                {/* Header: Category Badge + Close Button */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#009FBE]" />
                    <span id="ambient-suggestion-badge" className={`inline-flex items-center space-x-1.2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeBg}`}>
                      <IconComponent id="ambient-suggestion-icon" className="w-3.5 h-3.5 mr-1" />
                      <span>{meta.category}</span>
                    </span>
                  </div>

                  {/* Dismiss / Close Button */}
                  <button
                    id="ambient-suggestion-close-btn"
                    onClick={() => dismissCard(true)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="忽略建议"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Speech Text */}
                <div className="space-y-1">
                  <p id="ambient-suggestion-text" className="text-[13px] font-medium leading-relaxed text-slate-700 dark:text-slate-200">
                    “{meta.suggestion}”
                  </p>
                </div>

                {/* Action Buttons */}
                <div id="ambient-suggestion-actions" className="pt-1.5 flex items-center justify-end space-x-2">
                  <button
                    id="ambient-suggestion-ignore-btn"
                    onClick={() => dismissCard(true)}
                    className="px-3.5 py-1.5 rounded-full text-[12px] font-semibold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer border border-slate-200/80 dark:border-slate-700/80 shadow-xs"
                    style={{ color: '#475569' }}
                  >
                    忽略
                  </button>
                  <button
                    id="ambient-suggestion-adopt-btn"
                    onClick={handleAdopt}
                    className="inline-flex items-center justify-center space-x-1.5 px-4 py-1.5 rounded-full text-[12px] font-bold text-white bg-[#009FBE] hover:bg-[#0089A5] active:scale-95 shadow-md shadow-[#009FBE]/30 transition-all cursor-pointer border border-[#009FBE]"
                    style={{ color: '#FFFFFF', backgroundColor: '#009FBE' }}
                  >
                    <span className="text-white font-bold text-[12px]" style={{ color: '#FFFFFF' }}>采纳</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-white opacity-95 stroke-[2.5]" style={{ color: '#FFFFFF' }} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Speech Bubble Tail pointing towards Navigator Avatar top-left (Bottom Right corner) */}
          <svg 
            id="ambient-suggestion-tail"
            className="absolute -bottom-3 -right-1 w-5 h-4 text-white/90 dark:text-slate-900/95 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.12)] pointer-events-none" 
            viewBox="0 0 20 16" 
            fill="currentColor"
          >
            <path d="M 0,0 L 20,16 L 10,0 Z" />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
};


