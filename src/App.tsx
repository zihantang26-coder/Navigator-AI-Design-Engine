/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { mountDebugPanel } from './debugPanel';
import { useAmbientObserver } from './useAmbientObserver';
import { AmbientSuggestionCard } from './AmbientSuggestionCard';

export default function App() {
  useAmbientObserver();

  useEffect(() => {
    mountDebugPanel();
  }, []);

  return <AmbientSuggestionCard />;
}
