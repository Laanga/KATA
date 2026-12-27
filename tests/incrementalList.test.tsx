import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useIncrementalList } from '@/hooks/useIncrementalList';

let reachEnd: () => void;
beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        reachEnd = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it('shows a long library in steps and starts over when the filters change', () => {
  const items = Array.from({ length: 150 }, (_, i) => i);
  const sentinel = document.createElement('div');
  const { result, rerender } = renderHook(
    ({ filters, filtered }) => {
      const list = useIncrementalList(filtered, filters);
      list.sentinelRef.current = sentinel as HTMLDivElement;
      return list;
    },
    { initialProps: { filters: 'a', filtered: items } },
  );
  expect(result.current.visible).toHaveLength(60);
  act(() => reachEnd());
  act(() => reachEnd());
  expect(result.current.visible).toHaveLength(150);
  expect(result.current.hasMore).toBe(false);
  rerender({ filters: 'b', filtered: items });
  expect(result.current.visible).toHaveLength(60);
});
