/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  Play, Pause, RotateCcw, SkipBack, SkipForward, Volume2, 
  VolumeX, Mic, MicOff, Maximize2, Minimize2, CheckCircle2, 
  Sparkles, Layers, ListOrdered, ArrowLeft, ArrowRight, Gauge
} from 'lucide-react';
import { Pattern, CompiledRow, CompiledStep, Terminology } from '../types/crochet';
import { getStitchDefinition } from '../utils/stitches';
import { soundFx, speakInstruction, stopSpeech } from '../utils/sound';
import { AppPreferences } from '../utils/storage';

interface PlaybackModeProps {
  pattern: Pattern;
  preferences: AppPreferences;
  onUpdatePreferences: (prefs: Partial<AppPreferences>) => void;
  onSwitchToRecord: () => void;
}

export const PlaybackMode: React.FC<PlaybackModeProps> = ({
  pattern,
  preferences,
  onUpdatePreferences,
  onSwitchToRecord
}) => {
  // Navigation indices
  const [currentRowIndex, setCurrentRowIndex] = useState<number>(0);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [currentSubIndex, setCurrentSubIndex] = useState<number>(0); // 0 to step.count - 1 for stitch granularity
  const [isPatternFinished, setIsPatternFinished] = useState<boolean>(false);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [showRowDrawer, setShowRowDrawer] = useState<boolean>(false);
  const [tapAnimation, setTapAnimation] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const rows = pattern.rows;
  const currentRow: CompiledRow | undefined = rows[currentRowIndex];
  const steps = currentRow?.steps || [];
  const currentStep: CompiledStep | undefined = steps[currentStepIndex];

  // Flattened total stitches calculation for row progress
  const rowProgress = useMemo(() => {
    if (!currentRow || steps.length === 0) return { current: 0, total: 0, percent: 0 };

    let completedStitches = 0;
    for (let i = 0; i < currentStepIndex; i++) {
      completedStitches += steps[i].stitchesYielded;
    }

    if (currentStep) {
      if (preferences.granularity === 'stitch' && currentStep.count > 1) {
        const perStitchYield = currentStep.stitchesYielded / currentStep.count;
        completedStitches += Math.floor(currentSubIndex * perStitchYield);
      }
    }

    const total = currentRow.totalStitches || 1;
    const percent = Math.min(100, Math.round((completedStitches / total) * 100));

    return {
      current: completedStitches,
      total,
      percent
    };
  }, [currentRow, steps, currentStepIndex, currentSubIndex, currentStep, preferences.granularity]);

  // Overall pattern progress
  const patternProgress = useMemo(() => {
    if (rows.length === 0) return 0;
    const progress = ((currentRowIndex + (rowProgress.percent / 100)) / rows.length) * 100;
    return Math.min(100, Math.round(progress));
  }, [currentRowIndex, rowProgress.percent, rows.length]);

  // Read aloud active instruction using Web Speech API
  const speakCurrentStep = useCallback((prefixPrompt?: string) => {
    if (!preferences.voiceEnabled || !currentStep) return;

    let textToSpeak = '';

    if (prefixPrompt) {
      textToSpeak += `${prefixPrompt}. `;
    }

    if (preferences.granularity === 'stitch' && currentStep.count > 1) {
      const def = getStitchDefinition(currentStep.stitchId);
      const stName = preferences.terminology === 'US' ? def.speechUS : def.speechUK;
      textToSpeak += `${stName}, stitch ${currentSubIndex + 1} of ${currentStep.count}`;
    } else {
      textToSpeak += preferences.terminology === 'US' ? currentStep.speechUS : currentStep.speechUK;
    }

    speakInstruction(textToSpeak, preferences.voiceRate);
  }, [preferences.voiceEnabled, preferences.voiceRate, preferences.granularity, preferences.terminology, currentStep, currentSubIndex]);

  // Advance to next step (or next sub-stitch)
  const handleNext = useCallback(() => {
    if (rows.length === 0 || !currentRow || !currentStep) return;

    // Trigger visual feedback and sound
    setTapAnimation(true);
    setTimeout(() => setTapAnimation(false), 150);

    if (preferences.soundEnabled) {
      soundFx.playNextStep();
    }

    // Stitch-level granularity handling
    if (preferences.granularity === 'stitch' && currentStep.count > 1) {
      if (currentSubIndex < currentStep.count - 1) {
        const nextSub = currentSubIndex + 1;
        setCurrentSubIndex(nextSub);
        return;
      }
    }

    // Reset sub-index when advancing to next step
    setCurrentSubIndex(0);

    // If more steps remain in current row
    if (currentStepIndex < steps.length - 1) {
      const nextStepIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextStepIdx);
      return;
    }

    // End of row reached: check if more rows exist
    if (currentRowIndex < rows.length - 1) {
      const nextRowIdx = currentRowIndex + 1;
      setCurrentRowIndex(nextRowIdx);
      setCurrentStepIndex(0);
      setCurrentSubIndex(0);

      if (preferences.soundEnabled) {
        soundFx.playRowComplete();
      }

      const nextRow = rows[nextRowIdx];
      const rowName = nextRow.isRound ? `Round ${nextRow.rowNumber}` : `Row ${nextRow.rowNumber}`;
      if (preferences.voiceEnabled) {
        speakInstruction(
          `Row ${currentRow.rowNumber} complete. Starting ${rowName}.`,
          preferences.voiceRate
        );
      }
      return;
    }

    // Entire Pattern Complete!
    setIsPatternFinished(true);
    if (preferences.soundEnabled) {
      soundFx.playRowComplete();
    }
    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch {
      // ignore
    }
    if (preferences.voiceEnabled) {
      speakInstruction('Congratulations! Pattern complete!', preferences.voiceRate);
    }
  }, [
    rows, currentRow, currentStep, currentStepIndex, steps.length,
    currentRowIndex, currentSubIndex, preferences
  ]);

  // Step backwards (Frog / Undo)
  const handlePrevious = useCallback(() => {
    if (preferences.soundEnabled) {
      soundFx.playFrog();
    }
    setIsPatternFinished(false);

    // If in stitch granularity and inside multi-count step
    if (preferences.granularity === 'stitch' && currentSubIndex > 0) {
      setCurrentSubIndex(prev => prev - 1);
      return;
    }

    // If within same row
    if (currentStepIndex > 0) {
      const prevStepIdx = currentStepIndex - 1;
      const prevStep = steps[prevStepIdx];
      setCurrentStepIndex(prevStepIdx);
      setCurrentSubIndex(prevStep ? Math.max(0, prevStep.count - 1) : 0);
      return;
    }

    // If at start of row, go to previous row if possible
    if (currentRowIndex > 0) {
      const prevRowIdx = currentRowIndex - 1;
      const prevRow = rows[prevRowIdx];
      setCurrentRowIndex(prevRowIdx);
      const lastStepIdx = prevRow.steps.length - 1;
      setCurrentStepIndex(Math.max(0, lastStepIdx));
      const lastStep = prevRow.steps[lastStepIdx];
      setCurrentSubIndex(lastStep ? Math.max(0, lastStep.count - 1) : 0);
    }
  }, [preferences.soundEnabled, preferences.granularity, currentSubIndex, currentStepIndex, steps, currentRowIndex, rows]);

  // Restart row
  const handleRestartRow = () => {
    setCurrentStepIndex(0);
    setCurrentSubIndex(0);
    setIsPatternFinished(false);
  };

  // Jump to specific row
  const handleJumpToRow = (rowIdx: number) => {
    setCurrentRowIndex(rowIdx);
    setCurrentStepIndex(0);
    setCurrentSubIndex(0);
    setIsPatternFinished(false);
    setShowRowDrawer(false);
  };

  // Speak aloud whenever step changes (if autoVoice is enabled)
  useEffect(() => {
    if (!isPatternFinished && currentStep) {
      speakCurrentStep();
    }
    return () => {
      stopSpeech();
    };
  }, [currentRowIndex, currentStepIndex, currentSubIndex, isPatternFinished]);

  // Foot Pedal & Spacebar Keyboard Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid firing if focusing an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // Spacebar or Enter advances step
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }

      // Backspace, Left arrow or 'b' steps backwards
      if (e.key === 'Backspace' || e.key === 'ArrowLeft' || e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handlePrevious();
      }

      // 'r' repeats voice aloud
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        speakCurrentStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrevious, speakCurrentStep]);

  // Toggle full screen container
  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullScreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullScreen(false);
    }
  };

  if (rows.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-amber-100 flex items-center justify-center text-3xl">
          🧶
        </div>
        <h2 className="text-xl font-bold text-stone-900">No Rows in this Pattern Yet</h2>
        <p className="text-sm text-stone-600 max-w-md mx-auto">
          Switch to <strong>Record Mode</strong> to start recording your crochet stitches, or select a starter pattern from the Library.
        </p>
        <button
          onClick={onSwitchToRecord}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-orange-600 text-white font-semibold shadow-md shadow-orange-600/30 hover:bg-orange-700 transition"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Go to Record Mode</span>
        </button>
      </div>
    );
  }

  const def = currentStep ? getStitchDefinition(currentStep.stitchId) : null;
  const currentLabel = currentStep 
    ? (preferences.terminology === 'US' ? currentStep.labelUS : currentStep.labelUK)
    : '';

  const nextStep = steps[currentStepIndex + 1];
  const nextLabel = nextStep 
    ? (preferences.terminology === 'US' ? nextStep.labelUS : nextStep.labelUK)
    : (currentRowIndex < rows.length - 1 ? 'End of row (next row follows)' : 'Pattern Complete');

  const prevStep = steps[currentStepIndex - 1];

  return (
    <div 
      ref={containerRef}
      className={`max-w-5xl mx-auto px-3 sm:px-6 py-4 flex flex-col ${
        isFullScreen ? 'fixed inset-0 z-50 bg-amber-50/95 p-6 overflow-y-auto max-w-none' : ''
      }`}
    >
      {/* Top Playback Toolbar */}
      <div className="flex items-center justify-between gap-3 bg-white border border-stone-200/90 rounded-2xl p-3 shadow-2xs mb-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setShowRowDrawer(!showRowDrawer)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
          >
            <ListOrdered className="w-4 h-4 text-stone-600" />
            <span>
              {currentRow?.isRound ? `Rnd ${currentRow.rowNumber}` : `Row ${currentRow?.rowNumber}`} of {rows.length}
            </span>
          </button>

          {/* Granularity mode toggle */}
          <div className="hidden sm:flex items-center bg-stone-100 p-0.5 rounded-xl border border-stone-200 text-xs">
            <button
              onClick={() => onUpdatePreferences({ granularity: 'group' })}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                preferences.granularity === 'group'
                  ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Advances by instruction group (e.g. 3 sc at once)"
            >
              Group Level
            </button>
            <button
              onClick={() => onUpdatePreferences({ granularity: 'stitch' })}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                preferences.granularity === 'stitch'
                  ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Advances stitch-by-stitch with progress pips (1/3, 2/3, 3/3)"
            >
              Stitch Level
            </button>
          </div>
        </div>

        {/* Playback Controls & Voice Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs">
          {/* Repeat Voice aloud */}
          <button
            onClick={() => speakCurrentStep()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-50 text-orange-900 border border-orange-200 hover:bg-orange-100 font-medium transition"
            title="Repeat stitch audio aloud (Key: R)"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Repeat Voice</span>
          </button>

          {/* Voice rate speed picker */}
          <button
            onClick={() => {
              const rates = [0.8, 1.0, 1.2, 1.4];
              const nextRate = rates[(rates.indexOf(preferences.voiceRate) + 1) % rates.length] || 1.0;
              onUpdatePreferences({ voiceRate: nextRate });
            }}
            className="px-2 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-mono text-xs font-semibold"
            title="Speech speed"
          >
            {preferences.voiceRate}x
          </button>

          {/* Fullscreen Zen Mode */}
          <button
            onClick={toggleFullScreen}
            className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition"
            title="Zen / Fullscreen Stand Mode"
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Row Drawer Modal / Dropdown */}
      {showRowDrawer && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-lg mb-4 space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">
              Jump to Pattern Row / Round
            </h4>
            <button
              onClick={() => setShowRowDrawer(false)}
              className="text-xs text-stone-500 hover:text-stone-900"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {rows.map((row, idx) => (
              <button
                key={row.id || idx}
                onClick={() => handleJumpToRow(idx)}
                className={`p-2.5 rounded-xl border text-left text-xs transition ${
                  idx === currentRowIndex
                    ? 'bg-orange-600 text-white border-orange-600 font-bold shadow-xs'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                <div className="font-bold">
                  {row.isRound ? `Rnd ${row.rowNumber}` : `Row ${row.rowNumber}`}
                </div>
                <div className={`text-[10px] truncate ${idx === currentRowIndex ? 'text-orange-100' : 'text-stone-500'}`}>
                  {row.totalStitches} sts
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Focus Card: The Active Crochet Step */}
      <div className="bg-white rounded-3xl border-2 border-stone-200 shadow-md p-6 sm:p-8 space-y-6 relative overflow-hidden">
        
        {/* Subtle decorative CYC Symbol in background */}
        <div className="absolute right-4 bottom-4 text-stone-100 font-mono text-9xl font-black select-none pointer-events-none opacity-50">
          {def?.symbol || '➰'}
        </div>

        {/* Row & Overall Progress Bars */}
        <div className="space-y-2 relative z-10">
          <div className="flex items-center justify-between text-xs text-stone-600">
            <div className="flex items-center gap-2">
              <span className="font-bold text-stone-900 text-sm">
                {currentRow?.isRound ? `Round ${currentRow.rowNumber}` : `Row ${currentRow?.rowNumber}`}
              </span>
              <span className="text-stone-300">•</span>
              <span>{rowProgress.current} / {rowProgress.total} stitches</span>
            </div>
            <span className="font-mono font-semibold text-orange-600">
              {rowProgress.percent}% of row
            </span>
          </div>

          {/* Row Progress bar */}
          <div className="w-full h-3 rounded-full bg-stone-100 overflow-hidden p-0.5 border border-stone-200">
            <div 
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-600 transition-all duration-300 shadow-xs"
              style={{ width: `${rowProgress.percent}%` }}
            />
          </div>
        </div>

        {/* Step Sequence Pills (Context awareness) */}
        <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none relative z-10">
          {steps.map((step, idx) => {
            const isPast = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            const label = preferences.terminology === 'US' ? step.labelUS : step.labelUK;

            return (
              <div
                key={step.id || idx}
                onClick={() => {
                  setCurrentStepIndex(idx);
                  setCurrentSubIndex(0);
                }}
                className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all shrink-0 ${
                  isCurrent
                    ? 'bg-stone-900 text-white shadow-sm ring-2 ring-orange-500 ring-offset-2'
                    : isPast
                    ? 'bg-stone-100 text-stone-400 line-through'
                    : 'bg-stone-50 text-stone-600 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {label}
              </div>
            );
          })}
        </div>

        {/* Giant Active Instruction Display */}
        <div className="py-6 sm:py-10 text-center space-y-4 relative z-10">
          
          {/* Craft Yarn Council Symbol Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-amber-100 border border-amber-300/80 text-amber-950 font-bold text-sm shadow-xs">
            <span className="font-mono text-xl">{def?.symbol}</span>
            <span>{def?.name}</span>
          </div>

          {/* Giant Instruction */}
          <div className="text-4xl sm:text-6xl md:text-7xl font-extrabold text-stone-900 tracking-tight select-none">
            {currentLabel}
          </div>

          {/* Stitch-level sub-progress pips (e.g. 1 of 3, 2 of 3) */}
          {preferences.granularity === 'stitch' && currentStep && currentStep.count > 1 && (
            <div className="space-y-2">
              <div className="text-sm font-semibold text-stone-600">
                Stitch {currentSubIndex + 1} of {currentStep.count}
              </div>
              <div className="flex items-center justify-center gap-2">
                {Array.from({ length: currentStep.count }).map((_, pipIdx) => (
                  <div
                    key={pipIdx}
                    className={`w-4 h-4 rounded-full transition-all ${
                      pipIdx <= currentSubIndex
                        ? 'bg-orange-600 scale-110 shadow-xs'
                        : 'bg-stone-200'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Up Next Preview */}
          <div className="text-xs text-stone-400 font-mono pt-2">
            Up Next: <span className="font-semibold text-stone-600">{nextLabel}</span>
          </div>
        </div>

        {/* Fine-grain Stepping Controls (Step Back / Reset / Next) */}
        <div className="flex items-center justify-between pt-2 border-t border-stone-100 relative z-10 text-xs">
          <button
            onClick={handlePrevious}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold transition"
            title="Step Back / Frog 1 stitch (Backspace or Left Arrow)"
          >
            <SkipBack className="w-4 h-4" />
            <span>Frog / Back</span>
          </button>

          <button
            onClick={handleRestartRow}
            className="flex items-center gap-1 px-3 py-2 rounded-xl hover:bg-stone-100 text-stone-500 transition"
            title="Restart current row"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart Row</span>
          </button>

          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold transition"
          >
            <span>Next</span>
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Massive Hands-Free Target: The Giant "DONE / NEXT" Button */}
      <div className="mt-5 relative">
        <button
          onClick={handleNext}
          className={`w-full py-8 sm:py-12 rounded-3xl font-extrabold text-2xl sm:text-3xl text-white shadow-xl transition-all select-none transform flex flex-col items-center justify-center gap-2 relative overflow-hidden ${
            tapAnimation ? 'scale-98 ring-8 ring-orange-300' : 'hover:scale-[1.01]'
          } bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 shadow-orange-600/30`}
        >
          {/* Pulsing indicator */}
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 fill-white text-orange-600 shadow-sm" />
            <span>DONE / NEXT STITCH</span>
          </div>

          <span className="text-xs sm:text-sm font-medium tracking-wide text-orange-100/90 font-mono">
            Tap anywhere, press Spacebar, or tap USB Foot Pedal
          </span>
        </button>
      </div>

      {/* Finished Modal */}
      {isPatternFinished && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-5 shadow-2xl border border-stone-100">
            <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center text-4xl shadow-inner">
              🎉
            </div>
            
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-stone-900">Pattern Completed!</h3>
              <p className="text-stone-600 text-sm">
                You successfully completed all {rows.length} {pattern.isRoundMode ? 'rounds' : 'rows'} in <strong>{pattern.title}</strong>!
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 text-left space-y-1 font-mono">
              <div>Total Rows: {rows.length}</div>
              <div>Hook: {pattern.hookSize || 'Standard'}</div>
              <div>Terminology: {preferences.terminology}</div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                onClick={() => {
                  setCurrentRowIndex(0);
                  setCurrentStepIndex(0);
                  setCurrentSubIndex(0);
                  setIsPatternFinished(false);
                }}
                className="flex-1 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm transition"
              >
                Restart Pattern
              </button>
              <button
                onClick={onSwitchToRecord}
                className="flex-1 py-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-sm transition"
              >
                Record More
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
