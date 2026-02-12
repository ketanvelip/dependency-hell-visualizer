# Dependency Hell Visualizer

An interactive, browser-based tool that visualizes your project's dependency tree and surfaces "dependency hell" indicators — deep nesting, circular dependencies, version conflicts, and bloat.

**All processing happens client-side. Your files never leave your browser.**

## Screenshots

![Upload Screen](screenshots/screen_1.png)
*Drop any supported lock file to get started*

![Analysis Dashboard](screenshots/screen_2.png)
*Interactive force graph with Hell Score dashboard, cycle detection, version conflicts, and bloat analysis*

## Supported Ecosystems

| Ecosystem | Supported Files |
|---|---|
| **Node.js** | `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` |
| **Python** | `poetry.lock`, `Pipfile.lock`, `requirements.txt` |
| **Rust** | `Cargo.lock` |
| **Go** | `go.mod`, `go.sum` |
| **Ruby** | `Gemfile.lock` |
| **Java** | `build.gradle`, `build.gradle.kts`, `pom.xml` |
| **PHP** | `composer.lock` |
| **.NET** | `packages.lock.json`, `*.csproj` |

## Features

- **Drag & drop** any supported lock/dependency file
- **Interactive force-directed graph** with zoom, pan, and drag
- **Hell Score** (0-100) — overall dependency health rating
- **Cycle detection** — find circular dependencies
- **Version conflict detection** — spot incompatible version requests
- **Heavy hitter analysis** — packages that pull in the most transitive deps
- **Bloat ratio** — direct vs transitive dependency comparison
- **Search & highlight** — find any package in the graph
- **Click-to-inspect** — view package details, deps, and reverse deps

## Getting Started

```bash
npm install
npm run dev
```

## Tech Stack

- React + TypeScript + Vite
- D3.js (force-directed graph)
- TailwindCSS v4
- Lucide React (icons)

## License

MIT
