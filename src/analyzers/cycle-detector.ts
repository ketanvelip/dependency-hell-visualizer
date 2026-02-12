import type { DependencyGraph } from '../parsers/types';

export function detectCycles(graph: DependencyGraph): string[][] {
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const path: string[] = [];

  function dfs(nodeName: string): void {
    visited.add(nodeName);
    recursionStack.add(nodeName);
    path.push(nodeName);

    const node = graph.nodes.get(nodeName);
    if (node) {
      for (const dep of node.dependencies) {
        if (!visited.has(dep)) {
          dfs(dep);
        } else if (recursionStack.has(dep)) {
          // Found a cycle - extract it from the path
          const cycleStart = path.indexOf(dep);
          if (cycleStart !== -1) {
            const cycle = path.slice(cycleStart);
            cycle.push(dep); // complete the cycle
            // Avoid duplicates by normalizing the cycle
            const normalized = normalizeCycle(cycle);
            if (!cycles.some(c => JSON.stringify(normalizeCycle(c)) === JSON.stringify(normalized))) {
              cycles.push(cycle);
            }
          }
        }
      }
    }

    path.pop();
    recursionStack.delete(nodeName);
  }

  for (const nodeName of graph.nodes.keys()) {
    if (!visited.has(nodeName)) {
      dfs(nodeName);
    }
  }

  return cycles;
}

function normalizeCycle(cycle: string[]): string[] {
  if (cycle.length <= 1) return cycle;
  // Remove the last element (duplicate of first)
  const core = cycle.slice(0, -1);
  // Rotate so smallest element is first
  const minIdx = core.indexOf(
    core.reduce((min, curr) => (curr < min ? curr : min), core[0])
  );
  return [...core.slice(minIdx), ...core.slice(0, minIdx), core[minIdx]];
}
