import type { Ecosystem } from './types';

interface DetectionResult {
  ecosystem: Ecosystem;
  parserKey: string;
}

const FILE_MAP: Record<string, DetectionResult> = {
  'package-lock.json': { ecosystem: 'nodejs', parserKey: 'npm-lock' },
  'yarn.lock': { ecosystem: 'nodejs', parserKey: 'yarn-lock' },
  'pnpm-lock.yaml': { ecosystem: 'nodejs', parserKey: 'pnpm-lock' },
  'poetry.lock': { ecosystem: 'python', parserKey: 'poetry-lock' },
  'Pipfile.lock': { ecosystem: 'python', parserKey: 'pipfile-lock' },
  'requirements.txt': { ecosystem: 'python', parserKey: 'requirements-txt' },
  'Cargo.lock': { ecosystem: 'rust', parserKey: 'cargo-lock' },
  'go.sum': { ecosystem: 'go', parserKey: 'go-sum' },
  'go.mod': { ecosystem: 'go', parserKey: 'go-mod' },
  'Gemfile.lock': { ecosystem: 'ruby', parserKey: 'gemfile-lock' },
  'composer.lock': { ecosystem: 'php', parserKey: 'composer-lock' },
  'packages.lock.json': { ecosystem: 'dotnet', parserKey: 'nuget-lock' },
};

export function detectEcosystem(fileName: string): DetectionResult | null {
  const baseName = fileName.split('/').pop() || fileName;

  if (FILE_MAP[baseName]) {
    return FILE_MAP[baseName];
  }

  // Check for gradle files
  if (baseName.endsWith('.gradle') || baseName.endsWith('.gradle.kts')) {
    return { ecosystem: 'java-gradle', parserKey: 'gradle' };
  }

  // Check for Maven pom.xml
  if (baseName === 'pom.xml') {
    return { ecosystem: 'java-maven', parserKey: 'maven' };
  }

  // Check for .csproj files
  if (baseName.endsWith('.csproj')) {
    return { ecosystem: 'dotnet', parserKey: 'csproj' };
  }

  return null;
}

export function getSupportedFiles(): string[] {
  return [
    ...Object.keys(FILE_MAP),
    '*.gradle',
    '*.gradle.kts',
    'pom.xml',
    '*.csproj',
  ];
}

export function getEcosystemLabel(ecosystem: Ecosystem): string {
  const labels: Record<Ecosystem, string> = {
    nodejs: 'Node.js',
    python: 'Python',
    rust: 'Rust',
    go: 'Go',
    ruby: 'Ruby',
    'java-gradle': 'Java (Gradle)',
    'java-maven': 'Java (Maven)',
    php: 'PHP',
    dotnet: '.NET',
  };
  return labels[ecosystem];
}

export function getEcosystemColor(ecosystem: Ecosystem): string {
  const colors: Record<Ecosystem, string> = {
    nodejs: '#68a063',
    python: '#3776ab',
    rust: '#dea584',
    go: '#00add8',
    ruby: '#cc342d',
    'java-gradle': '#f89820',
    'java-maven': '#c71a36',
    php: '#777bb4',
    dotnet: '#512bd4',
  };
  return colors[ecosystem];
}
