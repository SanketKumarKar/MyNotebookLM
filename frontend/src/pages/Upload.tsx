import {
  FileText,
  Image,
  Upload as UploadIcon,
  CheckCircle2,
  AlertCircle,
  Zap,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { uploadFiles, listDocuments, DocumentItem } from "@/services/api";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

const ACCEPTED_TYPES =
  ".pdf,.pptx,.png,.jpg,.jpeg,.tiff,.bmp,.txt,.md";

export function Upload() {
  const { user } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) void loadDocuments();
  }, [user?.user_id]);

  async function loadDocuments() {
    try {
      const docs = await listDocuments();
      setDocuments(docs);
    } catch {
      setDocuments([]);
    }
  }

  const handleDrop = (accepted: File[]) => {
    setFiles((prev) => [...prev, ...accepted]);
    setError(null);
    setResult(null);
  };

  const handleRemove = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return;
    if (!user) return;

    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const res = await uploadFiles(files, user.user_id);
      setResult(res);
      setFiles([]);
      await loadDocuments();
    } catch (err: any) {
      setError(
        err.response?.data?.detail || err.message || "Upload failed"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel p-6 rounded-3xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <UploadIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-lg tracking-tight">Upload Materials</h2>
            <p className="text-xs text-slate-400">
              PDF · PPTX · Images (OCR) · TXT · MD
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Your documents are parsed, chunked, and indexed.{" "}
          {user?.is_pro
            ? "Pro: full Neo4j knowledge graph + semantic chunking on all documents."
            : "Basic: semantic chunking for up to 10 documents, then recursive chunking."}
        </p>
      </div>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose files to upload"
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) {
            handleDrop(Array.from(e.dataTransfer.files).filter((f) =>
              ACCEPTED_TYPES.includes("." + f.name.split(".").pop()?.toLowerCase() || "")
            ));
          }
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500",
          files.length > 0
            ? "border-violet-500/50 bg-violet-500/5"
            : "border-slate-700/50 hover:border-slate-500 hover:bg-slate-900/50"
        )}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
            <UploadIcon className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-sm font-medium text-slate-300">
            Click to upload or drag files here
          </p>
          <p className="text-xs text-slate-500">
            {ACCEPTED_TYPES} (up to 50MB each)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_TYPES}
            className="hidden"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              if (e.target.files) handleDrop(Array.from(e.target.files));
              e.currentTarget.value = "";
            }}
          />
        </div>
      </div>

      {/* Selected files */}
      {files.length > 0 && (
        <div className="glass-panel rounded-2xl p-4">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Selected files ({files.length})
          </h3>
          <div className="space-y-2">
            {files.map((f, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-700 bg-slate-900/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0">
                    {f.type.startsWith("image") ? (
                      <Image className="w-4 h-4 text-blue-400" />
                    ) : f.name.endsWith(".pdf") ? (
                      <FileText className="w-4 h-4 text-red-400" />
                    ) : f.name.endsWith(".pptx") ? (
                      <FileText className="w-4 h-4 text-orange-400" />
                    ) : (
                      <FileText className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-slate-200 truncate" title={f.name}>
                      {f.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {(f.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemove(i)}
                    className="text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={handleUpload}
            disabled={uploading}
            className="mt-4 w-full btn-primary text-center"
          >
            {uploading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-r-transparent rounded-full animate-spin" />
                <span className="ml-2">Processing...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                <span className="ml-2">Start Ingestion</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="glass-panel rounded-2xl p-6 border border-green-500/30">
          <div className="flex items-center gap-3 mb-3">
            <CheckCircle2 className="w-6 h-6 text-green-400" />
            <h3 className="font-semibold text-green-300">Ingestion complete</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatMini label="Files" value={result.files_processed} />
            <StatMini label="Chunks" value={result.chunks_created} />
            <StatMini
              label={result.tier === "pro" ? "Concepts" : "Concepts"}
              value={result.concepts_extracted}
              color="text-violet-400"
            />
            <StatMini
              label="Strategy"
              value={result.chunk_strategy || result.tier}
              color="text-blue-400"
            />
          </div>
          <p className="mt-4 text-sm text-slate-500">
            {result.graph_enabled
              ? "Neo4j knowledge graph updated with concepts and relationships."
              : "Vector + BM25 index updated (no graph)."}
          </p>
        </div>
      )}

      {error && (
        <div className="glass-panel rounded-2xl p-6 border border-red-500/30">
          <div className="flex items-center gap-3 mb-3">
            <AlertCircle className="w-6 h-6 text-red-400" />
            <h3 className="font-semibold text-red-300">Upload failed</h3>
          </div>
          <p className="text-sm text-red-200">{error}</p>
        </div>
      )}

      {/* Previously uploaded */}
      <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Previously uploaded
            </h3>
            <span className="text-xs text-slate-500">{documents.length} file(s)</span>
          </div>
          {documents.length > 0 ? <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500">
                  <th className="pb-3 font-medium">File</th>
                  <th className="pb-3 font-medium">Chunks</th>
                  <th className="pb-3 font-medium">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {documents.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 text-slate-200 truncate max-w-xs" title={d.filename}>
                      {d.filename}
                    </td>
                    <td className="py-3 text-slate-400 font-mono">{d.chunk_count}</td>
                    <td className="py-3 text-slate-500 text-xs">
                      {new Date(d.uploaded_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div> : (
            <p className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-6 text-center text-sm text-slate-500">
              No files uploaded yet. Choose files above to get started.
            </p>
          )}
      </div>
    </div>
  );
}

function StatMini({ label, value, color = "text-slate-400" }: { label: string; value: number | string; color?: string }) {
  return (
    <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-700/50">
      <div className={cn("text-xs font-semibold uppercase tracking-wider mb-1", color)}>
        {label}
      </div>
      <div className="text-xl font-bold text-slate-100">{value}</div>
    </div>
  );
}
