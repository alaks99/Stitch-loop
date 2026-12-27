/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  CircleDot,
  Play,
  FileText,
  Keyboard,
  FolderOpen,
  Cloud,
  LogIn,
} from 'lucide-react';
import { Pattern } from '../types/crochet';
import { AppPreferences } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';
import { CloudUserInfo } from './FileManager';

export type AppTab = 'files' | 'record' | 'playback' | 'notation' | 'hardware';

interface HeaderProps {
  pattern: Pattern;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  preferences: AppPreferences;
  onUpdatePreferences: (prefs: Partial<AppPreferences>) => void;
  user: CloudUserInfo | null;
  authReady: boolean;
  onSignIn: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  pattern,
  activeTab,
  setActiveTab,
  preferences,
  onUpdatePreferences,
  user,
  authReady,
  onSignIn,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-amber-50/95 backdrop-blur-md border-b border-amber-200/80 px-3 py-1.5 md:px-6 md:py-2.5">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 md:gap-4">
        {/* Top Row on Mobile: Compact Brand/Pattern + Quick Audio/Terms/Account Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <div className="w-7 h-7 md:w-9 md:h-9 rounded-lg md:rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-xs shrink-0">
              <span className="font-mono text-sm md:text-lg font-black">➰</span>
            </div>
            <div className="min-w-0">
              <div className="hidden md:flex items-center gap-2">
                <span className="font-bold text-stone-900 text-base tracking-tight whitespace-nowrap">
                  StitchLoop
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-stone-600 min-w-0">
                <button
                  onClick={() => setActiveTab('files')}
                  className="font-semibold md:font-medium text-stone-900 hover:text-amber-800 flex items-center gap-1 group min-w-0"
                  title="Open Cloud File Manager"
                >
                  <span className="truncate max-w-[120px] sm:max-w-[200px]">{pattern.title}</span>
                  <FolderOpen className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-700 shrink-0" />
                </button>
                <span className="hidden sm:inline text-stone-300" aria-hidden="true">·</span>
                <span className="hidden sm:inline whitespace-nowrap tabular-nums">
                  {pattern.rows.length} {pattern.isRoundMode ? 'rnds' : 'rows'}
                </span>
              </div>
            </div>
          </div>

          {/* Mobile Inline Controls (US/UK, Sound, Voice, Account) */}
          <div className="flex md:hidden items-center gap-1 shrink-0">
            <div className="flex items-center bg-stone-200/70 p-0.5 rounded-lg border border-stone-300/80 font-mono font-medium text-[11px]">
              <button
                onClick={() => onUpdatePreferences({ terminology: 'US' })}
                className={`px-1.5 py-0.5 rounded-md transition whitespace-nowrap ${
                  preferences.terminology === 'US'
                    ? 'bg-white text-stone-900 font-bold shadow-xs'
                    : 'text-stone-600'
                }`}
                aria-label="US Crochet Terms"
              >
                US
              </button>
              <button
                onClick={() => onUpdatePreferences({ terminology: 'UK' })}
                className={`px-1.5 py-0.5 rounded-md transition whitespace-nowrap ${
                  preferences.terminology === 'UK'
                    ? 'bg-white text-stone-900 font-bold shadow-xs'
                    : 'text-stone-600'
                }`}
                aria-label="UK Crochet Terms"
              >
                UK
              </button>
            </div>

            <button
              onClick={() => onUpdatePreferences({ soundEnabled: !preferences.soundEnabled })}
              className={`p-1.5 rounded-lg border transition ${
                preferences.soundEnabled
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-stone-100 text-stone-400 border-stone-200'
              }`}
              aria-label={preferences.soundEnabled ? 'Mute stitch sound' : 'Enable stitch sound'}
            >
              {preferences.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              onClick={() => onUpdatePreferences({ voiceEnabled: !preferences.voiceEnabled })}
              className={`p-1.5 rounded-lg border transition ${
                preferences.voiceEnabled
                  ? 'bg-orange-100 text-orange-900 border-orange-300'
                  : 'bg-stone-100 text-stone-400 border-stone-200'
              }`}
              aria-label={preferences.voiceEnabled ? 'Mute voice guidance' : 'Enable voice guidance'}
            >
              {preferences.voiceEnabled ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
            </button>

            <PWAInstallButton compact />

            {user ? (
              <button
                onClick={() => setActiveTab('files')}
                className="flex items-center justify-center w-7 h-7 rounded-lg border border-emerald-300 bg-emerald-50 overflow-hidden shrink-0"
                aria-label="Cloud Account & Files"
                title={user.email || 'Signed in'}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-emerald-700" />
                )}
              </button>
            ) : (
              <button
                onClick={onSignIn}
                disabled={!authReady}
                className="px-2 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-bold hover:bg-stone-800 transition disabled:opacity-50 whitespace-nowrap"
                aria-label="Sign in with Google"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        {/* Mode Navigation (5 tabs: Files, Record, Play, Notes, Pad) */}
        <div className="flex items-center justify-center w-full md:w-auto">
          <nav className="grid grid-cols-5 md:inline-flex w-full md:w-auto p-0.5 md:p-1 rounded-xl md:rounded-2xl bg-amber-100/80 border border-amber-200/90">
            <button
              onClick={() => setActiveTab('files')}
              className={`flex items-center justify-center gap-1 px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'files'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/40'
              }`}
            >
              <FolderOpen className={`w-3.5 h-3.5 ${activeTab === 'files' ? 'text-amber-600' : ''}`} />
              <span>Files</span>
            </button>

            <button
              onClick={() => setActiveTab('record')}
              className={`flex items-center justify-center gap-1 px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'record'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/40'
              }`}
            >
              <CircleDot className={`w-3.5 h-3.5 ${activeTab === 'record' ? 'text-orange-600' : ''}`} />
              <span>Record</span>
            </button>

            <button
              onClick={() => setActiveTab('playback')}
              className={`flex items-center justify-center gap-1 px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'playback'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/40'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>

            <button
              onClick={() => setActiveTab('notation')}
              className={`flex items-center justify-center gap-1 px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'notation'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/40'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Notes</span>
            </button>

            <button
              onClick={() => setActiveTab('hardware')}
              className={`flex items-center justify-center gap-1 px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'hardware'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/40'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Pad</span>
            </button>
          </nav>
        </div>

        {/* Desktop Global Controls & Cloud Account */}
        <div className="hidden md:flex items-center justify-end gap-2 text-xs shrink-0">
          <div className="flex items-center bg-stone-200/70 p-0.5 rounded-lg border border-stone-300/80 font-mono font-medium text-[11px]">
            <button
              onClick={() => onUpdatePreferences({ terminology: 'US' })}
              className={`px-2 py-1 rounded-md transition whitespace-nowrap ${
                preferences.terminology === 'US'
                  ? 'bg-white text-stone-900 font-bold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="US Crochet Terms (sc, hdc, dc, tr)"
            >
              US
            </button>
            <button
              onClick={() => onUpdatePreferences({ terminology: 'UK' })}
              className={`px-2 py-1 rounded-md transition whitespace-nowrap ${
                preferences.terminology === 'UK'
                  ? 'bg-white text-stone-900 font-bold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="UK Crochet Terms (dc, htr, tr, dtr)"
            >
              UK
            </button>
          </div>

          <button
            onClick={() => onUpdatePreferences({ soundEnabled: !preferences.soundEnabled })}
            className={`p-2 rounded-xl border transition ${
              preferences.soundEnabled
                ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                : 'bg-stone-100 text-stone-400 border-stone-200 hover:bg-stone-200'
            }`}
            title={preferences.soundEnabled ? 'Stitch sound feedback on' : 'Stitch sound muted'}
          >
            {preferences.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            onClick={() => onUpdatePreferences({ voiceEnabled: !preferences.voiceEnabled })}
            className={`p-2 rounded-xl border transition ${
              preferences.voiceEnabled
                ? 'bg-orange-100 text-orange-900 border-orange-300 hover:bg-orange-200'
                : 'bg-stone-100 text-stone-400 border-stone-200 hover:bg-stone-200'
            }`}
            title={preferences.voiceEnabled ? 'Text-to-speech audio on' : 'Voice synthesis muted'}
          >
            {preferences.voiceEnabled ? (
              <Mic className="w-4 h-4" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
          </button>

          <PWAInstallButton />

          {user ? (
            <button
              onClick={() => setActiveTab('files')}
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl bg-white border border-emerald-300 text-stone-800 font-semibold hover:bg-emerald-50 transition shadow-2xs whitespace-nowrap"
              title={`Signed in as ${user.email || user.displayName}`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full border border-stone-200"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[11px]">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </span>
              )}
              <Cloud className="w-3.5 h-3.5 text-emerald-600" />
              <span className="max-w-[96px] truncate">
                {user.displayName?.split(' ')[0] || 'Cloud'}
              </span>
            </button>
          ) : (
            <button
              onClick={onSignIn}
              disabled={!authReady}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 text-white font-semibold hover:bg-stone-800 transition shadow-xs disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
