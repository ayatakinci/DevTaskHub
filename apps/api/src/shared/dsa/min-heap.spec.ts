import { MinHeap } from './min-heap';

describe('MinHeap', () => {
  let heap: MinHeap<number>;

  beforeEach(() => {
    heap = new MinHeap<number>((a, b) => a - b);
  });

  it('pops items in ascending order', () => {
    [5, 3, 8, 1, 4].forEach((n) => heap.push(n));
    const result: number[] = [];
    while (!heap.isEmpty()) result.push(heap.pop());
    expect(result).toEqual([1, 3, 4, 5, 8]);
  });

  it('peek does not remove the item', () => {
    heap.push(10);
    heap.push(2);
    expect(heap.peek()).toBe(2);
    expect(heap.size).toBe(2);
  });

  it('returns undefined on empty pop', () => {
    expect(heap.pop()).toBeUndefined();
  });

  it('handles single element', () => {
    heap.push(42);
    expect(heap.pop()).toBe(42);
    expect(heap.isEmpty()).toBe(true);
  });
});
