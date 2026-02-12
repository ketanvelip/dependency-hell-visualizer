import type { DependencyGraph, HellMetrics } from '../parsers/types';
import { detectCycles } from './cycle-detector';
import { findVersionConflicts, findDuplicates } from './conflict-finder';
import { calculateMaxDepth, getDepthDistribution, getHeavyHitters, getTransitiveCounts } from './metrics';

export function analyzeGraph(graph: DependencyGraph): HellMetrics {
  const cycles = detectCycles(graph);
  const conflicts = findVersionConflicts(graph);
  const duplicates = findDuplicates(graph);
  const maxDepth = calculateMaxDepth(graph);
  const depthDistribution = getDepthDistribution(graph);
  const heavyHitters = getHeavyHitters(graph);
  const transitiveCounts = getTransitiveCounts(graph);

  const totalPackages = graph.nodes.size;
  const directDeps = [...graph.nodes.values()].filter((n) => n.isDirect).length;
  const transitiveDeps = totalPackages - directDeps;
  const bloatRatio = directDeps > 0 ? transitiveDeps / directDeps : 0;

  // Calculate hell score (0-100, higher = worse)
  const hellScore = calculateHellScore({
    maxDepth,
    totalPackages,
    directDeps,
    transitiveDeps,
    cycleCount: cycles.length,
    conflictCount: conflicts.length,
    duplicateCount: duplicates.length,
    bloatRatio,
    heavyHitters,
    transitiveCounts,
  });

  return {
    hellScore,
    maxDepth,
    totalPackages,
    directDependencies: directDeps,
    transitiveDependencies: transitiveDeps,
    duplicatePackages: duplicates,
    circularDependencies: cycles,
    heavyHitters,
    versionConflicts: conflicts,
    bloatRatio,
    depthDistribution,
  };
}

interface ScoreInput {
  maxDepth: number;
  totalPackages: number;
  directDeps: number;
  transitiveDeps: number;
  cycleCount: number;
  conflictCount: number;
  duplicateCount: number;
  bloatRatio: number;
  heavyHitters: { transitiveCount: number }[];
  transitiveCounts: Map<string, number>;
}

function calculateHellScore(input: ScoreInput): number {
  let score = 0;

  // Depth penalty (0-20 points)
  // Depth > 3 starts adding points, > 10 is max
  score += Math.min(20, Math.max(0, (input.maxDepth - 3) * 3));

  // Cycle penalty (0-25 points) — cycles are very bad
  score += Math.min(25, input.cycleCount * 12);

  // Conflict penalty (0-15 points)
  score += Math.min(15, input.conflictCount * 5);

  // Duplicate penalty (0-10 points)
  score += Math.min(10, input.duplicateCount * 2);

  // Bloat penalty (0-15 points)
  // bloatRatio > 5 starts being concerning, > 20 is very bloated
  if (input.bloatRatio > 5) {
    score += Math.min(15, Math.floor((input.bloatRatio - 5) * 1.5));
  }

  // Heavy hitter concentration (0-15 points)
  // If top package pulls in > 30% of all packages
  if (input.heavyHitters.length > 0 && input.totalPackages > 0) {
    const topRatio = input.heavyHitters[0].transitiveCount / input.totalPackages;
    if (topRatio > 0.3) {
      score += Math.min(15, Math.floor(topRatio * 20));
    }
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

export function getHellLevel(score: number): 'safe' | 'warning' | 'danger' | 'critical' {
  if (score <= 20) return 'safe';
  if (score <= 45) return 'warning';
  if (score <= 70) return 'danger';
  return 'critical';
}

export function getHellLabel(score: number): string {
  if (score <= 20) return 'Paradise 🏝️';
  if (score <= 45) return 'Purgatory ⚠️';
  if (score <= 70) return 'Inferno 🔥';
  return 'Dependency Hell 💀';
}

export function getHellColor(score: number): string {
  if (score <= 20) return '#22c55e';
  if (score <= 45) return '#eab308';
  if (score <= 70) return '#f97316';
  return '#ef4444';
}
