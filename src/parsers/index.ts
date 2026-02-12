import type { ParseResult } from './types';
import { detectEcosystem } from './detect';
import { parsePackageLock, parseYarnLock, parsePnpmLock } from './node-parser';
import { parsePoetryLock, parsePipfileLock, parseRequirementsTxt } from './python-parser';
import { parseCargoLock } from './rust-parser';
import { parseGoSum, parseGoMod } from './go-parser';
import { parseGemfileLock } from './ruby-parser';
import { parseComposerLock } from './php-parser';
import { parseNugetLock, parseCsproj } from './dotnet-parser';
import { parseGradle, parseMaven } from './java-parser';

type ParserFn = (content: string, fileName: string) => ParseResult;

const PARSERS: Record<string, ParserFn> = {
  'npm-lock': parsePackageLock,
  'yarn-lock': parseYarnLock,
  'pnpm-lock': parsePnpmLock,
  'poetry-lock': parsePoetryLock,
  'pipfile-lock': parsePipfileLock,
  'requirements-txt': parseRequirementsTxt,
  'cargo-lock': parseCargoLock,
  'go-sum': parseGoSum,
  'go-mod': parseGoMod,
  'gemfile-lock': parseGemfileLock,
  'composer-lock': parseComposerLock,
  'nuget-lock': parseNugetLock,
  'csproj': parseCsproj,
  'gradle': parseGradle,
  'maven': parseMaven,
};

export function parseFile(content: string, fileName: string): ParseResult {
  const detection = detectEcosystem(fileName);

  if (!detection) {
    throw new Error(
      `Unsupported file: "${fileName}". Supported files: package-lock.json, yarn.lock, pnpm-lock.yaml, poetry.lock, Pipfile.lock, requirements.txt, Cargo.lock, go.sum, go.mod, Gemfile.lock, composer.lock, packages.lock.json, *.csproj, *.gradle, *.gradle.kts, pom.xml`
    );
  }

  const parser = PARSERS[detection.parserKey];
  if (!parser) {
    throw new Error(`No parser found for "${detection.parserKey}"`);
  }

  return parser(content, fileName);
}

export { detectEcosystem, getSupportedFiles, getEcosystemLabel, getEcosystemColor } from './detect';
export type { ParseResult, DependencyGraph, DependencyNode, DependencyEdge, Ecosystem, HellMetrics, GraphNode, GraphLink } from './types';
