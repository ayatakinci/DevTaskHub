import { DAG } from './dag';

describe('DAG', () => {
  let dag: DAG<string>;

  beforeEach(() => {
    dag = new DAG();
  });

  it('topologically sorts a simple chain', () => {
    dag.addEdge('A', 'B');
    dag.addEdge('B', 'C');
    const order = dag.topologicalSort();
    expect(order.indexOf('A')).toBeLessThan(order.indexOf('B'));
    expect(order.indexOf('B')).toBeLessThan(order.indexOf('C'));
  });

  it('detects a cycle', () => {
    dag.addEdge('A', 'B');
    dag.addEdge('B', 'C');
    dag.addEdge('C', 'A');
    expect(dag.hasCycle()).toBe(true);
  });

  it('returns false for hasCycle on a valid DAG', () => {
    dag.addEdge('task-1', 'task-2');
    dag.addEdge('task-1', 'task-3');
    dag.addEdge('task-2', 'task-4');
    expect(dag.hasCycle()).toBe(false);
  });

  it('finds all blockers for a node', () => {
    dag.addEdge('task-done', 'task-waiting');
    const blockers = dag.getBlockers('task-waiting');
    expect(blockers).toContain('task-done');
  });

  it('handles isolated nodes', () => {
    dag.addNode('solo');
    expect(dag.hasCycle()).toBe(false);
    expect(dag.topologicalSort()).toContain('solo');
  });
});
