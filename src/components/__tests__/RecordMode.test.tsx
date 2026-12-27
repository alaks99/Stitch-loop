import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {RecordMode} from '../RecordMode';
import {Pattern} from '../../types/crochet';
import {DEFAULT_PREFERENCES} from '../../utils/storage';

function makeEmptyPattern(): Pattern {
  return {
    id: 'test-pat',
    title: 'Test Swatch',
    hookSize: '4.0 mm',
    yarnWeight: 'Worsted',
    isRoundMode: false,
    terminology: 'US',
    notes: '',
    rows: [],
    createdAt: 1,
    updatedAt: 1,
  };
}

describe('RecordMode', () => {
  it('displays only stitch abbreviations (not full stitch names) on all 13 buttons', () => {
    render(
      <RecordMode
        pattern={makeEmptyPattern()}
        onUpdatePattern={vi.fn()}
        onSwitchToPlayback={vi.fn()}
        preferences={{...DEFAULT_PREFERENCES, soundEnabled: false}}
        keyBindings={{}}
      />
    );

    const expectedAbbrevs = ['ch', 'sl st', 'sc', 'hdc', 'dc', 'tr', 'inc', 'dec', 'dc inc', 'dc2tog', 'mr', 'turn', 'FO'];
    for (const abbr of expectedAbbrevs) {
      expect(screen.getByText(abbr)).toBeInTheDocument();
    }

    // Full stitch names must not appear as visible button labels
    expect(screen.queryByText('Single Crochet')).not.toBeInTheDocument();
    expect(screen.queryByText('Half Double Crochet')).not.toBeInTheDocument();
    expect(screen.queryByText('Double Crochet')).not.toBeInTheDocument();
  });

  it('compiles recorded stitches live, supports multipliers, Undo, and commits a row', async () => {
    const user = userEvent.setup();
    const onUpdatePattern = vi.fn();

    render(
      <RecordMode
        pattern={makeEmptyPattern()}
        onUpdatePattern={onUpdatePattern}
        onSwitchToPlayback={vi.fn()}
        preferences={{...DEFAULT_PREFERENCES, soundEnabled: false}}
        keyBindings={{}}
      />
    );

    // Use x3 multiplier + sc -> 3 sc
    await user.click(screen.getByRole('button', {name: '×3'}));
    await user.click(screen.getByRole('button', {name: 'Single Crochet'}));
    expect(screen.getAllByText('Row 1: 3 sc (3 sts)').length).toBeGreaterThan(0);

    // Add inc -> 3 sc, inc
    await user.click(screen.getByRole('button', {name: /Increase/i}));
    expect(screen.getAllByText('Row 1: 3 sc, inc (5 sts)').length).toBeGreaterThan(0);

    // Undo removes inc -> back to 3 sc
    await user.click(screen.getAllByRole('button', {name: /Undo/i})[0]);
    expect(screen.getAllByText('Row 1: 3 sc (3 sts)').length).toBeGreaterThan(0);

    // Commit row via Next Row
    await user.click(screen.getAllByRole('button', {name: /Next Row/i})[0]);
    expect(onUpdatePattern).toHaveBeenCalledTimes(1);
    const updatedPattern: Pattern = onUpdatePattern.mock.calls[0][0];
    expect(updatedPattern.rows).toHaveLength(1);
    expect(updatedPattern.rows[0].textUS).toBe('Row 1: 3 sc (3 sts)');
  });

  it('groups stitches inside parentheses with "in same st" when (Same) is toggled', async () => {
    const user = userEvent.setup();

    render(
      <RecordMode
        pattern={makeEmptyPattern()}
        onUpdatePattern={vi.fn()}
        onSwitchToPlayback={vi.fn()}
        preferences={{...DEFAULT_PREFERENCES, soundEnabled: false}}
        keyBindings={{}}
      />
    );

    const sameBtn = screen.getByRole('button', {name: '(Same)'});
    await user.click(sameBtn);

    await user.click(screen.getByRole('button', {name: 'Double Crochet'}));
    await user.click(screen.getByRole('button', {name: 'Double Crochet'}));
    await user.click(screen.getByRole('button', {name: 'Chain Stitch'}));
    await user.click(screen.getByRole('button', {name: 'Double Crochet'}));

    expect(screen.getAllByText('Row 1: (2 dc, ch 1, dc) in same st (4 sts)').length).toBeGreaterThan(0);

    // Toggle Same off and back on to start a new separate group
    await user.click(sameBtn);
    await user.click(sameBtn);
    await user.click(screen.getByRole('button', {name: 'Single Crochet'}));

    expect(
      screen.getAllByText('Row 1: (2 dc, ch 1, dc) in same st, (sc) in same st (5 sts)').length
    ).toBeGreaterThan(0);
  });

  it('supports two-tap Clear confirmation and macro keypad keyboard shortcuts', async () => {
    const user = userEvent.setup();
    const onUpdatePattern = vi.fn();

    render(
      <RecordMode
        pattern={makeEmptyPattern()}
        onUpdatePattern={onUpdatePattern}
        onSwitchToPlayback={vi.fn()}
        preferences={{...DEFAULT_PREFERENCES, soundEnabled: false}}
        keyBindings={{}}
      />
    );

    // Press '3' twice (default key for sc)
    fireEvent.keyDown(window, {key: '3'});
    fireEvent.keyDown(window, {key: '3'});
    expect(screen.getAllByText('Row 1: 2 sc (2 sts)').length).toBeGreaterThan(0);

    // Backspace undoes one sc
    fireEvent.keyDown(window, {key: 'Backspace'});
    expect(screen.getAllByText('Row 1: sc (1 sts)').length).toBeGreaterThan(0);

    // First tap on Clear asks confirmation without clearing yet
    const clearBtn = screen.getAllByRole('button', {name: /Clear/i})[0];
    await user.click(clearBtn);
    expect(screen.getAllByText('Row 1: sc (1 sts)').length).toBeGreaterThan(0);

    // Second tap actually clears
    await user.click(clearBtn);
    expect(screen.queryByText('Row 1: sc (1 sts)')).not.toBeInTheDocument();

    // Record via keyboard and commit with Enter
    fireEvent.keyDown(window, {key: '1'});
    fireEvent.keyDown(window, {key: 'Enter'});
    expect(onUpdatePattern).toHaveBeenCalledTimes(1);
    expect(onUpdatePattern.mock.calls[0][0].rows[0].textUS).toBe('Row 1: ch 1 (1 sts)');
  });
});
