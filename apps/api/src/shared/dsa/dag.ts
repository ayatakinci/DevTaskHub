/**
 * Directed Acyclic Graph for task dependency resolution.
 * Provides topological sort (Kahn's algorithm) and cycle detection.
 */
export class DAG<T = string> {
  private adjacency = new Map<T, Set<T>>();
  private inDegree = new Map<T, number>();

  addNode(node: T): void {
    if (!this.adjacency.has(node)) {
      this.adjacency.set(node, new Set());
      this.inDegree.set(node, 0);
    }
  }

  addEdge(from: T, to: T): void {
    this.addNode(from);
    this.addNode(to);
    this.adjacency.get(from).add(to);
    this.inDegree.set(to, (this.inDegree.get(to) || 0) + 1);
  }

  /**
   * Kahn's algorithm — O(V + E).
   * Returns topological order or throws if a cycle is detected.
   */
  topologicalSort(): T[] {
    const queue: T[] = [];
    const inDeg = new Map(this.inDegree);

    for (const [node, deg] of inDeg) {
      if (deg === 0) queue.push(node);
    }

    const result: T[] = [];
    while (queue.length) {
      const node = queue.shift();
      result.push(node);
      for (const neighbour of this.adjacency.get(node) ?? []) {
        const newDeg = inDeg.get(neighbour) - 1;
        inDeg.set(neighbour, newDeg);
        if (newDeg === 0) queue.push(neighbour);
      }
    }

    if (result.length !== this.adjacency.size) {
      throw new Error('Cycle detected in task dependency graph');
    }
    return result;
  }

  hasCycle(): boolean {
    try {
      this.topologicalSort();
      return false;
    } catch {
      return true;
    }
  }

  /** BFS to find all ancestors (blockers) of a given node */
  getBlockers(node: T): T[] {
    const reverse = new Map<T, Set<T>>();
    for (const [from, tos] of this.adjacency) {
      for (const to of tos) {
        if (!reverse.has(to)) reverse.set(to, new Set());
        reverse.get(to).add(from);
      }
    }

    const visited = new Set<T>();
    const queue = [node];
    while (queue.length) {
      const current = queue.shift();
      for (const parent of reverse.get(current) ?? []) {
        if (!visited.has(parent)) {
          visited.add(parent);
          queue.push(parent);
        }
      }
    }
    return [...visited];
  }
}
