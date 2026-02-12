import * as d3 from 'd3';

export interface DependencyNode {
  name: string;
  version: string;
  isDirect: boolean;
  dependencies: string[]; // names of dependencies
}

export interface DependencyEdge {
  source: string; // package name
  target: string; // package name
  versionConstraint?: string;
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: DependencyEdge[];
  ecosystem: Ecosystem;
  rootPackageName?: string;
}

export type Ecosystem =
  | 'nodejs'
  | 'python'
  | 'rust'
  | 'go'
  | 'ruby'
  | 'java-gradle'
  | 'java-maven'
  | 'php'
  | 'dotnet';

export interface ParseResult {
  graph: DependencyGraph;
  ecosystem: Ecosystem;
  fileName: string;
  parseWarnings: string[];
}

export interface Parser {
  ecosystem: Ecosystem;
  supportedFiles: string[];
  parse(content: string, fileName: string): ParseResult;
}

export interface HellMetrics {
  hellScore: number; // 0-100, higher = worse
  maxDepth: number;
  totalPackages: number;
  directDependencies: number;
  transitiveDependencies: number;
  duplicatePackages: DuplicateInfo[];
  circularDependencies: string[][];
  heavyHitters: HeavyHitter[];
  versionConflicts: VersionConflict[];
  bloatRatio: number; // transitive / direct
  depthDistribution: Record<number, number>; // depth -> count
}

export interface DuplicateInfo {
  name: string;
  versions: string[];
}

export interface HeavyHitter {
  name: string;
  transitiveCount: number;
  depth: number;
}

export interface VersionConflict {
  name: string;
  requestedVersions: { by: string; version: string }[];
}

export interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  version: string;
  isDirect: boolean;
  transitiveCount: number;
  depth: number;
  isCircular: boolean;
  isConflict: boolean;
  hellLevel: 'safe' | 'warning' | 'danger' | 'critical';
}

export interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}
