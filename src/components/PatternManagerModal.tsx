/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  X, Plus, Trash2, Copy, Download, Upload, 
  Check, BookOpen, Clock, Layers
} from 'lucide-react';
import { Pattern } from '../types/crochet';
import { STARTER_PATTERNS } from '../data/starterPatterns';

interface PatternManagerModalProps {
  patterns: Pattern[];
  activePatternId: string;
  onSelectPattern: (id: string) => void;
  onCreatePattern: (newPattern: Pattern) => void;
  onDeletePattern: (id: string) => void;
  onDuplicatePattern: (pattern: Pattern) => void;
  onImportPatterns: (imported: Pattern[]) => void;
  onClose: () => void;
}

export const PatternManagerModal: React.FC<PatternManagerModalProps> = ({
  patterns,
  activePatternId,
  onSelectPattern,
  onCreatePattern,
  onDeletePattern,
  onDuplicatePattern,
  onImportPatterns,
  onClose
}) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newHook, setNewHook] = useState('4.0 mm (G-6)');
  const [newYarn, setNewYarn] = useState('Worsted / Medium #4');
  const [newIsRound, setNewIsRound] = useState(false);

  const [importJsonText, setImportJsonText] = useState('');
  const [showImportArea, setShowImportArea] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newPat: Pattern = {
      id: `pattern-${Date.now()}`,
      title: newTitle.trim(),
      hookSize: newHook.trim(),
      yarnWeight: newYarn.trim(),
      isRoundMode: newIsRound,
      terminology: 'US',
      notes: '',
      rows: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    onCreatePattern(newPat);
    setShowCreateForm(false);
    setNewTitle('');
  };

  const handleImport = () => {
    try {
      setImportError(null);
      const parsed = JSON.parse(importJsonText);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      if (items.length === 0 || !items[0].title) {
        throw new Error('Invalid pattern JSON structure');
      }
      onImportPatterns(items);
      setShowImportArea(false);
      setImportJsonText('');
    } catch (err: unknown) {
      setImportError((err as Error).message || 'Failed to parse JSON');
    }
  };

  const handleExportAll = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(patterns, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `stitchloop-patterns-backup-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        
        {/* Header */}
        <div className="p-5 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-stone-900">Pattern Library</h2>
              <p className="text-xs text-stone-500">Select, create, or import crochet projects</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-5 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowCreateForm(!showCreateForm);
                setShowImportArea(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Pattern</span>
            </button>
            <button
              onClick={() => {
                setShowImportArea(!showImportArea);
                setShowCreateForm(false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-medium transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
          </div>

          <button
            onClick={handleExportAll}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-stone-600 hover:text-stone-900 text-xs transition"
            title="Export all patterns as JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup All</span>
          </button>
        </div>

        {/* Modal Body / Scrollable */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          
          {/* Create Form */}
          {showCreateForm && (
            <form onSubmit={handleCreateSubmit} className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 animate-in fade-in">
              <h3 className="font-bold text-xs uppercase tracking-wider text-amber-900">
                New Project Setup
              </h3>
              <div className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Pattern Name (e.g. Daisy Coaster, Slouchy Beanie...)"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Hook Size"
                    value={newHook}
                    onChange={e => setNewHook(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-orange-500 outline-hidden bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Yarn Weight"
                    value={newYarn}
                    onChange={e => setNewYarn(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-orange-500 outline-hidden bg-white"
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <label className="flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="radio"
                      name="mode"
                      checked={!newIsRound}
                      onChange={() => setNewIsRound(false)}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <span>Flat Rows (scarves, blankets)</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="radio"
                      name="mode"
                      checked={newIsRound}
                      onChange={() => setNewIsRound(true)}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <span>Spiral / In the Round (amigurumi, hats)</span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-3 py-1.5 rounded-xl text-stone-600 hover:bg-amber-100 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-xs"
                >
                  Start Pattern
                </button>
              </div>
            </form>
          )}

          {/* Import JSON Box */}
          {showImportArea && (
            <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 space-y-2 animate-in fade-in">
              <h3 className="font-bold text-xs uppercase tracking-wider text-stone-700">
                Paste Pattern JSON
              </h3>
              <textarea
                rows={3}
                placeholder="Paste valid StitchLoop JSON export..."
                value={importJsonText}
                onChange={e => setImportJsonText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-stone-300 text-xs font-mono bg-white focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
              {importError && (
                <div className="text-xs text-red-600 font-semibold">{importError}</div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportArea(false)}
                  className="px-3 py-1.5 rounded-xl text-stone-600 hover:bg-stone-200 text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImport}
                  disabled={!importJsonText.trim()}
                  className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-bold text-xs disabled:opacity-50"
                >
                  Import
                </button>
              </div>
            </div>
          )}

          {/* Patterns List */}
          <div className="space-y-2.5">
            {patterns.map(pat => {
              const isActive = pat.id === activePatternId;
              const isStarter = STARTER_PATTERNS.some(s => s.id === pat.id);

              return (
                <div
                  key={pat.id}
                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-orange-50/70 border-orange-300 ring-2 ring-orange-400/50'
                      : 'bg-white hover:bg-stone-50 border-stone-200'
                  }`}
                >
                  <div 
                    onClick={() => onSelectPattern(pat.id)}
                    className="flex-1 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-stone-900">{pat.title}</h4>
                      {isActive && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-600 text-white font-bold uppercase tracking-wider">
                          Active
                        </span>
                      )}
                      {isStarter && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-medium">
                          Preset
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-500 mt-1">
                      <span>{pat.rows.length} {pat.isRoundMode ? 'rounds' : 'rows'}</span>
                      <span>•</span>
                      <span>Hook: {pat.hookSize || 'Standard'}</span>
                      <span>•</span>
                      <span>{pat.terminology} terms</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onDuplicatePattern(pat)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
                      title="Duplicate pattern"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    {!isStarter && (
                      <button
                        onClick={() => onDeletePattern(pat.id)}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete pattern"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </div>
  );
};
