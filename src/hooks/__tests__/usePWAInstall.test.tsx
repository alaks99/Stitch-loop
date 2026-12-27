import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {PWAInstallButton} from '../../components/PWAInstallButton';
import {OfflineIndicator} from '../../components/OfflineIndicator';
import {BeforeInstallPromptEvent} from '../usePWAInstall';

describe('PWA install prompt and offline indicator', () => {
  beforeEach(() => {
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0.0.0',
      configurable: true,
    });
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
    });
    Object.defineProperty(window.navigator, 'standalone', {
      value: false,
      configurable: true,
    });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it('captures beforeinstallprompt, prompts installation on click, and hides after acceptance', async () => {
    const user = userEvent.setup();
    render(<PWAInstallButton />);

    expect(screen.queryByRole('button', {name: /Install/i})).not.toBeInTheDocument();

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({outcome: 'accepted', platform: 'web'});

    act(() => {
      window.dispatchEvent(installEvent);
    });

    const installBtn = screen.getByRole('button', {name: /Install StitchLoop App/i});
    expect(installBtn).toBeInTheDocument();

    await user.click(installBtn);
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', {name: /Install StitchLoop App/i})).not.toBeInTheDocument();
  });

  it('renders iOS Safari installation guide when running on iPhone outside standalone mode', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
      configurable: true,
    });

    render(<PWAInstallButton />);

    const iosBtn = screen.getByRole('button', {name: /Install on iPhone/i});
    await user.click(iosBtn);

    expect(screen.getByText('Install StitchLoop on iOS')).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Got it'}));
    expect(screen.queryByText('Install StitchLoop on iOS')).not.toBeInTheDocument();
  });

  it('hides install button completely when already running in standalone mode', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(<PWAInstallButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows OfflineIndicator when browser transitions offline and hides when back online', () => {
    render(<OfflineIndicator />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Offline mode/i);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
