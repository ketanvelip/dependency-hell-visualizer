import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parsePoetryLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    let currentPkg = '';
    let currentVersion = '';
    let inDeps = false;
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
        inDeps = false;
        inPackage = true;
        continue;
      }

      if (inPackage) {
        const nameMatch = trimmed.match(/^name\s*=\s*"([^"]+)"/);
        if (nameMatch) {
          currentPkg = nameMatch[1].toLowerCase();
          continue;
        }

        const versionMatch = trimmed.match(/^version\s*=\s*"([^"]+)"/);
        if (versionMatch) {
          currentVersion = versionMatch[1];
          continue;
        }

        if (trimmed === '[package.dependencies]') {
          inDeps = true;
          continue;
        }

        if (trimmed.startsWith('[') && trimmed !== '[package.dependencies]') {
          inDeps = false;
          if (trimmed === '[[package]]') {
            inPackage = true;
          } else {
            inPackage = trimmed === '[package]' || trimmed.startsWith('[package.');
          }
          continue;
        }

        if (inDeps && currentPkg) {
          const depMatch = trimmed.match(/^([^=\s]+)\s*=/);
          if (depMatch) {
            const depName = depMatch[1].toLowerCase();
            edges.push({ source: currentPkg, target: depName });
            const node = nodes.get(currentPkg);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            }
          }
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
  } catch (e) {
    warnings.push(`Failed to parse poetry.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'python' },
    ecosystem: 'python',
    fileName,
    parseWarnings: warnings,
  };
}

export function parsePipfileLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lockFile = JSON.parse(content);

    for (const section of ['default', 'develop'] as const) {
      const deps = lockFile[section];
      if (!deps) continue;

      for (const [name, data] of Object.entries(deps)) {
        const pkg = data as Record<string, unknown>;
        const version = ((pkg.version as string) || '').replace(/^==/, '');
        const pkgName = name.toLowerCase();

        nodes.set(pkgName, {
          name: pkgName,
          version,
          isDirect: true,
          dependencies: [],
        });

        // Pipfile.lock doesn't store transitive dependency relationships directly
        // We mark all as direct since we can't determine the tree
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse Pipfile.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'python' },
    ecosystem: 'python',
    fileName,
    parseWarnings: warnings,
  };
}

export function parseRequirementsTxt(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('-')) continue;

      // Match patterns like: package==1.0.0, package>=1.0.0, package~=1.0.0, package
      const match = trimmed.match(/^([a-zA-Z0-9_.-]+)\s*([><=~!]+)?\s*([\d.a-zA-Z*]+)?/);
      if (match) {
        const name = match[1].toLowerCase();
        const version = match[3] || 'any';

        nodes.set(name, {
          name,
          version,
          isDirect: true,
          dependencies: [],
        });
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse requirements.txt: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'python' },
    ecosystem: 'python',
    fileName,
    parseWarnings: warnings,
  };
}
