// @vitest-environment jsdom
import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PanelErrorBoundary } from '../../components/ui/PanelErrorBoundary';

describe('PanelErrorBoundary', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root!.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
    vi.restoreAllMocks();
  });

  it('isolates panel error without breaking sibling panels and recovers on reset', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    const FlakyPanel: React.FC = () => {
      if (shouldThrow) throw new Error('boom inside panel');
      return <div data-testid="recovered">panel ok</div>;
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root!.render(
        <div>
          <PanelErrorBoundary panelName="测试面板">
            <FlakyPanel />
          </PanelErrorBoundary>
          <div data-testid="sibling">sibling alive</div>
        </div>,
      );
    });

    expect(container.querySelector('[data-testid="sibling"]')?.textContent).toBe('sibling alive');
    expect(container.textContent).toContain('「测试面板」面板遇到异常已隔离保护');
    expect(container.textContent).toContain('boom inside panel');

    shouldThrow = false;
    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('重新加载此面板'),
    );
    expect(resetBtn).toBeDefined();

    await act(async () => {
      resetBtn!.click();
    });

    expect(container.querySelector('[data-testid="recovered"]')?.textContent).toBe('panel ok');
  });
});
