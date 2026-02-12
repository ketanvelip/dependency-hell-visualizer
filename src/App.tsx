import { useState, useCallback } from 'react';
import type { DependencyGraph, HellMetrics } from './parsers/types';
import type { Ecosystem } from './parsers/types';
import { parseFile } from './parsers';
import { analyzeGraph } from './analyzers/scorer';
import { UploadZone } from './components/UploadZone';
import { ForceGraph } from './components/ForceGraph';
import { Dashboard } from './components/Dashboard';
import { SearchBar } from './components/SearchBar';
import { PackageDetail } from './components/PackageDetail';
import { Github, AlertCircle } from 'lucide-react';

interface AnalysisState {
  graph: DependencyGraph;
  metrics: HellMetrics;
  ecosystem: Ecosystem;
  fileName: string;
  warnings: string[];
}

function App() {
  const [analysis, setAnalysis] = useState<AnalysisState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const handleFileLoaded = useCallback((content: string, fileName: string) => {
    setIsLoading(true);
    setError(null);

    // Use setTimeout to let the UI update before heavy parsing
    setTimeout(() => {
      try {
        const result = parseFile(content, fileName);
        const metrics = analyzeGraph(result.graph);

        setAnalysis({
          graph: result.graph,
          metrics,
          ecosystem: result.ecosystem,
          fileName: result.fileName,
          warnings: result.parseWarnings,
        });
        setSearchTerm('');
        setSelectedNode(null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setIsLoading(false);
      }
    }, 50);
  }, []);

  const handleReset = useCallback(() => {
    setAnalysis(null);
    setError(null);
    setSearchTerm('');
    setSelectedNode(null);
  }, []);

  const handleNodeSelect = useCallback((name: string | null) => {
    setSelectedNode(name);
  }, []);

  return (
    <div className="min-h-screen bg-surface text-white">
      {!analysis ? (
        <>
          <UploadZone onFileLoaded={handleFileLoaded} isLoading={isLoading} />
          {error && (
            <div className="max-w-2xl mx-auto px-8 -mt-4">
              <div className="p-3 bg-hell-red/10 border border-hell-red/30 rounded-xl flex items-center gap-2 text-hell-red text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            </div>
          )}
          <footer className="fixed bottom-0 inset-x-0 p-4 text-center">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-gray-600 hover:text-gray-400 text-xs transition-colors"
            >
              <Github className="w-3.5 h-3.5" />
              Dependency Hell Visualizer
            </a>
          </footer>
        </>
      ) : (
        <div className="h-screen flex flex-col">
          {/* Top bar */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-surface-lighter bg-surface">
            <div className="flex items-center gap-2">
              <span className="text-lg">🔥</span>
              <span className="font-bold text-sm text-white">Dep Hell Viz</span>
            </div>
            <div className="flex-1 max-w-md">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                totalPackages={analysis.metrics.totalPackages}
              />
            </div>
            {analysis.warnings.length > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-hell-yellow/10 border border-hell-yellow/20 rounded-lg">
                <AlertCircle className="w-3.5 h-3.5 text-hell-yellow" />
                <span className="text-xs text-hell-yellow">
                  {analysis.warnings.length} warning{analysis.warnings.length > 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>

          {/* Main content */}
          <div className="flex-1 flex overflow-hidden">
            {/* Sidebar */}
            <div className="w-80 border-r border-surface-lighter overflow-hidden flex flex-col">
              <Dashboard
                metrics={analysis.metrics}
                ecosystem={analysis.ecosystem}
                fileName={analysis.fileName}
                onReset={handleReset}
              />
            </div>

            {/* Graph area */}
            <div className="flex-1 relative">
              <ForceGraph
                graph={analysis.graph}
                metrics={analysis.metrics}
                searchTerm={searchTerm}
                onNodeSelect={handleNodeSelect}
                selectedNode={selectedNode}
              />

              {/* Package detail panel */}
              {selectedNode && (
                <div className="absolute top-4 right-4 w-72 z-10">
                  <PackageDetail
                    packageName={selectedNode}
                    graph={analysis.graph}
                    onClose={() => setSelectedNode(null)}
                    onSelectPackage={handleNodeSelect}
                  />
                </div>
              )}

              {/* Legend */}
              <div className="absolute bottom-4 right-4 bg-surface-light/90 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center gap-4 text-xs text-gray-400">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-hell-green" />
                  Safe
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-hell-yellow" />
                  Warning
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-hell-orange" />
                  Danger
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-hell-red" />
                  Critical
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-white bg-transparent" />
                  Direct
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
