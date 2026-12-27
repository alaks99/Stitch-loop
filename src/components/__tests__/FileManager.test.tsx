import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileManager, CloudUserInfo } from '../FileManager';
import { Folder, Pattern } from '../../types/crochet';

const mockUser: CloudUserInfo = {
  uid: 'user-abc-123',
  displayName: 'Maya Chen',
  email: 'maya@example.com',
  photoURL: null,
};

const mockFolders: Folder[] = [
  { id: 'f-wearables', name: 'Wearables', parentId: null, color: 'amber', createdAt: 1, updatedAt: 1 },
  { id: 'f-hats', name: 'Hats', parentId: 'f-wearables', color: 'sky', createdAt: 2, updatedAt: 2 },
  { id: 'f-gifts', name: 'Gifts', parentId: null, color: 'emerald', createdAt: 3, updatedAt: 3 },
];

const mockPatterns: Pattern[] = [
  {
    id: 'p-coaster',
    folderId: null,
    title: 'Daisy Coaster',
    hookSize: '4.0 mm',
    yarnWeight: 'Cotton',
    isRoundMode: true,
    terminology: 'US',
    notes: 'Quick table coaster',
    rows: [],
    createdAt: 10,
    updatedAt: 10,
  },
  {
    id: 'p-beanie',
    folderId: 'f-hats',
    title: 'Ribbed Beanie',
    hookSize: '5.0 mm',
    yarnWeight: 'Worsted',
    isRoundMode: true,
    terminology: 'US',
    notes: 'Warm winter hat',
    rows: [],
    createdAt: 11,
    updatedAt: 11,
  },
];

function createHandlers() {
  return {
    onSignIn: vi.fn().mockResolvedValue(undefined),
    onSignOut: vi.fn().mockResolvedValue(undefined),
    onOpenPattern: vi.fn(),
    onCreateFolder: vi.fn().mockResolvedValue(undefined),
    onRenameFolder: vi.fn().mockResolvedValue(undefined),
    onMoveFolder: vi.fn().mockResolvedValue(undefined),
    onCopyFolder: vi.fn().mockResolvedValue(undefined),
    onDeleteFolder: vi.fn().mockResolvedValue(undefined),
    onCreatePattern: vi.fn().mockResolvedValue(undefined),
    onRenamePattern: vi.fn().mockResolvedValue(undefined),
    onMovePattern: vi.fn().mockResolvedValue(undefined),
    onCopyPattern: vi.fn().mockResolvedValue(undefined),
    onDeletePattern: vi.fn().mockResolvedValue(undefined),
    onUploadLocalPatterns: vi.fn().mockResolvedValue(undefined),
    onLoadStarterTemplates: vi.fn().mockResolvedValue(undefined),
    onImportPatternsJson: vi.fn().mockResolvedValue(undefined),
  };
}

describe('FileManager component', () => {
  it('shows Google Sign-In prompt when signed out and triggers onSignIn', async () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={null}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={2}
        terminology="US"
        {...handlers}
      />
    );

    expect(screen.getByText(/Sign in with Google for Private Cloud Storage/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Sign in with Google/i }));

    await waitFor(() => {
      expect(handlers.onSignIn).toHaveBeenCalledTimes(1);
    });
  });

  it('displays signed-in Google account, navigates nested folders via breadcrumbs, and creates a subfolder', async () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={mockUser}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={1}
        terminology="US"
        {...handlers}
      />
    );

    expect(screen.getByText('Maya Chen')).toBeTruthy();
    expect(screen.getByText(/maya@example.com/)).toBeTruthy();
    expect(screen.getByText('Daisy Coaster')).toBeTruthy();

    // Open Wearables folder -> see Hats subfolder
    fireEvent.click(screen.getAllByText('Wearables')[1]);
    expect(screen.getAllByText('Hats').length).toBeGreaterThan(0);

    // Create a new subfolder inside Wearables
    fireEvent.click(screen.getByRole('button', { name: /^New Folder$/i }));
    const input = screen.getByPlaceholderText(/Folder name/i);
    fireEvent.change(input, { target: { value: 'Scarves' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Folder/i }));

    await waitFor(() => {
      expect(handlers.onCreateFolder).toHaveBeenCalledWith('Scarves', 'f-wearables', 'amber');
    });
  });

  it('moves and copies files between folders using the destination picker modal', async () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={mockUser}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={0}
        terminology="US"
        {...handlers}
      />
    );

    // Move Daisy Coaster into Gifts
    fireEvent.click(screen.getByLabelText('Move file Daisy Coaster'));
    expect(screen.getByText(/Move .*Daisy Coaster/)).toBeTruthy();

    // Click Gifts inside modal (last button matching Gifts)
    const giftButtons = screen.getAllByRole('button', { name: /Gifts/i });
    fireEvent.click(giftButtons[giftButtons.length - 1]);

    await waitFor(() => {
      expect(handlers.onMovePattern).toHaveBeenCalledWith('p-coaster', 'f-gifts');
    });

    // Copy Daisy Coaster into Hats
    fireEvent.click(screen.getByLabelText('Copy file Daisy Coaster'));
    const hatsButtons = screen.getAllByRole('button', { name: /Hats/i });
    fireEvent.click(hatsButtons[hatsButtons.length - 1]);

    await waitFor(() => {
      expect(handlers.onCopyPattern).toHaveBeenCalledWith('p-coaster', 'f-hats');
    });
  });

  it('prevents moving a folder into itself or its own subfolders and allows copying folders', async () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={mockUser}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={0}
        terminology="US"
        {...handlers}
      />
    );

    // Open Move modal for Wearables -> Wearables & Hats (descendant) must be disabled
    fireEvent.click(screen.getByLabelText('Move folder Wearables'));

    const unavailableBadges = screen.getAllByText('Unavailable');
    expect(unavailableBadges.length).toBeGreaterThanOrEqual(2);

    // Move Wearables into Gifts (valid)
    const giftButtons = screen.getAllByRole('button', { name: /Gifts/i });
    fireEvent.click(giftButtons[giftButtons.length - 1]);

    await waitFor(() => {
      expect(handlers.onMoveFolder).toHaveBeenCalledWith('f-wearables', 'f-gifts');
    });

    // Copy Wearables into Gifts
    fireEvent.click(screen.getByLabelText('Copy folder Wearables'));
    const giftCopyButtons = screen.getAllByRole('button', { name: /Gifts/i });
    fireEvent.click(giftCopyButtons[giftCopyButtons.length - 1]);

    await waitFor(() => {
      expect(handlers.onCopyFolder).toHaveBeenCalledWith('f-wearables', 'f-gifts');
    });
  });

  it('supports Cut -> navigate -> Paste Here workflow and two-tap delete confirmation', async () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={mockUser}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={0}
        terminology="US"
        {...handlers}
      />
    );

    // Cut Daisy Coaster
    fireEvent.click(screen.getByLabelText('Cut file Daisy Coaster'));
    expect(screen.getByText(/Paste Here/i)).toBeTruthy();

    // Navigate into Gifts and paste
    fireEvent.click(screen.getAllByText('Gifts')[1]);
    fireEvent.click(screen.getByRole('button', { name: /Paste Here/i }));

    await waitFor(() => {
      expect(handlers.onMovePattern).toHaveBeenCalledWith('p-coaster', 'f-gifts');
    });

    // Navigate back to root and test two-tap delete on Daisy Coaster
    fireEvent.click(screen.getAllByText('All Files')[0]);
    const deleteBtn = screen.getByLabelText('Delete file Daisy Coaster');
    fireEvent.click(deleteBtn);
    expect(handlers.onDeletePattern).not.toHaveBeenCalled();
    expect(screen.getByText('Delete?')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Delete file Daisy Coaster'));
    await waitFor(() => {
      expect(handlers.onDeletePattern).toHaveBeenCalledWith('p-coaster');
    });
  });

  it('searches across nested folders for files', () => {
    const handlers = createHandlers();
    render(
      <FileManager
        user={mockUser}
        authReady={true}
        cloudLoading={false}
        folders={mockFolders}
        patterns={mockPatterns}
        activePatternId="p-coaster"
        localPatternCount={0}
        terminology="US"
        {...handlers}
      />
    );

    // Ribbed Beanie is inside Wearables/Hats, not shown at root initially
    expect(screen.queryByText('Ribbed Beanie')).toBeNull();

    const searchInput = screen.getByPlaceholderText(/Search files & folders/i);
    fireEvent.change(searchInput, { target: { value: 'Beanie' } });

    expect(screen.getByText('Ribbed Beanie')).toBeTruthy();
  });
});
