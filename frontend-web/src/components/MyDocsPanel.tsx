import { useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { deleteDocument, uploadDocument, type DocumentDetails } from '../services/api';

interface MyDocsPanelProps {
  open: boolean;
  docs: DocumentDetails[];
  inactiveNames: string[];
  loading: boolean;
  loadError: string;
  status: string;
  onRetry: () => void;
  onClose: () => void;
  onSelectionChange: (inactiveNames: string[]) => void;
  onUpload: (document: DocumentDetails) => void;
  onDelete: (filename: string) => void;
}

function formatFileSize(bytes: number | null) {
  if (bytes === null) return 'Size unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function requestError(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
}

export default function MyDocsPanel({
  open, docs, inactiveNames, loading, loadError, status, onRetry, onClose, onSelectionChange, onUpload, onDelete,
}: MyDocsPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const operation = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const busy = uploading || deleting !== null;
  const activeCount = docs.filter(({ filename }) => !inactiveNames.includes(filename)).length;

  async function upload(file?: File) {
    if (!file || operation.current || loading || loadError) return;
    if (fileInput.current) fileInput.current.value = '';
    if (docs.some(({ filename }) => filename === file.name)) {
      setError('A document with that filename already exists. Rename the file or delete the existing document first.');
      return;
    }
    operation.current = true;
    setUploading(true);
    setError('');
    try {
      const result = await uploadDocument(file);
      onUpload({ filename: result.filename, size_bytes: file.size, chunks: result.chunks_stored });
    } catch (error) {
      setError(requestError(error, 'Unable to upload the document.'));
    } finally {
      operation.current = false;
      setUploading(false);
    }
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    if (!loading) void upload(event.dataTransfer.files[0]);
  }

  async function remove(filename: string) {
    if (operation.current || !window.confirm(`Delete "${filename}" from My Docs?`)) return;
    operation.current = true;
    setDeleting(filename);
    setError('');
    try {
      await deleteDocument(filename);
      onDelete(filename);
    } catch (error) {
      setError(requestError(error, 'Unable to delete the document.'));
    } finally {
      operation.current = false;
      setDeleting(null);
    }
  }

  return (
    <aside
      id="my-docs-panel"
      aria-labelledby="my-docs-heading"
      className={`${open ? 'flex' : 'hidden'} absolute inset-y-0 right-0 z-20 w-full max-w-[22rem] flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0d0f1b] lg:relative lg:z-auto lg:w-[21rem] lg:shrink-0 lg:shadow-none`}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-indigo-500" aria-hidden="true">folder_open</span>
          <h2 id="my-docs-heading" className="font-bold">My Docs</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Collapse My Docs" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chevron_right</span>
        </button>
      </div>

      <div className="space-y-4 p-4">
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.bmp,.tiff,.webp"
          onChange={(event) => void upload(event.target.files?.[0])}
        />
        <button
          type="button"
          disabled={busy || loading || Boolean(loadError)}
          onClick={() => fileInput.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={`w-full rounded-2xl border-2 border-dashed p-4 text-center text-sm hover:border-indigo-500 disabled:opacity-60 ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950' : 'border-slate-200 dark:border-slate-700'}`}
        >
          <span className="material-symbols-outlined mb-1 block text-indigo-500" aria-hidden="true">cloud_upload</span>
          <span className="block font-semibold">{uploading ? 'Indexing document…' : 'Upload or drop a file'}</span>
          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">PDF, DOCX, TXT, Markdown, or image</span>
        </button>

        {loading && <p role="status" className="text-sm text-slate-500">Loading documents…</p>}
        {(error || loadError) && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
            {error || loadError}
            {loadError && <button type="button" onClick={onRetry} disabled={busy || loading} className="ml-2 font-semibold underline">Retry</button>}
          </p>
        )}
        {status && <p className="text-xs text-slate-600 dark:text-slate-300">{status}</p>}

        {docs.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">{activeCount} of {docs.length} active</span>
              <div className="flex gap-2 text-indigo-700 dark:text-indigo-300">
                <button type="button" onClick={() => onSelectionChange([])} disabled={activeCount === docs.length} className="hover:underline disabled:opacity-40">Select all</button>
                <button type="button" onClick={() => onSelectionChange(docs.map((doc) => doc.filename))} disabled={activeCount === 0} className="hover:underline disabled:opacity-40">Deselect all</button>
              </div>
            </div>
            <ul className="space-y-2">
              {docs.map(({ filename, size_bytes, chunks }) => {
                const active = !inactiveNames.includes(filename);
                return (
                  <li key={filename} className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => onSelectionChange(active ? [...inactiveNames, filename] : inactiveNames.filter((name) => name !== filename))}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" title={filename}>{filename}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {formatFileSize(size_bytes)} · {chunks === null ? 'Chunk count unavailable' : `${chunks} ${chunks === 1 ? 'chunk' : 'chunks'}`}
                        </span>
                        <span className="block text-xs text-slate-600 dark:text-slate-300">{active ? 'Active in RAG' : 'Inactive'}</span>
                      </span>
                    </label>
                    <button type="button" disabled={busy} onClick={() => void remove(filename)} aria-label={`Delete ${filename}`} className="shrink-0 rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/50">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{deleting === filename ? 'hourglass_top' : 'delete'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Link to="/documents" className="inline-block text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">Open document library</Link>
      </div>
    </aside>
  );
}
