/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * useAmbientObserver React Hook
 */

import { useEffect, useState } from 'react';
import { ambientObserver, BehaviorEvent, TriggerSignal } from './observer';

export function useAmbientObserver() {
  const [events, setEvents] = useState<BehaviorEvent[]>(() => ambientObserver.getRecentEvents(5));
  const [signal, setSignal] = useState<TriggerSignal>(() => ambientObserver.evaluateTrigger());

  useEffect(() => {
    const unsubscribe = ambientObserver.subscribe(() => {
      setEvents(ambientObserver.getRecentEvents(5));
      setSignal(ambientObserver.evaluateTrigger());
    });
    return unsubscribe;
  }, []);

  return {
    events,
    signal,
    observer: ambientObserver,
    recordEvent: ambientObserver.recordEvent.bind(ambientObserver),
    onSelectObject: ambientObserver.onSelectObject.bind(ambientObserver),
    onObjectAction: ambientObserver.onObjectAction.bind(ambientObserver),
    onMainGenerate: ambientObserver.onMainGenerate.bind(ambientObserver),
    clearEvents: ambientObserver.clearEvents.bind(ambientObserver),
    simulate: ambientObserver.simulate.bind(ambientObserver)
  };
}
