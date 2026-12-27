import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {PlaybackMode} from '../PlaybackMode';
import {Pattern} from '../../types/crochet';
import {compileRow} from '../../utils/compiler';
import {DEFAULT_PREFERENCES} from '../../utils/storage';

function makeTwoRowPattern(): Pattern {
  return {
    id: 'play-pat',
    title: 'Mini Test Pattern',
    hookSize: '4.0 mm',
    yarnWeight: 'DK',
    isRoundMode: false,
    terminology: 'US',
    notes: '',
    createdAt: 1,
    updatedAt: 1,
    rows: [
      compileRow(
        [
          {id: '1', stitchId: 'sc', timestamp: 1},
          {id: '2', stitchId: 'sc', timestamp: 2},
          {id: '3', stitchId: 'sc', timestamp: 3},
          {id: '4', stitchId: 'inc', timestamp: 4},
        ],
        1,
        false
      ),
      compileRow(
        [
          {id: '5', stitchId: 'dc', timestamp: 5},
          {id: '6', stitchId: 'fo', timestamp: 6},
        ],
        2,
        false
      ),
    ],
  };
}

describe('PlaybackMode', () => {
  it('shows empty state when pattern has no rows', async () => {
    const user = userEvent.setup();
    const onSwitchToRecord = vi.fn();

    render(
      <PlaybackMode
        pattern={{...makeTwoRowPattern(), rows: []}}
        preferences={{...DEFAULT_PREFERENCES, soundEnabled: false, voiceEnabled: false}}
        onUpdatePreferences={vi.fn()}
        onSwitchToRecord={onSwitchToRecord}
      />
    );

    expect(screen.getByText(/No Rows in this Pattern Yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: /Go to Record Mode/i}));
    expect(onSwitchToRecord).toHaveBeenCalledTimes(1);
  });

  it('advances step-by-step at group level, supports Frog/Back, and finishes pattern', async () => {
    const user = userEvent.setup();

    render(
      <PlaybackMode
        pattern={makeTwoRowPattern()}
        preferences={{...DEFAULT_PREFERENCES, granularity: 'group', soundEnabled: false, voiceEnabled: false}}
        onUpdatePreferences={vi.fn()}
        onSwitchToRecord={vi.fn()}
      />
    );

    // Starts at Row 1, step 0 ("3 sc")
    expect(screen.getByText('Row 1 of 2')).toBeInTheDocument();
    expect(screen.getAllByText('3 sc').length).toBeGreaterThan(0);

    // Tap giant Done / Next button -> "inc"
    const nextBigBtn = screen.getByRole('button', {name: /DONE \/ NEXT STITCH/i});
    await user.click(nextBigBtn);
    expect(screen.getAllByText('inc').length).toBeGreaterThan(0);

    // Step back via Frog / Back -> back to "3 sc"
    await user.click(screen.getByRole('button', {name: /Frog \/ Back/i}));
    expect(screen.getAllByText('3 sc').length).toBeGreaterThan(0);

    // Advance via Spacebar (foot pedal) through end of Row 1 -> Row 2 ("dc")
    fireEvent.keyDown(window, {code: 'Space', key: ' '});
    fireEvent.keyDown(window, {code: 'Space', key: ' '});
    expect(screen.getByText('Row 2 of 2')).toBeInTheDocument();
    expect(screen.getAllByText('dc').length).toBeGreaterThan(0);

    // Finish Row 2 -> Pattern Completed modal
    fireEvent.keyDown(window, {code: 'Space', key: ' '});
    fireEvent.keyDown(window, {code: 'Space', key: ' '});
    expect(screen.getByText('Pattern Completed!')).toBeInTheDocument();
  });

  it('tracks sub-stitch counts in stitch granularity mode (1 of 3, 2 of 3, 3 of 3)', async () => {
    const user = userEvent.setup();

    render(
      <PlaybackMode
        pattern={makeTwoRowPattern()}
        preferences={{...DEFAULT_PREFERENCES, granularity: 'stitch', soundEnabled: false, voiceEnabled: false}}
        onUpdatePreferences={vi.fn()}
        onSwitchToRecord={vi.fn()}
      />
    );

    expect(screen.getByText('Stitch 1 of 3')).toBeInTheDocument();

    const nextBigBtn = screen.getByRole('button', {name: /DONE \/ NEXT STITCH/i});
    await user.click(nextBigBtn);
    expect(screen.getByText('Stitch 2 of 3')).toBeInTheDocument();

    await user.click(nextBigBtn);
    expect(screen.getByText('Stitch 3 of 3')).toBeInTheDocument();

    // Next click advances to "inc" (count 1)
    await user.click(nextBigBtn);
    expect(screen.queryByText(/Stitch \d of 3/)).not.toBeInTheDocument();
    expect(screen.getAllByText('inc').length).toBeGreaterThan(0);
  });
});
