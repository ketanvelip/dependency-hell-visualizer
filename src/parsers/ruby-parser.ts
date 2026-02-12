import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseGemfileLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    let inGemSection = false;
    let inSpecs = false;
    let inDependencies = false;
    let currentGem = '';
    const directDeps = new Set<string>();

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === 'GEM') {
        inGemSection = true;
        continue;
      }

      if (trimmed === 'DEPENDENCIES') {
        inGemSection = false;
        inSpecs = false;
        inDependencies = true;
        continue;
      }

      if (trimmed === 'PLATFORMS' || trimmed === 'BUNDLED WITH' || trimmed === 'RUBY VERSION') {
        inGemSection = false;
        inSpecs = false;
        inDependencies = false;
        continue;
      }

      if (inGemSection && trimmed === 'specs:') {
        inSpecs = true;
        continue;
      }

      if (inSpecs) {
        // Top-level gem (4 spaces indent): "    gem-name (version)"
        const gemMatch = line.match(/^ {4}(\S+)\s+\(([^)]+)\)/);
        if (gemMatch) {
          currentGem = gemMatch[1];
          const version = gemMatch[2];
          nodes.set(currentGem, {
            name: currentGem,
            version,
            isDirect: false,
            dependencies: [],
          });
          continue;
        }

        // Sub-dependency (6 spaces indent): "      dep-name (>= 1.0)"
        const depMatch = line.match(/^ {6}(\S+)/);
        if (depMatch && currentGem) {
          const depName = depMatch[1];
          edges.push({ source: currentGem, target: depName });
          const node = nodes.get(currentGem);
          if (node && !node.dependencies.includes(depName)) {
            node.dependencies.push(depName);
          }
        }
      }

      if (inDependencies) {
        const depMatch = trimmed.match(/^(\S+?)(!?)(?:\s|$)/);
        if (depMatch) {
          directDeps.add(depMatch[1]);
        }
      }
    }

    // Mark direct dependencies
    for (const depName of directDeps) {
      const node = nodes.get(depName);
      if (node) {
        node.isDirect = true;
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse Gemfile.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'ruby' },
    ecosystem: 'ruby',
    fileName,
    parseWarnings: warnings,
  };
}
