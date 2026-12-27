/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Folder as FolderIcon,
  FolderPlus,
  FilePlus,
  FileText,
  ChevronRight,
  Home,
  Search,
  Scissors,
  Copy,
  ClipboardPaste,
  FolderInput,
  Pencil,
  Trash2,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Upload,
  Download,
  Sparkles,
  Check,
  X,
  ArrowUp,
} from 'lucide-react';
import { Folder, FolderColor, Pattern, Terminology } from '../types/crochet';
import {
  canMoveFolder,
  getDescendantFolderIds,
  getFolderAncestors,
  getFolderItemCounts,
  VALID_FOLDER_COLORS,
} from '../utils/fileTree';

export interface CloudUserInfo {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface ClipboardItem {
  mode: 'cut' | 'copy';
  itemType: 'folder' | 'pattern';
  id: string;
  label: string;
}

interface FileManagerProps {
  user: CloudUserInfo | null;
  authReady: boolean;
  cloudLoading: boolean;
  folders: Folder[];
  patterns: Pattern[];
  activePatternId: string;
  localPatternCount: number;
  terminology: Terminology;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPattern: (patternId: string) => void;
  onCreateFolder: (name: string, parentId: string | null, color: FolderColor) => Promise<void>;
  onRenameFolder: (folderId: string, name: string, color: FolderColor) => Promise<void>;
  onMoveFolder: (folderId: string, targetParentId: string | null) => Promise<void>;
  onCopyFolder: (folderId: string, targetParentId: string | null) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onCreatePattern: (input: {
    title: string;
    hookSize: string;
    yarnWeight: string;
    isRoundMode: boolean;
    folderId: string | null;
  }) => Promise<void>;
  onRenamePattern: (patternId: string, title: string) => Promise<void>;
  onMovePattern: (patternId: string, targetFolderId: string | null) => Promise<void>;
  onCopyPattern: (patternId: string, targetFolderId: string | null) => Promise<void>;
  onDeletePattern: (patternId: string) => Promise<void>;
  onUploadLocalPatterns?: (targetFolderId: string | null) => Promise<void>;
  onLoadStarterTemplates?: (targetFolderId: string | null) => Promise<void>;
  onImportPatternsJson?: (patterns: Pattern[], targetFolderId: string | null) => Promise<void>;
}

const FOLDER_COLOR_STYLES: Record<FolderColor, { bg: string; text: string; border: string; swatch: string }> = {
  amber: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', swatch: 'bg-amber-500' },
  orange: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300', swatch: 'bg-orange-500' },
  emerald: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', swatch: 'bg-emerald-500' },
  sky: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300', swatch: 'bg-sky-500' },
  rose: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-300', swatch: 'bg-rose-500' },
  stone: { bg: 'bg-stone-200', text: 'text-stone-700', border: 'border-stone-300', swatch: 'bg-stone-600' },
};

const DEPTH_PADDING_CLASSES = ['pl-3', 'pl-6', 'pl-9', 'pl-12', 'pl-14', 'pl-16'] as const;

function getDepthPaddingClass(depth: number): string {
  return DEPTH_PADDING_CLASSES[Math.min(Math.max(0, depth), DEPTH_PADDING_CLASSES.length - 1)];
}

export const FileManager: React.FC<FileManagerProps> = ({
  user,
  authReady,
  cloudLoading,
  folders,
  patterns,
  activePatternId,
  localPatternCount,
  onSignIn,
  onSignOut,
  onOpenPattern,
  onCreateFolder,
  onRenameFolder,
  onMoveFolder,
  onCopyFolder,
  onDeleteFolder,
  onCreatePattern,
  onRenamePattern,
  onMovePattern,
  onCopyPattern,
  onDeletePattern,
  onUploadLocalPatterns,
  onLoadStarterTemplates,
  onImportPatternsJson,
}) => {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Clipboard (Cut / Copy -> Paste here)
  const [clipboard, setClipboard] = useState<ClipboardItem | null>(null);

  // Drag and drop state (desktop)
  const [dragItem, setDragItem] = useState<{ itemType: 'folder' | 'pattern'; id: string } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null); // folderId or '__ROOT__'

  // Inline creation modals/forms
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<FolderColor>('amber');

  const [showNewPatternForm, setShowNewPatternForm] = useState(false);
  const [newPatTitle, setNewPatTitle] = useState('');
  const [newPatHook, setNewPatHook] = useState('4.0 mm (G-6)');
  const [newPatYarn, setNewPatYarn] = useState('Worsted (#4)');
  const [newPatRound, setNewPatRound] = useState(false);

  // Rename state
  const [renamingFolder, setRenamingFolder] = useState<Folder | null>(null);
  const [renameFolderName, setRenameFolderName] = useState('');
  const [renameFolderColor, setRenameFolderColor] = useState<FolderColor>('amber');

  const [renamingPattern, setRenamingPattern] = useState<Pattern | null>(null);
  const [renamePatternTitle, setRenamePatternTitle] = useState('');

  // Destination picker modal (Move or Copy any file or folder)
  const [transferModal, setTransferModal] = useState<{
    mode: 'move' | 'copy';
    itemType: 'folder' | 'pattern';
    id: string;
    label: string;
  } | null>(null);

  // Two-tap delete confirmation
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Import JSON drawer
  const [showImportJson, setShowImportJson] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  // Ensure currentFolderId remains valid if folder was deleted
  const effectiveFolderId = useMemo(() => {
    if (!currentFolderId) return null;
    return folders.some((f) => f.id === currentFolderId) ? currentFolderId : null;
  }, [currentFolderId, folders]);

  const breadcrumbs = useMemo(
    () => getFolderAncestors(effectiveFolderId, folders),
    [effectiveFolderId, folders]
  );

  // Visible items in current directory (or search results across all folders)
  const trimmedSearch = searchQuery.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    if (trimmedSearch) {
      return folders.filter((f) => f.name.toLowerCase().includes(trimmedSearch));
    }
    return folders.filter((f) => (f.parentId ?? null) === effectiveFolderId);
  }, [folders, effectiveFolderId, trimmedSearch]);

  const visiblePatterns = useMemo(() => {
    if (trimmedSearch) {
      return patterns.filter(
        (p) =>
          p.title.toLowerCase().includes(trimmedSearch) ||
          (p.notes || '').toLowerCase().includes(trimmedSearch)
      );
    }
    return patterns.filter((p) => (p.folderId ?? null) === effectiveFolderId);
  }, [patterns, effectiveFolderId, trimmedSearch]);

  // Flattened folder tree for sidebar and Move/Copy modal picker
  const flatFolderTree = useMemo(() => {
    const result: Array<{ folder: Folder; depth: number }> = [];
    const visited = new Set<string>();

    const walk = (parentId: string | null, depth: number) => {
      const children = folders
        .filter((f) => (f.parentId ?? null) === parentId)
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        result.push({ folder: child, depth });
        walk(child.id, depth + 1);
      }
    };

    walk(null, 0);
    return result;
  }, [folders]);

  const notify = (text: string, type: 'info' | 'error' = 'info') => {
    setStatusMessage({ type, text });
    if (type === 'info') {
      setTimeout(() => {
        setStatusMessage((prev) => (prev?.text === text ? null : prev));
      }, 3500);
    }
  };

  const runAction = async (fn: () => Promise<void>, successMsg?: string) => {
    setBusy(true);
    setStatusMessage(null);
    try {
      await fn();
      if (successMsg) notify(successMsg, 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Operation failed.';
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await runAction(async () => {
      await onCreateFolder(newFolderName.trim(), effectiveFolderId, newFolderColor);
      setNewFolderName('');
      setShowNewFolderForm(false);
    }, 'Folder created.');
  };

  const handleCreatePatternSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatTitle.trim()) return;
    await runAction(async () => {
      await onCreatePattern({
        title: newPatTitle.trim(),
        hookSize: newPatHook.trim(),
        yarnWeight: newPatYarn.trim(),
        isRoundMode: newPatRound,
        folderId: effectiveFolderId,
      });
      setNewPatTitle('');
      setShowNewPatternForm(false);
    }, 'Pattern created.');
  };

  const handleRenameFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFolder || !renameFolderName.trim()) return;
    await runAction(async () => {
      await onRenameFolder(renamingFolder.id, renameFolderName.trim(), renameFolderColor);
      setRenamingFolder(null);
    }, 'Folder updated.');
  };

  const handleRenamePatternSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingPattern || !renamePatternTitle.trim()) return;
    await runAction(async () => {
      await onRenamePattern(renamingPattern.id, renamePatternTitle.trim());
      setRenamingPattern(null);
    }, 'Pattern renamed.');
  };

  const executeTransfer = async (
    mode: 'move' | 'copy',
    itemType: 'folder' | 'pattern',
    id: string,
    targetFolderId: string | null
  ) => {
    await runAction(async () => {
      if (itemType === 'folder') {
        if (mode === 'move') {
          await onMoveFolder(id, targetFolderId);
        } else {
          await onCopyFolder(id, targetFolderId);
        }
      } else {
        if (mode === 'move') {
          await onMovePattern(id, targetFolderId);
        } else {
          await onCopyPattern(id, targetFolderId);
        }
      }
      setTransferModal(null);
    }, `${mode === 'move' ? 'Moved' : 'Copied'} successfully.`);
  };

  const handlePasteHere = async () => {
    if (!clipboard) return;
    const { mode, itemType, id } = clipboard;
    await executeTransfer(mode === 'cut' ? 'move' : 'copy', itemType, id, effectiveFolderId);
    if (mode === 'cut') {
      setClipboard(null);
    }
  };

  const handleDropOnTarget = async (targetFolderId: string | null, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverTarget(null);
    if (!dragItem) return;
    const { itemType, id } = dragItem;
    setDragItem(null);

    const mode: 'move' | 'copy' = e.altKey ? 'copy' : 'move';
    if (itemType === 'folder' && mode === 'move' && !canMoveFolder(id, targetFolderId, folders)) {
      return;
    }
    if (itemType === 'pattern' && mode === 'move') {
      const pat = patterns.find((p) => p.id === id);
      if (pat && (pat.folderId ?? null) === targetFolderId) return;
    }

    await executeTransfer(mode, itemType, id, targetFolderId);
  };

  const handleDeleteFolderClick = async (folderId: string) => {
    const key = `folder:${folderId}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    setConfirmDeleteKey(null);
    await runAction(async () => {
      if (effectiveFolderId === folderId) {
        const parent = folders.find((f) => f.id === folderId)?.parentId ?? null;
        setCurrentFolderId(parent);
      }
      await onDeleteFolder(folderId);
    }, 'Folder deleted.');
  };

  const handleDeletePatternClick = async (patternId: string) => {
    const key = `pattern:${patternId}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      return;
    }
    setConfirmDeleteKey(null);
    await runAction(async () => {
      await onDeletePattern(patternId);
    }, 'Pattern deleted.');
  };

  const handleExportBackup = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(patterns, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `stitchloop-patterns-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleImportJsonSubmit = async () => {
    if (!onImportPatternsJson || !importJsonText.trim()) return;
    await runAction(async () => {
      const parsed = JSON.parse(importJsonText);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const valid = list.filter((item) => item && typeof item.title === 'string');
      if (valid.length === 0) {
        throw new Error('No valid pattern entries found in JSON.');
      }
      await onImportPatternsJson(valid, effectiveFolderId);
      setImportJsonText('');
      setShowImportJson(false);
    }, 'Patterns imported.');
  };

  // Compute disabled destinations for Move/Copy modal
  const invalidTransferDestinations = useMemo(() => {
    const invalid = new Set<string>();
    if (!transferModal) return invalid;

    if (transferModal.itemType === 'folder') {
      invalid.add(transferModal.id);
      const descendants = getDescendantFolderIds(transferModal.id, folders);
      for (const d of descendants) invalid.add(d);
      if (transferModal.mode === 'move') {
        const src = folders.find((f) => f.id === transferModal.id);
        if (src) {
          invalid.add(src.parentId === null ? '__ROOT__' : src.parentId);
        }
      }
    } else if (transferModal.mode === 'move') {
      const pat = patterns.find((p) => p.id === transferModal.id);
      if (pat) {
        invalid.add((pat.folderId ?? null) === null ? '__ROOT__' : pat.folderId!);
      }
    }

    return invalid;
  }, [transferModal, folders, patterns]);

  const currentFolderName =
    breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].name : 'All Files';

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-4">
      {/* Cloud Account Banner */}
      <div className="bg-white rounded-2xl border border-stone-200/90 p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {user ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-800 flex items-center justify-center font-bold shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
                  <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{user.displayName || 'Google Account'}</span>
                </div>
                <div className="text-xs text-stone-500 truncate">
                  {user.email} · Private cloud ({folders.length} folders · {patterns.length} files)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {localPatternCount > 0 && onUploadLocalPatterns && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => onUploadLocalPatterns(effectiveFolderId),
                      `Uploaded ${localPatternCount} local pattern(s) to your cloud.`
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold transition whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import {localPatternCount} Local</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(onSignOut, 'Signed out.')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <CloudOff className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-stone-900">
                  Sign in with Google for Private Cloud Storage
                </div>
                <p className="text-xs text-stone-600">
                  Store all patterns and folders privately under your Google account and sync across devices.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!authReady || busy}
              onClick={() => runAction(onSignIn)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-xs disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with Google</span>
            </button>
          </>
        )}
      </div>

      {/* Inline Status / Error Feedback */}
      {statusMessage && (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
            statusMessage.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-0.5 rounded hover:bg-black/5"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Clipboard Bar (Cut / Copy -> Paste Here) */}
      {clipboard && (
        <div className="bg-orange-50 border border-orange-300 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {clipboard.mode === 'cut' ? (
              <Scissors className="w-4 h-4 text-orange-700 shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-orange-700 shrink-0" />
            )}
            <span className="text-stone-800 truncate">
              Ready to {clipboard.mode === 'cut' ? 'move' : 'copy'}{' '}
              <strong>{clipboard.label}</strong> into <strong>{currentFolderName}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handlePasteHere}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold transition whitespace-nowrap"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste Here</span>
            </button>
            <button
              type="button"
              onClick={() => setClipboard(null)}
              className="px-2 py-1.5 rounded-lg text-stone-600 hover:bg-orange-100"
              aria-label="Cancel clipboard"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Two-Pane File Manager Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left Sidebar: Folder Tree (Desktop md:) */}
        <aside className="hidden md:flex md:col-span-4 lg:col-span-3 flex-col bg-white rounded-2xl border border-stone-200/90 p-3 shadow-2xs space-y-2 self-start">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-xs font-bold text-stone-500">Folders</span>
            <button
              type="button"
              onClick={() => {
                setShowNewFolderForm(true);
                setShowNewPatternForm(false);
              }}
              className="p-1 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
              title="New Folder"
              aria-label="New Folder"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-0.5 max-h-[60vh] overflow-y-auto">
            {/* Root folder tree item */}
            <button
              type="button"
              onClick={() => {
                setCurrentFolderId(null);
                setSearchQuery('');
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTarget('__ROOT__');
              }}
              onDragLeave={() => setDragOverTarget(null)}
              onDrop={(e) => handleDropOnTarget(null, e)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition ${
                effectiveFolderId === null && !trimmedSearch
                  ? 'bg-orange-50 text-orange-800 border border-orange-200'
                  : dragOverTarget === '__ROOT__'
                  ? 'bg-amber-100 text-amber-950 ring-2 ring-amber-400'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Home className="w-4 h-4 shrink-0" />
                <span>All Files</span>
              </span>
              <span className="text-[11px] text-stone-400 font-mono tabular-nums">
                {patterns.length}
              </span>
            </button>

            {flatFolderTree.map(({ folder, depth }) => {
              const style = FOLDER_COLOR_STYLES[folder.color] || FOLDER_COLOR_STYLES.amber;
              const counts = getFolderItemCounts(folder.id, folders, patterns);
              const isSelected = effectiveFolderId === folder.id && !trimmedSearch;
              const isDropHover = dragOverTarget === folder.id;

              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setCurrentFolderId(folder.id);
                    setSearchQuery('');
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverTarget(folder.id);
                  }}
                  onDragLeave={() => setDragOverTarget(null)}
                  onDrop={(e) => handleDropOnTarget(folder.id, e)}
                  className={`w-full flex items-center justify-between ${getDepthPaddingClass(depth)} pr-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                    isSelected
                      ? 'bg-orange-50 text-orange-900 font-bold border border-orange-200'
                      : isDropHover
                      ? 'bg-amber-100 text-amber-950 ring-2 ring-amber-400'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <FolderIcon className={`w-3.5 h-3.5 shrink-0 ${style.text}`} />
                    <span className="truncate">{folder.name}</span>
                  </span>
                  <span className="text-[11px] text-stone-400 font-mono tabular-nums shrink-0 ml-1">
                    {counts.totalPatterns}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-stone-100 text-[11px] text-stone-400 px-2">
            Tip: Drag files or folders onto any folder to move (hold Alt to copy).
          </div>
        </aside>

        {/* Right / Main Pane: Toolbar, Breadcrumbs, Folders & Files */}
        <section className="md:col-span-8 lg:col-span-9 bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-3.5 sm:p-4 space-y-4">
          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowNewPatternForm(!showNewPatternForm);
                  setShowNewFolderForm(false);
                  setShowImportJson(false);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition shadow-xs whitespace-nowrap"
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>New File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowNewFolderForm(!showNewFolderForm);
                  setShowNewPatternForm(false);
                  setShowImportJson(false);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold transition whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>New Folder</span>
              </button>

              {onImportPatternsJson && (
                <button
                  type="button"
                  onClick={() => {
                    setShowImportJson(!showImportJson);
                    setShowNewFolderForm(false);
                    setShowNewPatternForm(false);
                  }}
                  className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Import</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportBackup}
                disabled={patterns.length === 0}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition disabled:opacity-40 whitespace-nowrap"
                title="Download JSON backup of all patterns"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Backup</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search files & folders..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs text-stone-800 focus:bg-white focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
            </div>
          </div>

          {/* Breadcrumb Bar */}
          <div className="flex items-center gap-1 overflow-x-auto py-1 text-xs border-y border-stone-100">
            <button
              type="button"
              onClick={() => {
                setCurrentFolderId(null);
                setSearchQuery('');
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTarget('__ROOT__');
              }}
              onDragLeave={() => setDragOverTarget(null)}
              onDrop={(e) => handleDropOnTarget(null, e)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                effectiveFolderId === null
                  ? 'text-stone-900 bg-stone-100'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>All Files</span>
            </button>

            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.id}>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFolderId(crumb.id);
                      setSearchQuery('');
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverTarget(crumb.id);
                    }}
                    onDragLeave={() => setDragOverTarget(null)}
                    onDrop={(e) => handleDropOnTarget(crumb.id, e)}
                    className={`px-2 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                      isLast
                        ? 'text-orange-700 bg-orange-50'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              );
            })}

            {effectiveFolderId !== null && (
              <button
                type="button"
                onClick={() => {
                  const parentId =
                    breadcrumbs.length >= 2 ? breadcrumbs[breadcrumbs.length - 2].id : null;
                  setCurrentFolderId(parentId);
                }}
                className="ml-auto flex items-center gap-1 px-2 py-1 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 shrink-0"
                title="Up one folder"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Up</span>
              </button>
            )}
          </div>

          {/* Inline Create Folder Form */}
          {showNewFolderForm && (
            <form
              onSubmit={handleCreateFolderSubmit}
              className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-950">
                  New Folder in {currentFolderName}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewFolderForm(false)}
                  className="text-stone-500 hover:text-stone-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Folder name (e.g. Amigurumi, Sweaters, Gifts...)"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
                />
                <div className="flex items-center gap-1.5">
                  {VALID_FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewFolderColor(c)}
                      className={`w-6 h-6 rounded-full ${FOLDER_COLOR_STYLES[c].swatch} transition ${
                        newFolderColor === c ? 'ring-2 ring-offset-2 ring-stone-900 scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                      aria-label={`Folder color ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={busy || !newFolderName.trim()}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold disabled:opacity-40 whitespace-nowrap"
                >
                  Create Folder
                </button>
              </div>
            </form>
          )}

          {/* Inline Create Pattern File Form */}
          {showNewPatternForm && (
            <form
              onSubmit={handleCreatePatternSubmit}
              className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-orange-950">
                  New Pattern File in {currentFolderName}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewPatternForm(false)}
                  className="text-stone-500 hover:text-stone-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Pattern name (e.g. Daisy Coaster, Ribbed Beanie...)"
                value={newPatTitle}
                onChange={(e) => setNewPatTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-medium focus:ring-2 focus:ring-orange-500 outline-hidden"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Hook size"
                  value={newPatHook}
                  onChange={(e) => setNewPatHook(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs focus:ring-2 focus:ring-orange-500 outline-hidden"
                />
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Yarn weight"
                  value={newPatYarn}
                  onChange={(e) => setNewPatYarn(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs focus:ring-2 focus:ring-orange-500 outline-hidden"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-3 text-xs text-stone-700">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="newPatMode"
                      checked={!newPatRound}
                      onChange={() => setNewPatRound(false)}
                    />
                    <span>Flat Rows</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="newPatMode"
                      checked={newPatRound}
                      onChange={() => setNewPatRound(true)}
                    />
                    <span>In the Round</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy || !newPatTitle.trim()}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-40"
                >
                  Create & Open
                </button>
              </div>
            </form>
          )}

          {/* Inline JSON Import */}
          {showImportJson && (
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-800">
                  Import JSON into {currentFolderName}
                </span>
                <button
                  type="button"
                  onClick={() => setShowImportJson(false)}
                  className="text-stone-500 hover:text-stone-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={3}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder="Paste StitchLoop pattern JSON..."
                className="w-full p-2.5 rounded-xl border border-stone-300 bg-white text-xs font-mono outline-hidden focus:ring-2 focus:ring-orange-500"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy || !importJsonText.trim()}
                  onClick={handleImportJsonSubmit}
                  className="px-4 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold disabled:opacity-40"
                >
                  Import Patterns
                </button>
              </div>
            </div>
          )}

          {/* Loading State */}
          {cloudLoading ? (
            <div className="py-12 text-center text-xs text-stone-500">
              Syncing your cloud files...
            </div>
          ) : (
            <div className="space-y-4">
              {/* Folders List */}
              {visibleFolders.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-500">
                    Folders ({visibleFolders.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleFolders.map((folder) => {
                      const style = FOLDER_COLOR_STYLES[folder.color] || FOLDER_COLOR_STYLES.amber;
                      const counts = getFolderItemCounts(folder.id, folders, patterns);
                      const deleteKey = `folder:${folder.id}`;
                      const isDropHover = dragOverTarget === folder.id;

                      return (
                        <div
                          key={folder.id}
                          draggable
                          onDragStart={() => setDragItem({ itemType: 'folder', id: folder.id })}
                          onDragEnd={() => {
                            setDragItem(null);
                            setDragOverTarget(null);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverTarget(folder.id);
                          }}
                          onDragLeave={() => setDragOverTarget(null)}
                          onDrop={(e) => handleDropOnTarget(folder.id, e)}
                          className={`p-3 rounded-2xl border transition flex items-center justify-between gap-2 ${
                            isDropHover
                              ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300'
                              : 'bg-stone-50/70 hover:bg-stone-100/80 border-stone-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentFolderId(folder.id);
                              setSearchQuery('');
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <div
                              className={`w-9 h-9 rounded-xl ${style.bg} ${style.text} border ${style.border} flex items-center justify-center shrink-0`}
                            >
                              <FolderIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-stone-900 truncate">
                                {folder.name}
                              </div>
                              <div className="text-[11px] text-stone-500 tabular-nums">
                                {counts.directSubfolders > 0
                                  ? `${counts.directSubfolders} subfolder${counts.directSubfolders === 1 ? '' : 's'} · `
                                  : ''}
                                {counts.totalPatterns} file{counts.totalPatterns === 1 ? '' : 's'}
                              </div>
                            </div>
                          </button>

                          {/* Folder actions: Move, Copy, Cut, Rename, Delete */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTransferModal({
                                  mode: 'move',
                                  itemType: 'folder',
                                  id: folder.id,
                                  label: folder.name,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-white"
                              title="Move folder"
                              aria-label={`Move folder ${folder.name}`}
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTransferModal({
                                  mode: 'copy',
                                  itemType: 'folder',
                                  id: folder.id,
                                  label: folder.name,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-white"
                              title="Copy folder"
                              aria-label={`Copy folder ${folder.name}`}
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setClipboard({
                                  mode: 'cut',
                                  itemType: 'folder',
                                  id: folder.id,
                                  label: folder.name,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-white"
                              title="Cut folder to move via paste"
                              aria-label={`Cut folder ${folder.name}`}
                            >
                              <Scissors className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingFolder(folder);
                                setRenameFolderName(folder.name);
                                setRenameFolderColor(folder.color);
                              }}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-white"
                              title="Rename folder"
                              aria-label={`Rename folder ${folder.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFolderClick(folder.id)}
                              className={`p-1.5 rounded-lg text-xs font-semibold transition ${
                                confirmDeleteKey === deleteKey
                                  ? 'bg-red-600 text-white px-2'
                                  : 'text-stone-400 hover:text-red-600 hover:bg-red-50'
                              }`}
                              title="Delete folder and its contents"
                              aria-label={`Delete folder ${folder.name}`}
                            >
                              {confirmDeleteKey === deleteKey ? 'Delete?' : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pattern Files List */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-500">
                  Pattern Files ({visiblePatterns.length})
                </div>

                {visiblePatterns.length === 0 && visibleFolders.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-stone-300 text-center space-y-3">
                    <div className="text-sm font-semibold text-stone-800">
                      {trimmedSearch
                        ? `No matches for "${searchQuery}"`
                        : effectiveFolderId
                        ? 'This folder is empty'
                        : 'No cloud pattern files yet'}
                    </div>
                    <p className="text-xs text-stone-500 max-w-md mx-auto">
                      Create a new pattern file or folder above, paste items from your clipboard, or load starter crochet templates.
                    </p>
                    {!trimmedSearch && onLoadStarterTemplates && patterns.length === 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () => onLoadStarterTemplates(effectiveFolderId),
                            'Starter templates added to your cloud.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Add Starter Templates</span>
                      </button>
                    )}
                  </div>
                ) : visiblePatterns.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-stone-200 text-center text-xs text-stone-500">
                    No files directly in this folder. Open a subfolder above or click <strong>New File</strong>.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {visiblePatterns.map((pat) => {
                      const isActive = pat.id === activePatternId;
                      const deleteKey = `pattern:${pat.id}`;
                      const folderLabel =
                        trimmedSearch && pat.folderId
                          ? folders.find((f) => f.id === pat.folderId)?.name
                          : null;

                      return (
                        <div
                          key={pat.id}
                          draggable
                          onDragStart={() => setDragItem({ itemType: 'pattern', id: pat.id })}
                          onDragEnd={() => {
                            setDragItem(null);
                            setDragOverTarget(null);
                          }}
                          className={`p-3 rounded-2xl border transition flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-orange-50/70 border-orange-300'
                              : 'bg-white hover:bg-stone-50 border-stone-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenPattern(pat.id)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'bg-orange-600 text-white'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-stone-900 truncate">
                                  {pat.title}
                                </span>
                                {isActive && (
                                  <span className="text-[11px] font-semibold text-orange-700 shrink-0">
                                    Open
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-500 truncate tabular-nums">
                                {pat.rows.length} {pat.isRoundMode ? 'rnds' : 'rows'}
                                {pat.hookSize ? ` · ${pat.hookSize}` : ''}
                                {folderLabel ? ` · in ${folderLabel}` : ''}
                              </div>
                            </div>
                          </button>

                          {/* File Actions: Move, Copy, Cut, Rename, Delete */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTransferModal({
                                  mode: 'move',
                                  itemType: 'pattern',
                                  id: pat.id,
                                  label: pat.title,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                              title="Move file to folder"
                              aria-label={`Move file ${pat.title}`}
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTransferModal({
                                  mode: 'copy',
                                  itemType: 'pattern',
                                  id: pat.id,
                                  label: pat.title,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                              title="Copy file to folder"
                              aria-label={`Copy file ${pat.title}`}
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setClipboard({
                                  mode: 'cut',
                                  itemType: 'pattern',
                                  id: pat.id,
                                  label: pat.title,
                                })
                              }
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                              title="Cut file to move via paste"
                              aria-label={`Cut file ${pat.title}`}
                            >
                              <Scissors className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingPattern(pat);
                                setRenamePatternTitle(pat.title);
                              }}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                              title="Rename file"
                              aria-label={`Rename file ${pat.title}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePatternClick(pat.id)}
                              className={`p-1.5 rounded-lg text-xs font-semibold transition ${
                                confirmDeleteKey === deleteKey
                                  ? 'bg-red-600 text-white px-2'
                                  : 'text-stone-400 hover:text-red-600 hover:bg-red-50'
                              }`}
                              title="Delete file"
                              aria-label={`Delete file ${pat.title}`}
                            >
                              {confirmDeleteKey === deleteKey ? 'Delete?' : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Move / Copy Destination Modal */}
      {transferModal && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTransferModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full max-h-[80vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-stone-900 truncate">
                  {transferModal.mode === 'move' ? 'Move' : 'Copy'} &ldquo;{transferModal.label}&rdquo;
                </h3>
                <p className="text-xs text-stone-500">
                  Choose a destination folder {transferModal.mode === 'copy' && transferModal.itemType === 'folder' ? '(copies all nested contents)' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferModal(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
                aria-label="Close destination picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto space-y-1 flex-1">
              {/* Root destination */}
              <button
                type="button"
                disabled={busy || invalidTransferDestinations.has('__ROOT__')}
                onClick={() =>
                  executeTransfer(transferModal.mode, transferModal.itemType, transferModal.id, null)
                }
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-stone-800 hover:bg-orange-50 hover:text-orange-900 disabled:opacity-40 disabled:hover:bg-transparent transition text-left"
              >
                <span className="flex items-center gap-2">
                  <Home className="w-4 h-4 text-stone-500" />
                  <span>All Files (Root)</span>
                </span>
                {invalidTransferDestinations.has('__ROOT__') && (
                  <span className="text-[11px] text-stone-400">Current</span>
                )}
              </button>

              {flatFolderTree.map(({ folder, depth }) => {
                const isDisabled = invalidTransferDestinations.has(folder.id);
                const style = FOLDER_COLOR_STYLES[folder.color] || FOLDER_COLOR_STYLES.amber;

                return (
                  <button
                    key={folder.id}
                    type="button"
                    disabled={busy || isDisabled}
                    onClick={() =>
                      executeTransfer(
                        transferModal.mode,
                        transferModal.itemType,
                        transferModal.id,
                        folder.id
                      )
                    }
                    className={`w-full flex items-center justify-between ${getDepthPaddingClass(depth)} pr-3 py-2.5 rounded-xl text-xs font-medium text-stone-800 hover:bg-orange-50 hover:text-orange-900 disabled:opacity-35 disabled:hover:bg-transparent transition text-left`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FolderIcon className={`w-4 h-4 shrink-0 ${style.text}`} />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    {isDisabled && (
                      <span className="text-[11px] text-stone-400 shrink-0">Unavailable</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Rename Folder Modal */}
      {renamingFolder && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRenamingFolder(null)}
        >
          <form
            onSubmit={handleRenameFolderSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 space-y-4"
          >
            <h3 className="font-bold text-sm text-stone-900">Rename Folder</h3>
            <input
              type="text"
              required
              maxLength={100}
              value={renameFolderName}
              onChange={(e) => setRenameFolderName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-orange-500 outline-hidden"
            />
            <div className="flex items-center gap-2">
              {VALID_FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRenameFolderColor(c)}
                  className={`w-7 h-7 rounded-full ${FOLDER_COLOR_STYLES[c].swatch} transition ${
                    renameFolderColor === c ? 'ring-2 ring-offset-2 ring-stone-900 scale-110' : 'opacity-70'
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !renameFolderName.trim()}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Pattern Modal */}
      {renamingPattern && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRenamingPattern(null)}
        >
          <form
            onSubmit={handleRenamePatternSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 space-y-4"
          >
            <h3 className="font-bold text-sm text-stone-900">Rename Pattern File</h3>
            <input
              type="text"
              required
              maxLength={120}
              value={renamePatternTitle}
              onChange={(e) => setRenamePatternTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-orange-500 outline-hidden"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingPattern(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !renamePatternTitle.trim()}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
