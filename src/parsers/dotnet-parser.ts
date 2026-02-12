import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseNugetLock(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    const lockFile = JSON.parse(content);

    // NuGet packages.lock.json has a "dependencies" key with target frameworks
    const dependencies = lockFile.dependencies;
    if (!dependencies) {
      warnings.push('No dependencies found in packages.lock.json');
      return {
        graph: { nodes, edges, ecosystem: 'dotnet' },
        ecosystem: 'dotnet',
        fileName,
        parseWarnings: warnings,
      };
    }

    // Process each target framework
    for (const [, frameworkDeps] of Object.entries(dependencies)) {
      const deps = frameworkDeps as Record<string, Record<string, unknown>>;
      for (const [name, data] of Object.entries(deps)) {
        const resolved = (data.resolved as string) || 'unknown';
        const type = data.type as string;

        nodes.set(name, {
          name,
          version: resolved,
          isDirect: type === 'Direct',
          dependencies: [],
        });

        const depDeps = data.dependencies as Record<string, string> | undefined;
        if (depDeps) {
          for (const [depName, depVersion] of Object.entries(depDeps)) {
            edges.push({ source: name, target: depName, versionConstraint: depVersion });
            const node = nodes.get(name);
            if (node && !node.dependencies.includes(depName)) {
              node.dependencies.push(depName);
            }
          }
        }
      }
    }
  } catch (e) {
    warnings.push(`Failed to parse packages.lock.json: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'dotnet' },
    ecosystem: 'dotnet',
    fileName,
    parseWarnings: warnings,
  };
}

export function parseCsproj(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    // Simple XML parsing for PackageReference elements
    const packageRefRegex = /<PackageReference\s+Include="([^"]+)"\s+Version="([^"]+)"/g;
    let match;

    while ((match = packageRefRegex.exec(content)) !== null) {
      const name = match[1];
      const version = match[2];

      nodes.set(name, {
        name,
        version,
        isDirect: true,
        dependencies: [],
      });
    }

    // Also match self-closing tags with different attribute order
    const altRegex = /<PackageReference\s+Version="([^"]+)"\s+Include="([^"]+)"/g;
    while ((match = altRegex.exec(content)) !== null) {
      const version = match[1];
      const name = match[2];

      if (!nodes.has(name)) {
        nodes.set(name, {
          name,
          version,
          isDirect: true,
          dependencies: [],
        });
      }
    }

    if (nodes.size === 0) {
      warnings.push('No PackageReference elements found in .csproj file');
    }
  } catch (e) {
    warnings.push(`Failed to parse .csproj: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'dotnet' },
    ecosystem: 'dotnet',
    fileName,
    parseWarnings: warnings,
  };
}
