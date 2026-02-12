import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseComposerLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lockFile = JSON.parse(content);

    const processPackages = (packages: unknown[], isDirect: boolean) => {
      if (!Array.isArray(packages)) return;

      for (const pkg of packages) {
        const p = pkg as Record<string, unknown>;
        const name = p.name as string;
        const version = ((p.version as string) || '').replace(/^v/, '');

        if (!name) continue;

        nodes.set(name, {
          name,
          version,
          isDirect,
          dependencies: [],
        });

        const require = p.require as Record<string, string> | undefined;
        if (require) {
          for (const [depName, depVersion] of Object.entries(require)) {
            if (depName === 'php' || depName.startsWith('ext-')) continue;
            edges.push({ source: name, target: depName, versionConstraint: depVersion });
            const node = nodes.get(name);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            }
          }
        }
      }
    };

    processPackages(lockFile.packages, true);
    processPackages(lockFile['packages-dev'], false);
  } catch (e) {
    warnings.push(`Failed to parse composer.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'php' },
    ecosystem: 'php',
    fileName,
    parseWarnings: warnings,
  };
}
