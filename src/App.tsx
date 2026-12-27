/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { RecordMode } from './components/RecordMode';
import { PlaybackMode } from './components/PlaybackMode';
import { PatternNotationView } from './components/PatternNotationView';
import { MacroPadGuide } from './components/MacroPadGuide';
import { PatternManagerModal } from './components/PatternManagerModal';
import { Pattern, Terminology } from './types/crochet';
import { 
  loadPatterns, savePatterns, 
  loadActivePatternId, saveActivePatternId, 
  loadPreferences, savePreferences, AppPreferences,
  loadKeypadBindings, saveKeypadBindings
} from './utils/storage';
import { STARTER_PATTERNS } from './data/starterPatterns';
import { STITCH_DEFINITIONS } from './utils/stitches';

export default function App() {
  const [patterns, setPatterns] = useState<Pattern[]>(() => loadPatterns());
  const [activePatternId, setActivePatternId] = useState<string>(() => loadActivePatternId());
  const [activeTab, setActiveTab] = useState<'record' | 'playback' | 'notation' | 'hardware'>('record');
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [keyBindingsList, setKeyBindingsList] = useState(() => loadKeypadBindings());
  const [isPatternManagerOpen, setIsPatternManagerOpen] = useState(false);

  // Convert key bindings list into a quick map: stitchId -> key
  const keyBindingsMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of keyBindingsList) {
      map[b.stitchId] = b.key;
    }
    return map;
  }, [keyBindingsList]);

  // Sync state to local storage
  useEffect(() => {
    savePatterns(patterns);
  }, [patterns]);

  useEffect(() => {
    saveActivePatternId(activePatternId);
  }, [activePatternId]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    saveKeypadBindings(keyBindingsList);
  }, [keyBindingsList]);

  // Find active pattern
  const activePattern = patterns.find(p => p.id === activePatternId) || patterns[0] || STARTER_PATTERNS[0];

  const handleUpdateActivePattern = (updated: Pattern) => {
    setPatterns(prev => prev.map(p => p.id === updated.id ? updated : p));
  };

  const handleUpdatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences(prev => ({ ...prev, ...patch }));
  };

  const handleUpdateKeyBinding = (stitchId: string, newKey: string) => {
    setKeyBindingsList(prev => {
      const existing = prev.find(b => b.stitchId === stitchId);
      if (existing) {
        return prev.map(b => b.stitchId === stitchId ? { ...b, key: newKey } : b);
      }
      return [...prev, { stitchId, key: newKey, label: stitchId }];
    });
  };

  const handleResetBindings = () => {
    const defaultList = STITCH_DEFINITIONS.map(s => ({
      stitchId: s.id,
      key: s.defaultKey,
      label: s.abbrevUS
    }));
    setKeyBindingsList(defaultList);
  };

  const handleSelectPattern = (id: string) => {
    setActivePatternId(id);
    setIsPatternManagerOpen(false);
  };

  const handleCreatePattern = (newPattern: Pattern) => {
    setPatterns(prev => [newPattern, ...prev]);
    setActivePatternId(newPattern.id);
    setIsPatternManagerOpen(false);
    setActiveTab('record');
  };

  const handleDeletePattern = (id: string) => {
    const remaining = patterns.filter(p => p.id !== id);
    if (remaining.length === 0) {
      setPatterns(STARTER_PATTERNS);
      setActivePatternId(STARTER_PATTERNS[0].id);
    } else {
      setPatterns(remaining);
      if (activePatternId === id) {
        setActivePatternId(remaining[0].id);
      }
    }
  };

  const handleDuplicatePattern = (original: Pattern) => {
    const copy: Pattern = {
      ...original,
      id: `pattern-${Date.now()}`,
      title: `${original.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    setPatterns(prev => [copy, ...prev]);
    setActivePatternId(copy.id);
  };

  const handleImportPatterns = (imported: Pattern[]) => {
    const valid = imported.filter(p => p && p.title);
    if (valid.length > 0) {
      setPatterns(prev => [...valid, ...prev]);
      setActivePatternId(valid[0].id);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100/60 flex flex-col selection:bg-orange-200 selection:text-orange-950 font-sans">
      {/* Header with quick stats, navigation, audio toggles */}
      <Header
        pattern={activePattern}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        preferences={preferences}
        onUpdatePreferences={handleUpdatePreferences}
        onOpenPatternManager={() => setIsPatternManagerOpen(true)}
        onNewPattern={() => setIsPatternManagerOpen(true)}
      />

      {/* Main Tab Content */}
      <main className={`flex-1 ${activeTab === 'record' ? 'pb-0 lg:pb-12' : 'pb-12'}`}>
        {activeTab === 'record' && (
          <RecordMode
            pattern={activePattern}
            onUpdatePattern={handleUpdateActivePattern}
            onSwitchToPlayback={() => setActiveTab('playback')}
            preferences={preferences}
            keyBindings={keyBindingsMap}
          />
        )}

        {activeTab === 'playback' && (
          <PlaybackMode
            pattern={activePattern}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onSwitchToRecord={() => setActiveTab('record')}
          />
        )}

        {activeTab === 'notation' && (
          <PatternNotationView
            pattern={activePattern}
            onUpdatePattern={handleUpdateActivePattern}
            onSwitchToPlayback={() => setActiveTab('playback')}
            terminology={preferences.terminology}
          />
        )}

        {activeTab === 'hardware' && (
          <MacroPadGuide
            keyBindings={keyBindingsMap}
            onUpdateKeyBinding={handleUpdateKeyBinding}
            onResetBindings={handleResetBindings}
            terminology={preferences.terminology}
          />
        )}
      </main>

      {/* Pattern Manager Modal */}
      {isPatternManagerOpen && (
        <PatternManagerModal
          patterns={patterns}
          activePatternId={activePatternId}
          onSelectPattern={handleSelectPattern}
          onCreatePattern={handleCreatePattern}
          onDeletePattern={handleDeletePattern}
          onDuplicatePattern={handleDuplicatePattern}
          onImportPatterns={handleImportPatterns}
          onClose={() => setIsPatternManagerOpen(false)}
        />
      )}
    </div>
  );
}
