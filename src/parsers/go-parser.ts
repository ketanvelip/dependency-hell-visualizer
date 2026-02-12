import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseGoSum(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lines = content.split('\n');
    const seen = new Set<string>();

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // go.sum format: module version hash
      // e.g., github.com/pkg/errors v0.9.1 h1:abc123=
      const match = trimmed.match(/^(\S+)\s+(v\S+?)(?:\/go\.mod)?\s+h1:/);
      if (match) {
        const name = match[1];
        const version = match[2];
        const key = `${name}@${version}`;

        if (!seen.has(key)) {
          seen.add(key);
          nodes.set(name, {
            name,
            version,
            isDirect: false,
            dependencies: [],
          });
        }
      }
    }

    // go.sum doesn't encode dependency relationships, only checksums
    // All packages appear as flat list
    if (nodes.size > 0) {
      warnings.push('go.sum only contains checksums, not dependency relationships. Upload go.mod for better analysis.');
    }
  } catch (e) {
    warnings.push(`Failed to parse go.sum: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'go' },
    ecosystem: 'go',
    fileName,
    parseWarnings: warnings,
  };
}

export function parseGoMod(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  let moduleName = '';

  try {
    const lines = content.split('\n');
    let inRequire = false;
    let inReplace = false;
    const indirectDeps = new Set<string>();

    for (const line of lines) {
      const trimmed = line.trim();

      // Module declaration
      const moduleMatch = trimmed.match(/^module\s+(\S+)/);
      if (moduleMatch) {
        moduleName = moduleMatch[1];
        continue;
      }

      // Start of require block
      if (trimmed === 'require (') {
        inRequire = true;
        inReplace = false;
        continue;
      }

      if (trimmed === 'replace (') {
        inReplace = true;
        inRequire = false;
        continue;
      }

      if (trimmed === ')') {
        inRequire = false;
        void inReplace;
        inReplace = false;
        continue;
      }

      // Single-line require
      const singleRequire = trimmed.match(/^require\s+(\S+)\s+(v\S+)/);
      if (singleRequire) {
        const name = singleRequire[1];
        const version = singleRequire[2];
        const isIndirect = trimmed.includes('// indirect');

        nodes.set(name, {
          name,
          version,
          isDirect: !isIndirect,
          dependencies: [],
        });

        if (isIndirect) indirectDeps.add(name);
        if (moduleName) {
          edges.push({ source: moduleName, target: name, versionConstraint: version });
        }
        continue;
      }

      // Inside require block
      if (inRequire) {
        const reqMatch = trimmed.match(/^(\S+)\s+(v\S+)/);
        if (reqMatch) {
          const name = reqMatch[1];
          const version = reqMatch[2];
          const isIndirect = trimmed.includes('// indirect');

          nodes.set(name, {
            name,
            version,
            isDirect: !isIndirect,
            dependencies: [],
          });

          if (isIndirect) indirectDeps.add(name);
          if (moduleName) {
            edges.push({ source: moduleName, target: name, versionConstraint: version });
          }
        }
      }
    }

    // Add root module node
    if (moduleName) {
      const directDeps = [...nodes.values()].filter(n => n.isDirect).map(n => n.name);
      nodes.set(moduleName, {
        name: moduleName,
        version: '0.0.0',
        isDirect: true,
        dependencies: directDeps,
      });
    }
  } catch (e) {
    warnings.push(`Failed to parse go.mod: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'go', rootPackageName: moduleName || undefined },
    ecosystem: 'go',
    fileName,
    parseWarnings: warnings,
  };
}
