/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Keyboard, Footprints, Printer, Sparkles, Sliders, 
  HelpCircle, CheckCircle, RefreshCw, Layers
} from 'lucide-react';
import { STITCH_DEFINITIONS, getStitchDefinition } from '../utils/stitches';
import { KeypadBinding, Terminology } from '../types/crochet';
import { soundFx } from '../utils/sound';

interface MacroPadGuideProps {
  keyBindings: Record<string, string>;
  onUpdateKeyBinding: (stitchId: string, newKey: string) => void;
  onResetBindings: () => void;
  terminology: Terminology;
}

export const MacroPadGuide: React.FC<MacroPadGuideProps> = ({
  keyBindings,
  onUpdateKeyBinding,
  onResetBindings,
  terminology
}) => {
  const [activeTab, setActiveTab] = useState<'setup' | 'rebind' | 'printable' | 'tester'>('setup');
  const [editingStitchId, setEditingStitchId] = useState<string | null>(null);
  const [lastTestedKey, setLastTestedKey] = useState<{ key: string; stitchName: string } | null>(null);

  // Key tester sandbox listener
  useEffect(() => {
    if (activeTab !== 'tester' && !editingStitchId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();

      if (editingStitchId) {
        // Rebinding active stitch
        const key = e.key === ' ' ? 'Space' : e.key;
        onUpdateKeyBinding(editingStitchId, key);
        setEditingStitchId(null);
        soundFx.playStitch();
        return;
      }

      if (activeTab === 'tester') {
        const key = e.key === ' ' ? 'Space' : e.key;
        // Find which stitch this key maps to
        let foundStitchName = 'Unmapped Key';
        for (const def of STITCH_DEFINITIONS) {
          const bound = keyBindings[def.id] || def.defaultKey;
          if (bound && bound.toLowerCase() === key.toLowerCase()) {
            foundStitchName = `${def.name} (${def.symbol})`;
            soundFx.playStitch();
            break;
          }
        }
        if (key === 'Space') {
          foundStitchName = 'Next Stitch / Foot Pedal (Playback)';
          soundFx.playNextStep();
        }

        setLastTestedKey({ key, stitchName: foundStitchName });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, editingStitchId, keyBindings, onUpdateKeyBinding]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-amber-600 to-orange-600 text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold backdrop-blur-xs">
          <Footprints className="w-3.5 h-3.5" />
          <span>Hands-Free Ergonomics Architecture</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          Macro Keypad & USB Foot Pedal Setup
        </h1>
        <p className="text-orange-100 text-xs sm:text-sm max-w-2xl leading-relaxed">
          Crocheting occupies both hands with yarn tension and your hook. StitchLoop is designed to eliminate screen-tapping friction by pairing inexpensive programmable hardware with the software engine.
        </p>

        {/* Tab switcher */}
        <div className="pt-2 flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('setup')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'setup'
                ? 'bg-white text-orange-950 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Hardware Architecture
          </button>
          <button
            onClick={() => setActiveTab('rebind')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'rebind'
                ? 'bg-white text-orange-950 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Keypad Bindings ({STITCH_DEFINITIONS.length} Stitches)
          </button>
          <button
            onClick={() => setActiveTab('tester')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'tester'
                ? 'bg-white text-orange-950 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Live Hardware Tester
          </button>
          <button
            onClick={() => setActiveTab('printable')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'printable'
                ? 'bg-white text-orange-950 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Printable Keycap Inserts
          </button>
        </div>
      </div>

      {/* Tab 1: Hardware Architecture Overview */}
      {activeTab === 'setup' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Card 1: 9-Key / 12-Key Macro Pad */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <Keyboard className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-stone-900">
                1. The Macro Keypad (Record Mode)
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Inexpensive mechanical macro keypads (typically $10–$20 on Amazon or AliExpress) feature 9 or 12 programmable mechanical switches with <strong>relegendable clear keycaps</strong>.
              </p>
              <ul className="text-xs text-stone-600 space-y-1.5 list-disc pl-4">
                <li>Configure the keys to send standard keystrokes: <strong>1, 2, 3, 4, 5, 6, 7, 8, 9</strong>.</li>
                <li>Print the chart symbol sheet below and slip tiny symbols under the transparent caps.</li>
                <li>As you crochet a row, your pinky or index finger taps the corresponding stitch key.</li>
              </ul>
            </div>

            {/* Card 2: USB Foot Pedal */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-800 flex items-center justify-center">
                <Footprints className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-stone-900">
                2. The USB Foot Pedal (Playback Mode)
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                A single USB foot switch pedal (commonly used by transcriptionists and musicians) plugs into your Mac, PC, or Android tablet via USB-C.
              </p>
              <ul className="text-xs text-stone-600 space-y-1.5 list-disc pl-4">
                <li>Set the pedal firmware to send <strong>Spacebar</strong> or <strong>Enter</strong>.</li>
                <li>In <strong>Playback Mode</strong>, your hands never leave your hook or yarn.</li>
                <li>Tap your foot to advance to the next stitch, and let the voice assistant read it aloud!</li>
              </ul>
            </div>

          </div>

          {/* Recommended 9-Key Layout Diagram */}
          <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4">
            <h3 className="font-bold text-sm uppercase tracking-wider text-stone-500">
              Recommended 9-Key Layout Map (3 x 3 Grid)
            </h3>
            
            <div className="max-w-md mx-auto grid grid-cols-3 gap-3 p-4 bg-stone-100 rounded-3xl border border-stone-200">
              {[
                { key: '1', st: 'ch', name: 'Chain', sym: '○' },
                { key: '2', st: 'slst', name: 'Slip St', sym: '●' },
                { key: '3', st: 'sc', name: 'Single', sym: '+' },
                { key: '4', st: 'hdc', name: 'Half Dbl', sym: 'T' },
                { key: '5', st: 'dc', name: 'Double', sym: '†' },
                { key: '6', st: 'tr', name: 'Treble', sym: '‡' },
                { key: '7', st: 'inc', name: 'Increase', sym: '∨' },
                { key: '8', st: 'dec', name: 'Decrease', sym: '∧' },
                { key: 'Enter', st: 'turn', name: 'Turn/Next', sym: '↻' }
              ].map(cell => (
                <div
                  key={cell.key}
                  className="bg-white p-3 rounded-2xl border-2 border-stone-300 shadow-xs flex flex-col items-center justify-center text-center space-y-1"
                >
                  <span className="font-mono text-2xl font-black text-stone-800">{cell.sym}</span>
                  <span className="font-bold text-xs text-stone-900">{cell.st}</span>
                  <span className="font-mono font-bold text-[10px] text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded">
                    Key: {cell.key}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Custom Keypad Rebinding */}
      {activeTab === 'rebind' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-stone-900 text-base">Key Re-mapping</h3>
              <p className="text-xs text-stone-500">
                Click any stitch below, then press any key on your keyboard or macro pad to bind it.
              </p>
            </div>
            <button
              onClick={onResetBindings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset to Defaults</span>
            </button>
          </div>

          {editingStitchId && (
            <div className="p-4 rounded-2xl bg-amber-500 text-white text-center font-bold text-sm animate-pulse">
              Press any key on your macro pad or keyboard now to bind to "{getStitchDefinition(editingStitchId).name}"...
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {STITCH_DEFINITIONS.map(stitch => {
              const currentKey = keyBindings[stitch.id] || stitch.defaultKey;
              const isEditing = editingStitchId === stitch.id;

              return (
                <div
                  key={stitch.id}
                  onClick={() => setEditingStitchId(stitch.id)}
                  className={`cursor-pointer p-3.5 rounded-2xl border-2 transition flex items-center justify-between ${
                    isEditing
                      ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-500'
                      : 'border-stone-200 hover:border-stone-300 bg-stone-50/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xl font-bold text-stone-700">{stitch.symbol}</span>
                    <div>
                      <div className="font-bold text-xs text-stone-900">{stitch.name}</div>
                      <div className="text-[10px] text-stone-500">{stitch.abbrevUS}</div>
                    </div>
                  </div>

                  <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-stone-800 shadow-2xs">
                    {currentKey ? currentKey.toUpperCase() : 'None'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Hardware Tester Sandbox */}
      {activeTab === 'tester' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-6 text-center animate-in fade-in">
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="font-bold text-lg text-stone-900">Hardware Input Live Monitor</h3>
            <p className="text-xs text-stone-600">
              Press any key on your macro pad or foot pedal to verify your device is recognized and mapped correctly.
            </p>
          </div>

          <div className="min-h-48 rounded-3xl border-2 border-dashed border-stone-300 bg-stone-50/60 p-8 flex flex-col items-center justify-center space-y-3">
            {lastTestedKey ? (
              <div className="space-y-2 animate-in zoom-in-95">
                <div className="text-xs uppercase font-mono font-bold text-stone-400">
                  Key Detected
                </div>
                <div className="font-mono text-4xl font-extrabold text-stone-900 bg-white px-6 py-2 rounded-2xl border border-stone-200 shadow-sm inline-block">
                  {lastTestedKey.key}
                </div>
                <div className="text-sm font-bold text-orange-600">
                  Action: {lastTestedKey.stitchName}
                </div>
              </div>
            ) : (
              <div className="text-stone-400 text-sm font-mono">
                Listening for keystrokes... Press any key on your macro pad or tap foot pedal.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Printable Keycap Symbols */}
      {activeTab === 'printable' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs space-y-4 animate-in fade-in print:p-0 print:border-none print:shadow-none">
          <div className="flex items-center justify-between print:hidden">
            <div>
              <h3 className="font-bold text-stone-900 text-base">Printable Keycap Inserts (15mm x 15mm)</h3>
              <p className="text-xs text-stone-500">
                Standard relegendable keycaps take 15mm square inserts. Print this sheet and cut along lines!
              </p>
            </div>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Sheet</span>
            </button>
          </div>

          {/* Printable 15x15mm Grid */}
          <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 print:bg-white print:border-none">
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 max-w-xl mx-auto">
              {STITCH_DEFINITIONS.map(stitch => (
                <div
                  key={stitch.id}
                  className="w-[60px] h-[60px] border-2 border-dashed border-stone-400 p-1 flex flex-col items-center justify-center text-center bg-white rounded-md select-none"
                  style={{ width: '60px', height: '60px' }}
                >
                  <span className="font-mono text-xl font-black text-stone-900 leading-none">
                    {stitch.symbol}
                  </span>
                  <span className="font-bold text-[10px] text-stone-800 mt-1 uppercase tracking-tight leading-none">
                    {stitch.abbrevUS}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
