import { Package, GitBranch, AlertTriangle, Layers, TrendingUp, RefreshCw } from 'lucide-react';
import type { HellMetrics } from '../parsers/types';
import type { Ecosystem } from '../parsers/types';
import { getHellLabel, getHellColor } from '../analyzers/scorer';
import { getEcosystemLabel, getEcosystemColor } from '../parsers/detect';

interface DashboardProps {
  metrics: HellMetrics;
  ecosystem: Ecosystem;
  fileName: string;
  onReset: () => void;
}

export function Dashboard({ metrics, ecosystem, fileName, onReset }: DashboardProps) {
  const hellColor = getHellColor(metrics.hellScore);
  const hellLabel = getHellLabel(metrics.hellScore);

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Analysis</h2>
          <div className="flex items-center gap-2 mt-1">
            <span
              className="px-2 py-0.5 rounded-full text-xs font-medium"
              style={{
                color: getEcosystemColor(ecosystem),
                backgroundColor: getEcosystemColor(ecosystem) + '20',
                borderColor: getEcosystemColor(ecosystem) + '40',
                borderWidth: 1,
              }}
            >
              {getEcosystemLabel(ecosystem)}
            </span>
            <span className="text-gray-500 text-xs truncate max-w-[120px]" title={fileName}>
              {fileName}
            </span>
          </div>
        </div>
        <button
          onClick={onReset}
          className="p-2 rounded-lg hover:bg-surface-lighter text-gray-400 hover:text-white transition-colors"
          title="Analyze another file"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Hell Score */}
      <div className="bg-surface-light rounded-xl p-4 text-center">
        <div className="text-sm text-gray-400 mb-2">Hell Score</div>
        <div className="relative w-24 h-24 mx-auto mb-2">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle
              cx="50" cy="50" r="42"
              fill="none"
              stroke="#1e293b"
              strokeWidth="8"
            />
            <circle
              cx="50" cy="50" r="42"
              fill="none"
              stroke={hellColor}
              strokeWidth="8"
              strokeDasharray={`${metrics.hellScore * 2.64} ${264 - metrics.hellScore * 2.64}`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-bold" style={{ color: hellColor }}>
              {metrics.hellScore}
            </span>
          </div>
        </div>
        <div className="text-sm font-medium" style={{ color: hellColor }}>
          {hellLabel}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatCard
          icon={<Package className="w-4 h-4" />}
          label="Total Packages"
          value={metrics.totalPackages}
          color="#818cf8"
        />
        <StatCard
          icon={<GitBranch className="w-4 h-4" />}
          label="Direct Deps"
          value={metrics.directDependencies}
          color="#22c55e"
        />
        <StatCard
          icon={<Layers className="w-4 h-4" />}
          label="Transitive"
          value={metrics.transitiveDependencies}
          color="#eab308"
        />
        <StatCard
          icon={<TrendingUp className="w-4 h-4" />}
          label="Max Depth"
          value={metrics.maxDepth}
          color="#f97316"
        />
      </div>

      {/* Bloat Ratio */}
      <div className="bg-surface-light rounded-xl p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-400">Bloat Ratio</span>
          <span className="text-sm font-mono font-medium text-white">
            {metrics.bloatRatio.toFixed(1)}x
          </span>
        </div>
        <div className="h-2 bg-surface-lighter rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, (metrics.bloatRatio / 20) * 100)}%`,
              backgroundColor: metrics.bloatRatio > 10 ? '#ef4444' : metrics.bloatRatio > 5 ? '#f97316' : '#22c55e',
            }}
          />
        </div>
        <div className="text-xs text-gray-500 mt-1">
          {metrics.directDependencies} direct → {metrics.transitiveDependencies} transitive
        </div>
      </div>

      {/* Circular Dependencies */}
      {metrics.circularDependencies.length > 0 && (
        <div className="bg-hell-red/10 border border-hell-red/20 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-hell-red" />
            <span className="text-sm font-medium text-hell-red">
              {metrics.circularDependencies.length} Circular Dep{metrics.circularDependencies.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-1">
            {metrics.circularDependencies.slice(0, 5).map((cycle, i) => (
              <div key={i} className="text-xs text-gray-400 font-mono truncate">
                {cycle.join(' → ')}
              </div>
            ))}
            {metrics.circularDependencies.length > 5 && (
              <div className="text-xs text-gray-500">
                +{metrics.circularDependencies.length - 5} more
              </div>
            )}
          </div>
        </div>
      )}

      {/* Version Conflicts */}
      {metrics.versionConflicts.length > 0 && (
        <div className="bg-hell-orange/10 border border-hell-orange/20 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-hell-orange" />
            <span className="text-sm font-medium text-hell-orange">
              {metrics.versionConflicts.length} Version Conflict{metrics.versionConflicts.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-2">
            {metrics.versionConflicts.slice(0, 5).map((conflict, i) => (
              <div key={i}>
                <div className="text-xs font-medium text-white">{conflict.name}</div>
                <div className="text-xs text-gray-500">
                  {conflict.requestedVersions.map((r) => `${r.version} (by ${r.by})`).join(', ')}
                </div>
              </div>
            ))}
            {metrics.versionConflicts.length > 5 && (
              <div className="text-xs text-gray-500">
                +{metrics.versionConflicts.length - 5} more
              </div>
            )}
          </div>
        </div>
      )}

      {/* Heavy Hitters */}
      {metrics.heavyHitters.length > 0 && (
        <div className="bg-surface-light rounded-xl p-3">
          <div className="text-sm font-medium text-white mb-2">Heavy Hitters</div>
          <div className="space-y-2">
            {metrics.heavyHitters.slice(0, 8).map((hitter, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-gray-300 truncate">{hitter.name}</div>
                  <div className="h-1.5 bg-surface-lighter rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{
                        width: `${Math.min(100, (hitter.transitiveCount / (metrics.heavyHitters[0]?.transitiveCount || 1)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-400 flex-shrink-0">
                  {hitter.transitiveCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Depth Distribution */}
      <div className="bg-surface-light rounded-xl p-3">
        <div className="text-sm font-medium text-white mb-2">Depth Distribution</div>
        <div className="flex items-end gap-1 h-16">
          {Object.entries(metrics.depthDistribution)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([depth, count]) => {
              const maxCount = Math.max(...Object.values(metrics.depthDistribution));
              const height = (count / maxCount) * 100;
              return (
                <div key={depth} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-accent/60 min-h-[2px]"
                    style={{ height: `${height}%` }}
                    title={`Depth ${depth}: ${count} packages`}
                  />
                  <span className="text-[9px] text-gray-500">{depth}</span>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="bg-surface-light rounded-xl p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <span style={{ color }}>{icon}</span>
        <span className="text-xs text-gray-400">{label}</span>
      </div>
      <div className="text-xl font-bold text-white">{value.toLocaleString()}</div>
    </div>
  );
}
