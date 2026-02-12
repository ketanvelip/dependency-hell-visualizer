import type { DependencyNode, DependencyEdge, ParseResult } from './types';

export function parseGradle(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    // Match dependency declarations in various Gradle formats:
    // implementation 'group:artifact:version'
    // implementation("group:artifact:version")
    // api 'group:artifact:version'
    // compile 'group:artifact:version'
    // testImplementation 'group:artifact:version'
    const depRegex = /(?:implementation|api|compile|runtime|testImplementation|testCompile|classpath|annotationProcessor|kapt)\s*[("']([^"'()]+:[^"'()]+:[^"'()]+)[)"']/g;

    let match;
    while ((match = depRegex.exec(content)) !== null) {
      const parts = match[1].split(':');
      if (parts.length >= 3) {
        const group = parts[0];
        const artifact = parts[1];
        const version = parts[2];
        const name = `${group}:${artifact}`;

        nodes.set(name, {
          name,
          version,
          isDirect: true,
          dependencies: [],
        });
      }
    }

    // Also match Kotlin DSL format: implementation("group:artifact:version")
    const kotlinDslRegex = /(?:implementation|api|compile|runtime|testImplementation|testCompile|classpath|annotationProcessor|kapt)\s*\(\s*"([^"]+:[^"]+:[^"]+)"\s*\)/g;
    while ((match = kotlinDslRegex.exec(content)) !== null) {
      const parts = match[1].split(':');
      if (parts.length >= 3) {
        const group = parts[0];
        const artifact = parts[1];
        const version = parts[2];
        const name = `${group}:${artifact}`;

        if (!nodes.has(name)) {
          nodes.set(name, {
            name,
            version,
            isDirect: true,
            dependencies: [],
          });
        }
      }
    }

    if (nodes.size === 0) {
      warnings.push('No dependencies found. Ensure the file contains standard Gradle dependency declarations.');
    } else {
      warnings.push('Gradle build files only show direct dependencies. Transitive dependencies require gradle dependencies --scan output.');
    }
  } catch (e) {
    warnings.push(`Failed to parse Gradle file: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'java-gradle' },
    ecosystem: 'java-gradle',
    fileName,
    parseWarnings: warnings,
  };
}

export function parseMaven(content: string, fileName: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];

  try {
    // Extract properties for variable resolution
    const properties: Record<string, string> = {};
    const propsRegex = /<properties>([\s\S]*?)<\/properties>/g;
    let propsMatch;
    while ((propsMatch = propsRegex.exec(content)) !== null) {
      const propRegex = /<([^>]+)>([^<]+)<\/[^>]+>/g;
      let propMatch;
      while ((propMatch = propRegex.exec(propsMatch[1])) !== null) {
        properties[propMatch[1]] = propMatch[2];
      }
    }

    // Extract dependencies
    const depRegex = /<dependency>\s*([\s\S]*?)\s*<\/dependency>/g;
    let match;

    while ((match = depRegex.exec(content)) !== null) {
      const depBlock = match[1];
      const groupMatch = depBlock.match(/<groupId>([^<]+)<\/groupId>/);
      const artifactMatch = depBlock.match(/<artifactId>([^<]+)<\/artifactId>/);
      const versionMatch = depBlock.match(/<version>([^<]+)<\/version>/);
      const scopeMatch = depBlock.match(/<scope>([^<]+)<\/scope>/);

      if (groupMatch && artifactMatch) {
        const group = groupMatch[1];
        const artifact = artifactMatch[1];
        let version = versionMatch ? versionMatch[1] : 'managed';
        const scope = scopeMatch ? scopeMatch[1] : 'compile';

        // Resolve property references like ${some.version}
        const propRef = version.match(/\$\{([^}]+)\}/);
        if (propRef && properties[propRef[1]]) {
          version = properties[propRef[1]];
        }

        const name = `${group}:${artifact}`;
        nodes.set(name, {
          name,
          version,
          isDirect: true,
          dependencies: [],
        });

        // Store scope info in version constraint
        if (scope !== 'compile') {
          const edge = edges.find(e => e.source === name);
          if (edge) edge.versionConstraint = `${version} (${scope})`;
        }
      }
    }

    if (nodes.size === 0) {
      warnings.push('No dependencies found in pom.xml');
    } else {
      warnings.push('pom.xml only shows direct dependencies. Transitive dependencies require mvn dependency:tree output.');
    }
  } catch (e) {
    warnings.push(`Failed to parse pom.xml: ${(e as Error).message}`);
  }

  return {
    graph: { nodes, edges, ecosystem: 'java-maven' },
    ecosystem: 'java-maven',
    fileName,
    parseWarnings: warnings,
  };
}
