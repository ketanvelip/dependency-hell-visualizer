import { X, ArrowRight, ArrowLeft } from 'lucide-react';
import type { DependencyGraph } from '../parsers/types';
import { getDepthMap, getTransitiveCounts } from '../analyzers/metrics';

interface PackageDetailProps {
  packageName: string;
  graph: DependencyGraph;
  onClose: () => void;
  onSelectPackage: (name: string) => void;
}

export function PackageDetail({ packageName, graph, onClose, onSelectPackage }: PackageDetailProps) {
  const node = graph.nodes.get(packageName);
  if (!node) return null;

  const depthMap = getDepthMap(graph);
  const transitiveCounts = getTransitiveCounts(graph);
  const depth = depthMap.get(packageName) || 0;
  const transitiveCount = transitiveCounts.get(packageName) || 0;

  // Find who depends on this package (reverse deps)
  const dependedOnBy: string[] = [];
  for (const [name, n] of graph.nodes) {
    if (n.dependencies.includes(packageName) && name !== packageName) {
      dependedOnBy.push(name);
    }
  }

  return (
    <div className="bg-surface-light border border-surface-lighter rounded-xl p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-white truncate" title={packageName}>
            {packageName}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-gray-400 font-mono">{node.version}</span>
            {node.isDirect && (
              <span className="px-1.5 py-0.5 bg-hell-green/20 text-hell-green text-[10px] rounded-full font-medium">
                direct
              </span>
            )}
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-surface-lighter text-gray-500 hover:text-white transition-colors flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-surface rounded-lg p-2">
          <div className="text-gray-500">Depth</div>
          <div className="text-white font-medium">{depth}</div>
        </div>
        <div className="bg-surface rounded-lg p-2">
          <div className="text-gray-500">Transitive</div>
          <div className="text-white font-medium">{transitiveCount}</div>
        </div>
      </div>

      {/* Dependencies (outgoing) */}
      {node.dependencies.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <ArrowRight className="w-3 h-3 text-accent" />
            <span className="text-xs text-gray-400">
              Depends on ({node.dependencies.length})
            </span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-0.5">
            {node.dependencies.map((dep) => (
              <button
                key={dep}
                onClick={() => onSelectPackage(dep)}
                className="block w-full text-left px-2 py-1 rounded text-xs text-gray-300 hover:bg-surface-lighter hover:text-white truncate transition-colors"
              >
                {dep}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Depended on by (incoming) */}
      {dependedOnBy.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <ArrowLeft className="w-3 h-3 text-hell-yellow" />
            <span className="text-xs text-gray-400">
              Required by ({dependedOnBy.length})
            </span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-0.5">
            {dependedOnBy.map((dep) => (
              <button
                key={dep}
                onClick={() => onSelectPackage(dep)}
                className="block w-full text-left px-2 py-1 rounded text-xs text-gray-300 hover:bg-surface-lighter hover:text-white truncate transition-colors"
              >
                {dep}
              </button>
            ))}
          </div>
        </div>
      )}

      {node.dependencies.length === 0 && dependedOnBy.length === 0 && (
        <div className="text-xs text-gray-500 text-center py-2">
          No dependency relationships found
        </div>
      )}
    </div>
  );
}
