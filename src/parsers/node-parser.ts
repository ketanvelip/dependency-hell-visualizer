import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parsePackageLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lockFile = JSON.parse(content);
    const rootName = lockFile.name || 'root';
    const lockfileVersion = lockFile.lockfileVersion || 1;

    if (lockfileVersion >= 2 && lockFile.packages) {
      // npm v7+ lockfile format (v2/v3)
      const directDeps = new Set<string>();

      // Collect direct dependencies from root
      const rootPkg = lockFile.packages[''] || {};
      const allDirect = {
        ...rootPkg.dependencies,
        ...rootPkg.devDependencies,
        ...rootPkg.peerDependencies,
      };
      Object.keys(allDirect || {}).forEach((d) => directDeps.add(d));

      for (const [pkgPath, pkgData] of Object.entries(lockFile.packages)) {
        if (pkgPath === '') continue;
        const pkg = pkgData as Record<string, unknown>;
        const name = (pkg.name as string) || pkgPath.replace(/^node_modules\//, '').replace(/.*node_modules\//, '');
        const version = (pkg.version as string) || 'unknown';

        nodes.set(name, {
          name,
          version,
          isDirect: directDeps.has(name),
          dependencies: [],
        });

        const deps = {
          ...(pkg.dependencies as Record<string, string> || {}),
          ...(pkg.optionalDependencies as Record<string, string> || {}),
        };

        for (const [depName, depVersion] of Object.entries(deps)) {
          edges.push({ source: name, target: depName, versionConstraint: depVersion });
          const node = nodes.get(name);
          if (node && !node.dependencies.includes(depName)) {
            node.dependencies.push(depName);
          }
        }
      }
    } else if (lockFile.dependencies) {
      // npm v1 lockfile format
      const directDeps = new Set<string>();
      if (lockFile.dependencies) {
        Object.keys(lockFile.dependencies).forEach((d) => directDeps.add(d));
      }

      function walkDeps(deps: Record<string, unknown>, parentName?: string) {
        for (const [name, data] of Object.entries(deps)) {
          const pkg = data as Record<string, unknown>;
          const version = (pkg.version as string) || 'unknown';

          if (!nodes.has(name)) {
            nodes.set(name, {
              name,
              version,
              isDirect: directDeps.has(name),
              dependencies: [],
            });
          }

          if (parentName) {
            edges.push({ source: parentName, target: name, versionConstraint: version });
            const parentNode = nodes.get(parentName);
            if (parentNode && !parentNode.dependencies.includes(name)) {
              parentNode.dependencies.push(name);
            }
          }

          if (pkg.requires) {
            const requires = pkg.requires as Record<string, string>;
            for (const [reqName, reqVersion] of Object.entries(requires)) {
              edges.push({ source: name, target: reqName, versionConstraint: reqVersion });
              const node = nodes.get(name);
              if (node && !node.dependencies.includes(reqName)) {
                node.dependencies.push(reqName);
              }
            }
          }

          if (pkg.dependencies) {
            walkDeps(pkg.dependencies as Record<string, unknown>, name);
          }
        }
      }

      walkDeps(lockFile.dependencies);
    }

    // Add root node
    nodes.set(rootName, {
      name: rootName,
      version: lockFile.version || '0.0.0',
      isDirect: true,
      dependencies: [...nodes.values()].filter((n) => n.isDirect).map((n) => n.name),
    });

    for (const node of nodes.values()) {
      if (node.isDirect && node.name !== rootName) {
        edges.push({ source: rootName, target: node.name });
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse package-lock.json: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'nodejs', rootPackageName: 'root' },
    ecosystem: 'nodejs',
    fileName,
    parseWarnings: warnings,
  };
}

export function parseYarnLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    let currentPkg = '';
    let currentVersion = '';
    let inDependencies = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed === '' || trimmed.startsWith('#')) continue;

      // New package declaration (not indented)
      if (!line.startsWith(' ') && !line.startsWith('\t') && trimmed.endsWith(':')) {
        const pkgSpec = trimmed.slice(0, -1);
        // Extract package name from spec like "package@^1.0.0"
        const atIdx = pkgSpec.lastIndexOf('@');
        if (atIdx > 0) {
          currentPkg = pkgSpec.substring(0, atIdx).replace(/"/g, '');
        } else {
          currentPkg = pkgSpec.replace(/"/g, '').split(',')[0].trim();
        }
        inDependencies = false;
        currentVersion = '';
        continue;
      }

      if (currentPkg) {
        // Version line
        const versionMatch = trimmed.match(/^version\s+"?([^"]+)"?/);
        if (versionMatch) {
          currentVersion = versionMatch[1];
          if (!nodes.has(currentPkg)) {
            nodes.set(currentPkg, {
              name: currentPkg,
              version: currentVersion,
              isDirect: false,
              dependencies: [],
            });
          }
          continue;
        }

        if (trimmed === 'dependencies:') {
          inDependencies = true;
          continue;
        }

        if (inDependencies && line.match(/^\s{4}\S/)) {
          const depMatch = trimmed.match(/^"?([^"\s]+)"?\s+"?([^"]+)"?/);
          if (depMatch) {
            const depName = depMatch[1];
            const depVersion = depMatch[2];
            edges.push({ source: currentPkg, target: depName, versionConstraint: depVersion });
            const node = nodes.get(currentPkg);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            }
          }
          continue;
        }

        if (inDependencies && !line.match(/^\s{4}/)) {
          inDependencies = false;
        }
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse yarn.lock: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'nodejs' },
    ecosystem: 'nodejs',
    fileName,
    parseWarnings: warnings,
  };
}

export function parsePnpmLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    let inPackages = false;
    let currentPkg = '';
    let inDeps = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === 'packages:') {
        inPackages = true;
        continue;
      }

      if (inPackages) {
        // Package entry like "  /package-name@1.0.0:" or "  package-name@1.0.0:"
        const pkgMatch = trimmed.match(/^[/'"]?([^@\s]+)@([^:'"]+)/);
        if (pkgMatch && !line.startsWith('      ')) {
          currentPkg = pkgMatch[1].replace(/^\//, '');
          const version = pkgMatch[2].replace(/['":]/g, '');
          nodes.set(currentPkg, {
            name: currentPkg,
            version,
            isDirect: false,
            dependencies: [],
          });
          inDeps = false;
          continue;
        }

        if (trimmed === 'dependencies:') {
          inDeps = true;
          continue;
        }

        if (inDeps && currentPkg && line.match(/^\s{6,}/)) {
          const depMatch = trimmed.match(/^([^:]+):\s*(.+)/);
          if (depMatch) {
            const depName = depMatch[1].replace(/['"]/g, '');
            const depVersion = depMatch[2].replace(/['"]/g, '');
            edges.push({ source: currentPkg, target: depName, versionConstraint: depVersion });
            const node = nodes.get(currentPkg);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            }
          }
        }

        if (!line.startsWith('      ') && inDeps) {
          inDeps = false;
        }
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse pnpm-lock.yaml: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'nodejs' },
    ecosystem: 'nodejs',
    fileName,
    parseWarnings: warnings,
  };
}
