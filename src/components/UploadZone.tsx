import { useState, useCallback, useRef } from 'react';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { getSupportedFiles } from '../parsers';

interface UploadZoneProps {
  onFileLoaded: (content: string, fileName: string) => void;
  isLoading?: boolean;
}

export function UploadZone({ onFileLoaded, isLoading }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        if (content) {
          onFileLoaded(content, file.name);
        }
      };
      reader.onerror = () => {
        setError('Failed to read file. Please try again.');
      };
      reader.readAsText(file);
    },
    [onFileLoaded]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const supportedFiles = getSupportedFiles();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8">
      <div className="max-w-2xl w-full text-center">
        <h1 className="text-4xl font-bold text-white mb-2">
          Dependency Hell Visualizer
        </h1>
        <p className="text-gray-400 mb-8 text-lg">
          Drop your lock file to visualize your dependency tree and uncover hidden hell
        </p>

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleClick}
          className={`
            relative border-2 border-dashed rounded-2xl p-12 cursor-pointer
            transition-all duration-300 ease-out
            ${isDragging
              ? 'border-accent bg-accent/10 scale-[1.02]'
              : 'border-surface-lighter hover:border-accent/50 hover:bg-surface-light/50'
            }
            ${isLoading ? 'pointer-events-none opacity-60' : ''}
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleInputChange}
            accept=".json,.lock,.txt,.toml,.yaml,.yml,.gradle,.kts,.xml,.csproj,.sum,.mod"
          />

          <div className="flex flex-col items-center gap-4">
            {isLoading ? (
              <div className="w-16 h-16 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
            ) : (
              <div className={`p-4 rounded-2xl ${isDragging ? 'bg-accent/20' : 'bg-surface-light'}`}>
                <Upload className="w-10 h-10 text-accent" />
              </div>
            )}

            <div>
              <p className="text-white text-lg font-medium">
                {isLoading ? 'Analyzing dependencies...' : 'Drop your dependency file here'}
              </p>
              <p className="text-gray-500 text-sm mt-1">
                or click to browse
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-hell-red/10 border border-hell-red/30 rounded-xl flex items-center gap-2 text-hell-red text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-8">
          <p className="text-gray-500 text-sm mb-3">Supported ecosystems</p>
          <div className="flex flex-wrap justify-center gap-2">
            {[
              { name: 'Node.js', color: '#68a063' },
              { name: 'Python', color: '#3776ab' },
              { name: 'Rust', color: '#dea584' },
              { name: 'Go', color: '#00add8' },
              { name: 'Ruby', color: '#cc342d' },
              { name: 'Java', color: '#f89820' },
              { name: 'PHP', color: '#777bb4' },
              { name: '.NET', color: '#512bd4' },
            ].map(({ name, color }) => (
              <span
                key={name}
                className="px-3 py-1 rounded-full text-xs font-medium border"
                style={{ borderColor: color + '40', color, backgroundColor: color + '15' }}
              >
                {name}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-gray-600 text-xs">
            Supported files: {supportedFiles.slice(0, 8).join(', ')}
            {supportedFiles.length > 8 && ` +${supportedFiles.length - 8} more`}
          </p>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-gray-500 text-xs">
          <FileText className="w-3 h-3" />
          <span>All processing happens in your browser — files never leave your machine</span>
        </div>
      </div>
    </div>
  );
}
