import type { DependencyGraph, VersionConflict, DuplicateInfo } from '../parsers/types';

export function findVersionConflicts(graph: DependencyGraph): VersionConflict[] {
  const conflicts: VersionConflict[] = [];
  const versionRequests = new Map<string, { by: string; version: string }[]>();

  for (const edge of graph.edges) {
    if (!edge.versionConstraint) continue;
    const target = typeof edge.target === 'string' ? edge.target : edge.target;
    const source = typeof edge.source === 'string' ? edge.source : edge.source;

    if (!versionRequests.has(target)) {
      versionRequests.set(target, []);
    }
    versionRequests.get(target)!.push({
      by: source,
      version: edge.versionConstraint,
    });
  }

  for (const [name, requests] of versionRequests.entries()) {
    if (requests.length <= 1) continue;

    const uniqueVersions = new Set(requests.map(r => r.version));
    if (uniqueVersions.size > 1) {
      conflicts.push({
        name,
        requestedVersions: requests,
      });
    }
  }

  return conflicts;
}

export function findDuplicates(graph: DependencyGraph): DuplicateInfo[] {
  const nameVersions = new Map<string, Set<string>>();

  for (const [, node] of graph.nodes) {
    const baseName = node.name.split('@')[0]; // handle scoped packages
    if (!nameVersions.has(baseName)) {
      nameVersions.set(baseName, new Set());
    }
    nameVersions.get(baseName)!.add(node.version);
  }

  const duplicates: DuplicateInfo[] = [];
  for (const [name, versions] of nameVersions.entries()) {
    if (versions.size > 1) {
      duplicates.push({
        name,
        versions: [...versions],
      });
    }
  }

  return duplicates.sort((a, b) => b.versions.length - a.versions.length);
}
