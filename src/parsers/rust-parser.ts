import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseCargoLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    let currentPkg = '';
    let currentVersion = '';
    let inPackage = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === '[[package]]') {
        if (currentPkg && currentVersion) {
          if (!nodes.has(currentPkg)) {
            nodes.set(currentPkg, {
              name: currentPkg,
              version: currentVersion,
              isDirect: false,
              dependencies: [],
            });
          }
        }
        currentPkg = '';
        currentVersion = '';
        inPackage = true;
        continue;
      }

      if (inPackage) {
        const nameMatch = trimmed.match(/^name\s*=\s*"([^"]+)"/);
        if (nameMatch) {
          currentPkg = nameMatch[1];
          continue;
        }

        const versionMatch = trimmed.match(/^version\s*=\s*"([^"]+)"/);
        if (versionMatch) {
          currentVersion = versionMatch[1];
          continue;
        }

        const depsMatch = trimmed.match(/^dependencies\s*=\s*\[/);
        if (depsMatch) {
          // Parse inline dependencies array
          const depsLine = trimmed.substring(trimmed.indexOf('['));
          const depMatches = depsLine.matchAll(/"([^"]+?)(?:\s+([^"]+))?"/g);
          for (const depMatch of depMatches) {
            const depName = depMatch[1];
            edges.push({ source: currentPkg, target: depName });
            const node = nodes.get(currentPkg);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            } else if (!node) {
              // Will be added when we finish this package block
            }
          }

          // If array continues on next lines
          if (!trimmed.includes(']')) {
            let j = lines.indexOf(line) + 1;
            while (j < lines.length && !lines[j].trim().includes(']')) {
              const depLineMatch = lines[j].trim().match(/"([^"]+?)(?:\s+([^"]+))?"/);
              if (depLineMatch) {
                const depName = depLineMatch[1];
                edges.push({ source: currentPkg, target: depName });
              }
              j++;
            }
          }
          continue;
        }
      }
    }

    // Save last package
    if (currentPkg && currentVersion && !nodes.has(currentPkg)) {
      nodes.set(currentPkg, {
        name: currentPkg,
        version: currentVersion,
        isDirect: false,
        dependencies: [],
      });
    }

    // Update dependency lists on nodes
    for (const edge of edges) {
      const node = nodes.get(edge.source);
      if (node && !node.dependencies.includes(edge.target)) {
        node.dependencies.push(edge.target);
      }
    }

    // First package in Cargo.lock is usually the root project
    const firstPkg = [...nodes.values()][0];
    if (firstPkg) {
      firstPkg.isDirect = true;
      // Mark its direct dependencies
      for (const dep of firstPkg.dependencies) {
        const depNode = nodes.get(dep);
        if (depNode) depNode.isDirect = true;
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse Cargo.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'rust' },
    ecosystem: 'rust',
    fileName,
    parseWarnings: warnings,
  };
}
