/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Undo2, RotateCcw, CornerDownLeft, Sparkles,
  Trash2, Layers, ArrowRight, Play, X
} from 'lucide-react';
import { Pattern, RecordedStitch, CompiledRow, StitchDefinition } from '../types/crochet';
import { STITCH_DEFINITIONS, getStitchDefinition } from '../utils/stitches';
import { compileRow } from '../utils/compiler';
import { soundFx } from '../utils/sound';
import { AppPreferences } from '../utils/storage';

interface RecordModeProps {
  pattern: Pattern;
  onUpdatePattern: (updated: Pattern) => void;
  onSwitchToPlayback: () => void;
  preferences: AppPreferences;
  keyBindings: Record<string, string>; // stitchId -> key
}

const BASIC_STITCHES = STITCH_DEFINITIONS.filter(s => s.category === 'basic');
const SHAPING_STITCHES = STITCH_DEFINITIONS.filter(s => s.category === 'shaping');
const STRUCTURAL_STITCHES = STITCH_DEFINITIONS.filter(s => s.category === 'structural');

export const RecordMode: React.FC<RecordModeProps> = ({
  pattern,
  onUpdatePattern,
  onSwitchToPlayback,
  preferences,
  keyBindings
}) => {
  // Current in-progress row raw stitches
  const [currentStitches, setCurrentStitches] = useState<RecordedStitch[]>([]);
  const [activeModifier, setActiveModifier] = useState<'blo' | 'flo' | 'same_st' | null>(null);
  const [sameStGroupId, setSameStGroupId] = useState<string | null>(null);
  const [repeatMultiplier, setRepeatMultiplier] = useState<number>(1);
  const [lastPressedStitchId, setLastPressedStitchId] = useState<string | null>(null);
  const [editingRowIndex, setEditingRowIndex] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState<boolean>(false);

  const tapeEndRef = useRef<HTMLDivElement>(null);
  const mobileNotationRef = useRef<HTMLDivElement>(null);

  // Auto-scroll stitch tape and compact notation readout as new stitches are recorded
  useEffect(() => {
    tapeEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (mobileNotationRef.current) {
      mobileNotationRef.current.scrollLeft = mobileNotationRef.current.scrollWidth;
    }
  }, [currentStitches.length]);

  // Reset inline clear confirmation after timeout or when stitches change
  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    if (confirmDeleteIdx === null) return;
    const timer = setTimeout(() => setConfirmDeleteIdx(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDeleteIdx]);

  // Determine current active row number
  const currentRowNumber = editingRowIndex !== null
    ? pattern.rows[editingRowIndex]?.rowNumber || 1
    : pattern.rows.length + 1;

  // Live compiled preview of what is currently recorded
  const liveCompiledRow = compileRow(
    currentStitches,
    currentRowNumber,
    pattern.isRoundMode
  );

  const liveNotationText = preferences.terminology === 'US'
    ? liveCompiledRow.textUS
    : liveCompiledRow.textUK;

  // Add stitch handler
  const handleAddStitch = useCallback((stitchId: string, count = 1) => {
    if (preferences.soundEnabled) {
      soundFx.playStitch();
    }

    setConfirmClear(false);
    setLastPressedStitchId(stitchId);
    setTimeout(() => setLastPressedStitchId(null), 160);

    const now = Date.now();
    const newItems: RecordedStitch[] = [];

    for (let i = 0; i < count; i++) {
      newItems.push({
        id: `${stitchId}-${now}-${Math.random().toString(36).substring(2, 6)}`,
        stitchId,
        timestamp: now + i,
        modifier: activeModifier,
        sameStGroupId: activeModifier === 'same_st' ? (sameStGroupId || undefined) : undefined
      });
    }

    setCurrentStitches(prev => [...prev, ...newItems]);

    if (repeatMultiplier > 1) {
      setRepeatMultiplier(1);
    }
  }, [preferences.soundEnabled, activeModifier, sameStGroupId, repeatMultiplier]);

  // Undo last stitch
  const handleUndo = useCallback(() => {
    if (currentStitches.length === 0) return;
    if (preferences.soundEnabled) {
      soundFx.playFrog();
    }
    setConfirmClear(false);
    setCurrentStitches(prev => prev.slice(0, -1));
  }, [currentStitches.length, preferences.soundEnabled]);

  // Clear current row (two-tap inline confirmation so no modal interrupts flow)
  const handleClear = useCallback(() => {
    if (currentStitches.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    if (preferences.soundEnabled) {
      soundFx.playFrog();
    }
    setCurrentStitches([]);
    setConfirmClear(false);
  }, [currentStitches.length, confirmClear, preferences.soundEnabled]);

  // Commit current row into pattern
  const handleCommitRow = useCallback(() => {
    if (currentStitches.length === 0) return;

    if (preferences.soundEnabled) {
      soundFx.playRowComplete();
    }

    const compiled = compileRow(
      currentStitches,
      currentRowNumber,
      pattern.isRoundMode
    );

    let updatedRows: CompiledRow[];

    if (editingRowIndex !== null) {
      updatedRows = [...pattern.rows];
      updatedRows[editingRowIndex] = compiled;
      setEditingRowIndex(null);
    } else {
      updatedRows = [...pattern.rows, compiled];
    }

    onUpdatePattern({
      ...pattern,
      rows: updatedRows,
      updatedAt: Date.now()
    });

    setCurrentStitches([]);
    setConfirmClear(false);
    if (activeModifier === 'same_st') {
      setActiveModifier(null);
      setSameStGroupId(null);
    }
  }, [currentStitches, currentRowNumber, pattern, editingRowIndex, onUpdatePattern, preferences.soundEnabled, activeModifier]);

  // Global Keyboard / Macro Pad event listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      const key = e.key;

      if (key === 'Enter') {
        e.preventDefault();
        handleCommitRow();
        return;
      }

      if (key === 'Backspace' || (key.toLowerCase() === 'z' && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        handleUndo();
        return;
      }

      for (const def of STITCH_DEFINITIONS) {
        const boundKey = keyBindings[def.id] || def.defaultKey;
        if (boundKey && key.toLowerCase() === boundKey.toLowerCase()) {
          e.preventDefault();
          handleAddStitch(def.id, repeatMultiplier);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleAddStitch, handleCommitRow, handleUndo, keyBindings, repeatMultiplier]);

  // Load existing row for editing
  const handleEditRow = (idx: number) => {
    const target = pattern.rows[idx];
    if (!target) return;
    setEditingRowIndex(idx);
    setCurrentStitches(target.rawStitches);
    setIsMobileHistoryOpen(false);
  };

  // Delete row (two-tap confirmation)
  const handleDeleteRow = (idx: number) => {
    if (confirmDeleteIdx !== idx) {
      setConfirmDeleteIdx(idx);
      return;
    }
    const updated = pattern.rows.filter((_, i) => i !== idx).map((row, i) => ({
      ...row,
      rowNumber: i + 1,
      textUS: row.textUS.replace(/^(Row|Rnd) \d+:/, `${row.isRound ? 'Rnd' : 'Row'} ${i + 1}:`),
      textUK: row.textUK.replace(/^(Row|Rnd) \d+:/, `${row.isRound ? 'Rnd' : 'Row'} ${i + 1}:`)
    }));
    onUpdatePattern({
      ...pattern,
      rows: updated,
      updatedAt: Date.now()
    });
    setConfirmDeleteIdx(null);
  };

  // Toggle Row vs Round
  const toggleRoundMode = () => {
    const newMode = !pattern.isRoundMode;
    const recompiled = pattern.rows.map((row) =>
      compileRow(row.rawStitches, row.rowNumber, newMode, row.notes)
    );
    onUpdatePattern({
      ...pattern,
      isRoundMode: newMode,
      rows: recompiled,
      updatedAt: Date.now()
    });
  };

  // Reusable compact stitch button (symbol + abbreviation only, no full name)
  const renderStitchButton = (
    stitch: StitchDefinition,
    ringClass: string,
    useMultiplier = true
  ) => {
    const abbrev = preferences.terminology === 'US' ? stitch.abbrevUS : stitch.abbrevUK;
    const fullName = preferences.terminology === 'US' ? stitch.fullNameUS : stitch.fullNameUK;
    const boundKey = keyBindings[stitch.id] || stitch.defaultKey;
    const isPressed = lastPressedStitchId === stitch.id;

    return (
      <button
        key={stitch.id}
        type="button"
        onClick={() => handleAddStitch(stitch.id, useMultiplier ? repeatMultiplier : 1)}
        title={fullName}
        aria-label={fullName}
        className={`relative flex flex-col items-center justify-center min-h-[48px] lg:min-h-[76px] px-1.5 py-1.5 lg:p-3 rounded-xl lg:rounded-2xl border-2 text-center transition-transform duration-150 active:scale-95 select-none ${stitch.colorClass} ${
          isPressed ? `ring-2 ${ringClass} scale-95 shadow-inner` : 'shadow-2xs'
        }`}
      >
        {boundKey && (
          <span className="hidden sm:inline-block absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-stone-900/10 text-stone-900 font-mono font-bold text-[10px] leading-none">
            {boundKey.toUpperCase()}
          </span>
        )}
        <span className="font-mono text-lg sm:text-xl lg:text-2xl font-black opacity-90 leading-none">
          {stitch.symbol}
        </span>
        <span className="font-bold text-xs sm:text-sm tracking-tight leading-tight mt-0.5 whitespace-nowrap">
          {abbrev}
        </span>
      </button>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-2.5 py-2 lg:px-6 lg:py-4 h-[calc(100dvh-76px)] min-h-[470px] lg:h-auto lg:min-h-0 flex flex-col lg:block gap-2 lg:space-y-4">
      {/* Desktop Status Banner */}
      <div className="hidden lg:flex items-center justify-between gap-3 bg-amber-100/70 border border-amber-200 rounded-2xl p-3.5 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            {editingRowIndex !== null ? 'Edit' : 'Rec'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-stone-900 text-base">
                {editingRowIndex !== null
                  ? `Editing ${pattern.isRoundMode ? 'Round' : 'Row'} ${currentRowNumber}`
                  : `Recording ${pattern.isRoundMode ? 'Round' : 'Row'} ${currentRowNumber}`}
              </h2>
              <button
                onClick={toggleRoundMode}
                className="text-xs px-2 py-0.5 rounded-md bg-white border border-amber-300 text-amber-900 font-medium hover:bg-amber-50 transition whitespace-nowrap"
                title="Toggle between Flat Rows and Circular/Spiral Rounds"
              >
                {pattern.isRoundMode ? 'Round Mode' : 'Flat Rows'}
              </button>
            </div>
            <p className="text-xs text-stone-600">
              Tap stitch abbreviations or use macro pad keys 1–9. Consecutive stitches compress automatically.
            </p>
          </div>
        </div>

        {pattern.rows.length > 0 && (
          <button
            onClick={onSwitchToPlayback}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition shadow-xs whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play Pattern ({pattern.rows.length})</span>
          </button>
        )}
      </div>

      {/* Mobile Compact Live Notation Strip (< lg) */}
      <div className="lg:hidden shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={toggleRoundMode}
              className="font-bold text-stone-900 hover:text-orange-700 flex items-center gap-1 whitespace-nowrap"
              title="Tap to toggle Flat Rows vs Rounds"
            >
              <span>
                {editingRowIndex !== null ? 'Edit ' : ''}
                {pattern.isRoundMode ? `Rnd ${currentRowNumber}` : `Row ${currentRowNumber}`}
              </span>
            </button>
            <span className="text-stone-400" aria-hidden="true">·</span>
            <span className="font-mono text-stone-600 tabular-nums whitespace-nowrap">
              {liveCompiledRow.totalStitches} sts
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileHistoryOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-semibold text-[11px] active:bg-stone-100 whitespace-nowrap"
            >
              <Layers className="w-3 h-3 text-stone-500" />
              <span className="tabular-nums">Rows ({pattern.rows.length})</span>
            </button>
          </div>
        </div>

        <div
          ref={mobileNotationRef}
          className="bg-stone-900 text-white rounded-xl px-3 py-2 font-mono text-sm font-semibold whitespace-nowrap overflow-x-auto border border-stone-800"
        >
          {currentStitches.length === 0 ? (
            <span className="text-stone-400 font-sans font-normal text-xs">
              Tap stitches below to record {pattern.isRoundMode ? `Rnd ${currentRowNumber}` : `Row ${currentRowNumber}`}
            </span>
          ) : (
            <span>{liveNotationText}</span>
          )}
        </div>
      </div>

      {/* Main Content Area: Single-screen compact deck on Mobile, 2-column grid on Desktop */}
      <div className="flex-1 min-h-0 flex flex-col gap-2 lg:grid lg:grid-cols-12 lg:gap-5">
        {/* Left / Primary: Modifiers + All 13 Stitch Buttons */}
        <div className="flex-1 min-h-0 flex flex-col gap-2 lg:col-span-7 lg:space-y-3 lg:block">
          {/* Single-Row Modifiers & Multiplier Bar */}
          <div className="shrink-0 bg-white rounded-xl lg:rounded-2xl px-2 py-1.5 lg:p-3 border border-stone-200/90 shadow-2xs flex items-center justify-between gap-1.5 text-xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveModifier(prev => prev === 'blo' ? null : 'blo');
                  setSameStGroupId(null);
                }}
                className={`px-2 lg:px-2.5 py-1.5 rounded-lg border font-semibold transition whitespace-nowrap ${
                  activeModifier === 'blo'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
                title="Back Loop Only"
              >
                BLO
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModifier(prev => prev === 'flo' ? null : 'flo');
                  setSameStGroupId(null);
                }}
                className={`px-2 lg:px-2.5 py-1.5 rounded-lg border font-semibold transition whitespace-nowrap ${
                  activeModifier === 'flo'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
                title="Front Loop Only"
              >
                FLO
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeModifier === 'same_st') {
                    setActiveModifier(null);
                    setSameStGroupId(null);
                  } else {
                    setActiveModifier('same_st');
                    setSameStGroupId(`same-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`);
                  }
                }}
                className={`px-2 lg:px-2.5 py-1.5 rounded-lg border font-semibold transition whitespace-nowrap ${
                  activeModifier === 'same_st'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
                title="Work stitches into same stitch — wrapped in parentheses ( ... )"
              >
                (Same)
              </button>
            </div>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 6].map(num => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRepeatMultiplier(num)}
                  className={`w-7 h-7 lg:w-8 lg:h-8 rounded-lg font-mono font-bold text-xs transition tabular-nums ${
                    repeatMultiplier === num
                      ? 'bg-orange-600 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  ×{num}
                </button>
              ))}
            </div>
          </div>

          {/* Unified Stitch Keypad (4 full rows: Basic 3x2, Shaping 4x1, Structural 3x1) */}
          <div className="flex-1 min-h-0 flex flex-col gap-1.5 lg:gap-3">
            {/* Basic Stitches: 3 cols x 2 rows */}
            <div className="flex-[2] min-h-0 grid grid-cols-3 gap-1.5 lg:gap-2.5 lg:bg-white lg:p-3.5 lg:rounded-2xl lg:border lg:border-stone-200/90 lg:shadow-2xs">
              {BASIC_STITCHES.map(stitch => renderStitchButton(stitch, 'ring-orange-400', true))}
            </div>

            {/* Shaping Stitches: 4 cols x 1 row */}
            <div className="flex-1 min-h-0 grid grid-cols-4 gap-1.5 lg:gap-2.5 lg:bg-white lg:p-3.5 lg:rounded-2xl lg:border lg:border-stone-200/90 lg:shadow-2xs">
              {SHAPING_STITCHES.map(stitch => renderStitchButton(stitch, 'ring-emerald-400', true))}
            </div>

            {/* Structural Controls: 3 cols x 1 row */}
            <div className="flex-1 min-h-0 grid grid-cols-3 gap-1.5 lg:gap-2.5 lg:bg-white lg:p-3.5 lg:rounded-2xl lg:border lg:border-stone-200/90 lg:shadow-2xs">
              {STRUCTURAL_STITCHES.map(stitch => renderStitchButton(stitch, 'ring-sky-400', false))}
            </div>
          </div>

          {/* Mobile Row Actions Bar (Pinned at bottom of thumb zone, zero scroll) */}
          <div className="lg:hidden shrink-0 grid grid-cols-4 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={currentStitches.length === 0}
              className="col-span-1 h-12 flex items-center justify-center gap-1 rounded-xl bg-stone-800 active:bg-stone-700 text-stone-100 disabled:opacity-40 text-xs font-semibold transition whitespace-nowrap"
              aria-label="Undo last stitch"
            >
              <Undo2 className="w-4 h-4" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={currentStitches.length === 0}
              className={`col-span-1 h-12 flex items-center justify-center gap-1 rounded-xl text-xs font-semibold transition disabled:opacity-40 whitespace-nowrap ${
                confirmClear
                  ? 'bg-red-600 text-white'
                  : 'bg-stone-200 active:bg-stone-300 text-stone-800'
              }`}
              aria-label="Clear current row"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmClear ? 'Sure?' : 'Clear'}</span>
            </button>

            <button
              type="button"
              onClick={handleCommitRow}
              disabled={currentStitches.length === 0}
              className="col-span-2 h-12 flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 active:bg-orange-500 text-white disabled:opacity-40 text-sm font-bold transition shadow-sm whitespace-nowrap"
            >
              <CornerDownLeft className="w-4 h-4" />
              <span>{editingRowIndex !== null ? 'Save Row' : 'Next Row'}</span>
            </button>
          </div>
        </div>

        {/* Desktop Right Column: Live Compiler Card & Recorded Rows History */}
        <div className="hidden lg:block lg:col-span-5 space-y-4">
          {/* Active Row Live Compiler Card */}
          <div className="bg-stone-900 text-stone-100 rounded-3xl p-5 shadow-lg border border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-wide text-stone-200">
                {editingRowIndex !== null
                  ? `Editing ${pattern.isRoundMode ? 'Round' : 'Row'} ${currentRowNumber}`
                  : `Live ${pattern.isRoundMode ? 'Round' : 'Row'} ${currentRowNumber}`}
              </h3>
              <span className="text-xs text-stone-400 font-mono tabular-nums">
                {currentStitches.length} taps
              </span>
            </div>

            {/* Compiled Standard Notation Preview */}
            <div className="bg-stone-800/90 rounded-2xl p-4 border border-stone-700/80 space-y-2">
              <div className="text-[11px] font-mono text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Auto-compressed notation</span>
              </div>

              <div className="font-mono text-lg font-bold text-white tracking-tight break-words">
                {currentStitches.length === 0 ? (
                  <span className="text-stone-500 italic text-sm font-normal">
                    Ready to record. Tap any stitch or press 1–9.
                  </span>
                ) : (
                  liveNotationText
                )}
              </div>

              {currentStitches.length > 0 && (
                <div className="pt-2 border-t border-stone-700/60 flex items-center justify-between text-xs text-stone-400 tabular-nums">
                  <span>
                    Yield: <strong className="text-emerald-400 font-mono">{liveCompiledRow.totalStitches} sts</strong>
                  </span>
                  <span>
                    Consumes: {liveCompiledRow.steps.reduce((sum, s) => sum + s.stitchesConsumed, 0)} sts
                  </span>
                </div>
              )}
            </div>

            {/* Tape of Raw Stitches */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-stone-400 flex items-center justify-between">
                <span>Raw stitch sequence</span>
                {currentStitches.length > 0 && (
                  <span className="text-stone-500 text-[11px]">Latest on right</span>
                )}
              </div>

              <div className="bg-stone-950/60 rounded-xl p-2.5 min-h-[64px] max-h-32 overflow-x-auto flex items-center gap-1.5 border border-stone-800/70">
                {currentStitches.length === 0 ? (
                  <span className="text-stone-600 text-xs italic px-2">
                    No stitches recorded in this row yet...
                  </span>
                ) : (
                  <>
                    {currentStitches.map((stitch, idx) => {
                      const def = getStitchDefinition(stitch.stitchId);
                      const abbrev = preferences.terminology === 'US' ? def.abbrevUS : def.abbrevUK;
                      return (
                        <div
                          key={stitch.id}
                          className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 border border-stone-700 text-xs text-stone-200"
                        >
                          <span className="text-[10px] text-stone-400 font-mono tabular-nums">#{idx + 1}</span>
                          <span className="font-mono font-bold text-amber-300">{def.symbol}</span>
                          <span className="font-semibold">{abbrev}</span>
                          {stitch.modifier && (
                            <span className="text-[10px] text-amber-300 uppercase font-mono">
                              · {stitch.modifier}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    <div ref={tapeEndRef} />
                  </>
                )}
              </div>
            </div>

            {/* Desktop Row Actions */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={currentStitches.length === 0}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition"
                title="Undo last stitch (Backspace / Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={currentStitches.length === 0}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition ${
                  confirmClear
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                }`}
                title="Clear current row"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{confirmClear ? 'Confirm Clear' : 'Clear'}</span>
              </button>

              <button
                type="button"
                onClick={handleCommitRow}
                disabled={currentStitches.length === 0}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition shadow-md shadow-orange-600/30"
                title="Commit row & advance to next row (Enter)"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                <span>{editingRowIndex !== null ? 'Save Row' : 'Next Row'}</span>
              </button>
            </div>
          </div>

          {/* Desktop Pattern Row History List */}
          <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-stone-500" />
                <h3 className="font-bold text-xs text-stone-700 tabular-nums">
                  Recorded {pattern.isRoundMode ? 'Rounds' : 'Rows'} ({pattern.rows.length})
                </h3>
              </div>
              {pattern.rows.length > 0 && (
                <button
                  type="button"
                  onClick={onSwitchToPlayback}
                  className="text-xs text-orange-600 hover:text-orange-700 font-semibold flex items-center gap-1"
                >
                  <span>Playback</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {pattern.rows.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-stone-300 text-center text-xs text-stone-500">
                No rows recorded yet. Tap stitches and click <strong>Next Row</strong>.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {pattern.rows.map((row, idx) => (
                  <div
                    key={row.id || idx}
                    className="group p-2.5 rounded-xl bg-stone-50 hover:bg-stone-100/90 border border-stone-200 flex items-start justify-between gap-2 text-xs transition"
                  >
                    <div className="flex-1 font-mono">
                      <span className="font-bold text-stone-900 mr-2">
                        {pattern.isRoundMode ? `Rnd ${row.rowNumber}:` : `Row ${row.rowNumber}:`}
                      </span>
                      <span className="text-stone-700">
                        {row.steps.map(s => preferences.terminology === 'US' ? s.labelUS : s.labelUK).join(', ')}
                      </span>
                      {row.totalStitches > 0 && (
                        <span className="text-stone-400 ml-1.5 font-sans tabular-nums">
                          ({row.totalStitches} sts)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditRow(idx)}
                        className="px-2 py-1 rounded-md bg-white border border-stone-300 text-stone-700 hover:bg-stone-50 font-sans text-[11px]"
                        title="Edit this row"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(idx)}
                        className={`px-1.5 py-1 rounded-md text-[11px] font-sans transition ${
                          confirmDeleteIdx === idx
                            ? 'bg-red-600 text-white font-semibold'
                            : 'text-stone-400 hover:text-red-600 hover:bg-red-50'
                        }`}
                        title="Delete this row"
                      >
                        {confirmDeleteIdx === idx ? 'Delete?' : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet for Recorded Rows & Raw Tape */}
      {isMobileHistoryOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-end"
          onClick={() => setIsMobileHistoryOpen(false)}
        >
          <div
            className="bg-white w-full rounded-t-3xl max-h-[75dvh] flex flex-col shadow-2xl border-t border-stone-200 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mt-2.5 mb-1 shrink-0" />
            <div className="px-4 py-2.5 border-b border-stone-200 flex items-center justify-between">
              <div className="font-bold text-sm text-stone-900 tabular-nums">
                Recorded {pattern.isRoundMode ? 'Rounds' : 'Rows'} ({pattern.rows.length})
              </div>
              <button
                type="button"
                onClick={() => setIsMobileHistoryOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                aria-label="Close rows sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Current Row Raw Sequence */}
              {currentStitches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-stone-500">
                    Current {pattern.isRoundMode ? `Rnd ${currentRowNumber}` : `Row ${currentRowNumber}`} sequence ({currentStitches.length} taps)
                  </div>
                  <div className="bg-stone-900 text-stone-100 rounded-xl p-2.5 flex items-center gap-1.5 overflow-x-auto">
                    {currentStitches.map((stitch, idx) => {
                      const def = getStitchDefinition(stitch.stitchId);
                      const abbrev = preferences.terminology === 'US' ? def.abbrevUS : def.abbrevUK;
                      return (
                        <span
                          key={stitch.id}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-800 text-xs font-mono"
                        >
                          <span className="text-stone-400 text-[10px]">#{idx + 1}</span>
                          <span className="text-amber-300 font-bold">{def.symbol}</span>
                          <span>{abbrev}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Saved Rows */}
              {pattern.rows.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-stone-300 text-center text-xs text-stone-500">
                  No rows saved yet. Tap stitches and tap <strong>Next Row</strong>.
                </div>
              ) : (
                <div className="space-y-2">
                  {pattern.rows.map((row, idx) => (
                    <div
                      key={row.id || idx}
                      className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="flex-1 font-mono">
                        <span className="font-bold text-stone-900 mr-1.5">
                          {pattern.isRoundMode ? `Rnd ${row.rowNumber}:` : `Row ${row.rowNumber}:`}
                        </span>
                        <span className="text-stone-700">
                          {row.steps.map(s => preferences.terminology === 'US' ? s.labelUS : s.labelUK).join(', ')}
                        </span>
                        {row.totalStitches > 0 && (
                          <span className="text-stone-400 ml-1.5 font-sans tabular-nums">
                            ({row.totalStitches} sts)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditRow(idx)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-800 font-sans text-xs font-medium"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(idx)}
                          className={`px-2 py-1.5 rounded-lg text-xs font-sans transition ${
                            confirmDeleteIdx === idx
                              ? 'bg-red-600 text-white font-semibold'
                              : 'text-stone-500 bg-white border border-stone-200'
                          }`}
                        >
                          {confirmDeleteIdx === idx ? 'Sure?' : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
