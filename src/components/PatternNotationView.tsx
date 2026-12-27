/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Copy, Check, Download, FileText, Share2, Edit3, 
  BarChart3, Sparkles, Hash, Play, Info
} from 'lucide-react';
import { Pattern, Terminology } from '../types/crochet';
import { generatePatternExport } from '../utils/compiler';
import { getStitchDefinition } from '../utils/stitches';

interface PatternNotationViewProps {
  pattern: Pattern;
  onUpdatePattern: (updated: Pattern) => void;
  onSwitchToPlayback: () => void;
  terminology: Terminology;
}

export const PatternNotationView: React.FC<PatternNotationViewProps> = ({
  pattern,
  onUpdatePattern,
  onSwitchToPlayback,
  terminology
}) => {
  const [copiedFormat, setCopiedFormat] = useState<'md' | 'txt' | null>(null);
  const [isEditingMeta, setIsEditingMeta] = useState<boolean>(false);
  const [title, setTitle] = useState(pattern.title);
  const [hookSize, setHookSize] = useState(pattern.hookSize || '');
  const [yarnWeight, setYarnWeight] = useState(pattern.yarnWeight || '');
  const [notes, setNotes] = useState(pattern.notes || '');

  // Stitch usage tally across entire pattern
  const stitchTally = useMemo(() => {
    const counts: Record<string, number> = {};
    let totalAll = 0;

    for (const row of pattern.rows) {
      for (const st of row.rawStitches) {
        counts[st.stitchId] = (counts[st.stitchId] || 0) + 1;
        totalAll++;
      }
    }

    return { counts, totalAll };
  }, [pattern.rows]);

  const handleSaveMeta = () => {
    onUpdatePattern({
      ...pattern,
      title,
      hookSize,
      yarnWeight,
      notes,
      updatedAt: Date.now()
    });
    setIsEditingMeta(false);
  };

  const handleCopy = (format: 'md' | 'txt') => {
    const content = generatePatternExport(
      pattern.title,
      pattern.rows,
      terminology,
      pattern.hookSize,
      pattern.yarnWeight,
      pattern.notes
    );
    navigator.clipboard.writeText(content);
    setCopiedFormat(format);
    setTimeout(() => setCopiedFormat(null), 2000);
  };

  const handleDownload = () => {
    const content = generatePatternExport(
      pattern.title,
      pattern.rows,
      terminology,
      pattern.hookSize,
      pattern.yarnWeight,
      pattern.notes
    );
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pattern.title.toLowerCase().replace(/\s+/g, '-')}-pattern.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      
      {/* Pattern Header Card */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-stone-900">{pattern.title}</h1>
              <button
                onClick={() => setIsEditingMeta(!isEditingMeta)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
                title="Edit pattern details"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-500 font-mono mt-1">
              {pattern.rows.length} {pattern.isRoundMode ? 'Rounds' : 'Rows'} • {stitchTally.totalAll} Total Stitches • {terminology} Terms
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleCopy('md')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
            >
              {copiedFormat === 'md' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedFormat === 'md' ? 'Copied Markdown!' : 'Copy Markdown'}</span>
            </button>

            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition"
              title="Download pattern file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .md</span>
            </button>

            {pattern.rows.length > 0 && (
              <button
                onClick={onSwitchToPlayback}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Playback</span>
              </button>
            )}
          </div>
        </div>

        {/* Edit Metadata Form */}
        {isEditingMeta ? (
          <div className="pt-4 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in">
            <div>
              <label className="text-[11px] font-semibold text-stone-500 uppercase">Pattern Title</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-500 uppercase">Hook Size</label>
              <input
                type="text"
                placeholder="e.g. 4.0 mm (G-6)"
                value={hookSize}
                onChange={e => setHookSize(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-stone-500 uppercase">Yarn Weight</label>
              <input
                type="text"
                placeholder="e.g. Worsted / Medium #4"
                value={yarnWeight}
                onChange={e => setYarnWeight(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-[11px] font-semibold text-stone-500 uppercase">Pattern Notes</label>
              <textarea
                rows={2}
                placeholder="Any special notes, gauge, or construction instructions..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full mt-1 px-3 py-1.5 rounded-xl border border-stone-300 text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                onClick={() => setIsEditingMeta(false)}
                className="px-3 py-1.5 rounded-xl text-stone-600 hover:bg-stone-100 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMeta}
                className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-semibold text-xs"
              >
                Save Details
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-4 text-xs text-stone-600">
            {pattern.hookSize && (
              <div>
                <span className="font-semibold text-stone-700">Hook:</span> {pattern.hookSize}
              </div>
            )}
            {pattern.yarnWeight && (
              <div>
                <span className="font-semibold text-stone-700">Yarn:</span> {pattern.yarnWeight}
              </div>
            )}
            {pattern.notes && (
              <div className="w-full text-stone-500 italic">
                "{pattern.notes}"
              </div>
            )}
          </div>
        )}
      </div>

      {/* Stitch Analytics Tally */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-stone-500" />
          <h3 className="font-bold text-xs uppercase tracking-wider text-stone-700">
            Stitch Inventory & Yarn Usage Breakdown
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {Object.entries(stitchTally.counts).map(([stitchId, count]) => {
            const def = getStitchDefinition(stitchId);
            const abbrev = terminology === 'US' ? def.abbrevUS : def.abbrevUK;

            return (
              <div
                key={stitchId}
                className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-stone-700">{def.symbol}</span>
                  <span className="text-xs font-semibold text-stone-900">{abbrev}</span>
                </div>
                <span className="font-mono font-bold text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compiled Pattern Sheet (Standard Typography) */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="border-b border-stone-200 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-600" />
            <h2 className="font-bold text-sm uppercase tracking-wider text-stone-900">
              Standard Pattern Notation
            </h2>
          </div>
          <span className="text-xs text-stone-500 font-mono">
            {terminology} Terminology
          </span>
        </div>

        {pattern.rows.length === 0 ? (
          <div className="text-center py-12 text-stone-500 text-sm">
            This pattern is currently empty. Switch to Record Mode to compile stitches.
          </div>
        ) : (
          <div className="space-y-4">
            {pattern.rows.map((row) => {
              const text = terminology === 'US' ? row.textUS : row.textUK;
              const prefix = row.isRound ? `Rnd ${row.rowNumber}:` : `Row ${row.rowNumber}:`;
              const instructions = text.replace(/^(Row|Rnd) \d+:\s*/, '');

              return (
                <div
                  key={row.id}
                  className="p-3.5 rounded-2xl hover:bg-stone-50 transition border border-transparent hover:border-stone-200/80 flex items-start gap-4 font-mono text-sm"
                >
                  <span className="font-bold text-stone-900 shrink-0 w-20">
                    {prefix}
                  </span>
                  <span className="text-stone-800 flex-1 leading-relaxed">
                    {instructions}
                  </span>
                  {row.totalStitches > 0 && (
                    <span className="text-xs text-stone-400 font-sans shrink-0">
                      [{row.totalStitches} sts]
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
};
