import type { DependencyGraph, HeavyHitter } from '../parsers/types';

export function calculateMaxDepth(graph: DependencyGraph): number {
  const depths = new Map<string, number>();
  const visiting = new Set<string>();

  function getDepth(nodeName: string): number {
    if (depths.has(nodeName)) return depths.get(nodeName)!;
    if (visiting.has(nodeName)) return 0; // cycle detected

    visiting.add(nodeName);
    const node = graph.nodes.get(nodeName);
    if (!node || node.dependencies.length === 0) {
      depths.set(nodeName, 0);
      visiting.delete(nodeName);
      return 0;
    }

    let maxChildDepth = 0;
    for (const dep of node.dependencies) {
      if (graph.nodes.has(dep)) {
        maxChildDepth = Math.max(maxChildDepth, getDepth(dep) + 1);
      }
    }

    depths.set(nodeName, maxChildDepth);
    visiting.delete(nodeName);
    return maxChildDepth;
  }

  let maxDepth = 0;
  for (const nodeName of graph.nodes.keys()) {
    maxDepth = Math.max(maxDepth, getDepth(nodeName));
  }

  return maxDepth;
}

export function getDepthMap(graph: DependencyGraph): Map<string, number> {
  const depths = new Map<string, number>();
  const visiting = new Set<string>();

  // Find root nodes (direct deps or nodes that nothing depends on)
  const dependedOn = new Set<string>();
  for (const edge of graph.edges) {
    const target = typeof edge.target === 'string' ? edge.target : edge.target;
    dependedOn.add(target);
  }

  const roots = [...graph.nodes.keys()].filter(
    (name) => graph.nodes.get(name)?.isDirect || !dependedOn.has(name)
  );

  // BFS from roots to assign depth
  function bfs(startNodes: string[]) {
    const queue: { name: string; depth: number }[] = startNodes.map((n) => ({ name: n, depth: 0 }));
    while (queue.length > 0) {
      const { name, depth } = queue.shift()!;
      if (depths.has(name) && depths.get(name)! <= depth) continue;
      if (visiting.has(name)) continue;

      visiting.add(name);
      depths.set(name, depth);

      const node = graph.nodes.get(name);
      if (node) {
        for (const dep of node.dependencies) {
          if (!visiting.has(dep)) {
            queue.push({ name: dep, depth: depth + 1 });
          }
        }
      }
      visiting.delete(name);
    }
  }

  bfs(roots);

  // Assign depth 0 to any unvisited nodes
  for (const name of graph.nodes.keys()) {
    if (!depths.has(name)) {
      depths.set(name, 0);
    }
  }

  return depths;
}

export function getDepthDistribution(graph: DependencyGraph): Record<number, number> {
  const depthMap = getDepthMap(graph);
  const distribution: Record<number, number> = {};

  for (const depth of depthMap.values()) {
    distribution[depth] = (distribution[depth] || 0) + 1;
  }

  return distribution;
}

export function getTransitiveCounts(graph: DependencyGraph): Map<string, number> {
  const counts = new Map<string, number>();
  const visited = new Set<string>();

  function countTransitive(nodeName: string): number {
    if (counts.has(nodeName)) return counts.get(nodeName)!;
    if (visited.has(nodeName)) return 0; // cycle

    visited.add(nodeName);
    const node = graph.nodes.get(nodeName);
    if (!node || node.dependencies.length === 0) {
      counts.set(nodeName, 0);
      visited.delete(nodeName);
      return 0;
    }

    let total = 0;
    const allTransitive = new Set<string>();

    function collectAll(name: string) {
      const n = graph.nodes.get(name);
      if (!n) return;
      for (const dep of n.dependencies) {
        if (!allTransitive.has(dep)) {
          allTransitive.add(dep);
          collectAll(dep);
        }
      }
    }

    collectAll(nodeName);
    total = allTransitive.size;

    counts.set(nodeName, total);
    visited.delete(nodeName);
    return total;
  }

  for (const nodeName of graph.nodes.keys()) {
    countTransitive(nodeName);
  }

  return counts;
}

export function getHeavyHitters(graph: DependencyGraph, limit = 10): HeavyHitter[] {
  const transitiveCounts = getTransitiveCounts(graph);
  const depthMap = getDepthMap(graph);

  const hitters: HeavyHitter[] = [];
  for (const [name, count] of transitiveCounts.entries()) {
    if (count > 0) {
      hitters.push({
        name,
        transitiveCount: count,
        depth: depthMap.get(name) || 0,
      });
    }
  }

  return hitters
    .sort((a, b) => b.transitiveCount - a.transitiveCount)
    .slice(0, limit);
}
