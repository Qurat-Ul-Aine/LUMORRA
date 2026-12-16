import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import { saveMediaLibrary } from '@/src/api/admin/contentFinanceApi';
import { SoftPill } from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog } from '@/src/components/admin/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/src/components/ui/sheet';
import { cn } from '@/src/lib/utils';
import { MediaAsset } from '@/src/types/admin';

const FOLDERS: ('All' | MediaAsset['folder'])[] = [
  'All',
  'Hero & Editorial',
  'Products',
  'Banners',
  'Blog',
];

interface MediaLibraryTabProps {
  media: MediaAsset[];
  onMediaChange: (next: MediaAsset[]) => void;
}

export function MediaLibraryTab({ media, onMediaChange }: MediaLibraryTabProps) {
  const [folder, setFolder] = useState<'All' | MediaAsset['folder']>('All');
  const [query, setQuery] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [inspectAsset, setInspectAsset] = useState<MediaAsset | null>(null);
  const [altDraft, setAltDraft] = useState('');
  const [folderDraft, setFolderDraft] = useState<MediaAsset['folder']>('Products');
  const [replaceUrlDraft, setReplaceUrlDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaAsset | null>(null);

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = { All: media.length };
    for (const f of FOLDERS) {
      if (f !== 'All') {
        map[f] = media.filter((m) => m.folder === f).length;
      }
    }
    return map;
  }, [media]);

  const filteredMedia = useMemo(() => {
    const q = query.trim().toLowerCase();
    return media.filter((m) => {
      if (folder !== 'All' && m.folder !== folder) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.alt || '').toLowerCase().includes(q) ||
        m.usedIn.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [media, folder, query]);

  const openDetailDrawer = (asset: MediaAsset) => {
    setInspectAsset(asset);
    setAltDraft(asset.alt || '');
    setFolderDraft(asset.folder);
    setReplaceUrlDraft(asset.url);
  };

  const handleFilesUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) {
      toast.error('Please choose image files (WebP, PNG, or JPEG)');
      return;
    }

    const targetFolder: MediaAsset['folder'] = folder === 'All' ? 'Products' : folder;
    const created: MediaAsset[] = [];

    for (const file of files) {
      const objectUrl = URL.createObjectURL(file);
      const dims = await new Promise<string>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(`${img.naturalWidth} × ${img.naturalHeight}`);
        img.onerror = () => resolve('1200 × 1200');
        img.src = objectUrl;
      });
      const ext = file.name.split('.').pop()?.toUpperCase();
      const format: MediaAsset['format'] =
        ext === 'PNG' ? 'PNG' : ext === 'JPG' || ext === 'JPEG' ? 'JPEG' : 'WebP';

      created.push({
        id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        url: objectUrl,
        alt: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '),
        folder: targetFolder,
        dimensions: dims,
        sizeKb: Math.max(12, Math.round(file.size / 1024)),
        format,
        optimizedSavingsPct: 34,
        usedIn: [],
        uploadedAt: new Date().toISOString().slice(0, 10),
      });
    }

    const next = await saveMediaLibrary([...created, ...media]);
    onMediaChange(next);
    if (created[0]) openDetailDrawer(created[0]);
    toast.success(`Uploaded ${created.length} ${created.length === 1 ? 'asset' : 'assets'} to ${targetFolder}`);
  };

  const handleCopyUrl = async (asset: MediaAsset) => {
    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      toast.success('Asset URL copied');
      setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 1500);
    } catch {
      toast.error('Unable to copy URL in this browser');
    }
  };

  const handleSaveAssetDetails = async () => {
    if (!inspectAsset) return;
    const updated: MediaAsset = {
      ...inspectAsset,
      alt: altDraft.trim(),
      folder: folderDraft,
      url: replaceUrlDraft.trim() || inspectAsset.url,
    };
    const next = await saveMediaLibrary(
      media.map((m) => (m.id === updated.id ? updated : m))
    );
    onMediaChange(next);
    setInspectAsset(updated);
    toast.success('Asset metadata saved');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Folders Sidebar */}
      <aside className="lg:col-span-3 rounded-[24px] border border-line bg-surface p-3.5 shadow-card space-y-1.5">
        <div className="px-2.5 py-1.5 flex items-center justify-between">
          <span className="eyebrow text-[10px] text-muted-text">Folders</span>
          <span className="text-[11px] font-mono tabular-nums text-muted-text">
            {media.length} files
          </span>
        </div>
        {FOLDERS.map((f) => {
          const active = folder === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={cn(
                'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                  : 'text-ink hover:bg-surface-subtle'
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{f}</span>
              </span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums',
                  active ? 'bg-white/20 text-white dark:bg-ink/15 dark:text-ink' : 'bg-surface-subtle text-muted-text'
                )}
              >
                {folderCounts[f] ?? 0}
              </span>
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-line px-2 space-y-1">
          <p className="text-[11px] font-medium text-ink flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-forest dark:text-sage" />
            Auto-WebP Optimization
          </p>
          <p className="text-[11px] text-muted-text leading-relaxed">
            Uploads are compressed automatically to reduce storefront payload size by ~38%.
          </p>
        </div>
      </aside>

      {/* Main Content: Upload Dropzone + Search + Image Grid */}
      <div className="lg:col-span-9 space-y-4">
        {/* Upload Dropzone */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            if (e.dataTransfer.files?.length) {
              void handleFilesUpload(e.dataTransfer.files);
            }
          }}
          className={cn(
            'flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[24px] border-2 border-dashed px-5 py-5 transition-colors cursor-pointer',
            isDraggingOver
              ? 'border-forest bg-forest-soft/50 dark:border-sage'
              : 'border-line bg-surface hover:border-forest/45 hover:bg-surface-subtle/40'
          )}
        >
          <div className="flex items-center gap-3.5 text-center sm:text-start">
            <div className="h-11 w-11 rounded-full bg-surface-tint border border-line flex items-center justify-center shrink-0 text-forest dark:text-sage">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-ink">
                Drop images here or <span className="text-forest dark:text-sage underline">browse files</span>
              </p>
              <p className="text-xs text-muted-text">
                Uploading into <strong className="text-ink">{folder === 'All' ? 'Products' : folder}</strong> · WebP, PNG, JPG up to 10 MB
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-ink shadow-xs shrink-0">
            Select files
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) void handleFilesUpload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        {/* Search & Count Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-surface p-3 shadow-card">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-muted-text absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filenames, alt text, or placements..."
              className="ps-9 h-9 bg-surface-subtle/50"
            />
          </div>
          <span className="text-xs text-muted-text tabular-nums px-1">
            Showing <strong className="text-ink">{filteredMedia.length}</strong> assets
          </span>
        </div>

        {/* Grid of Images with Hover Actions */}
        {filteredMedia.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-line bg-surface p-12 text-center space-y-2">
            <ImageIcon className="h-8 w-8 text-muted-text mx-auto" />
            <p className="font-medium text-ink text-sm">No images match this view</p>
            <p className="text-xs text-muted-text">
              Upload a new image above or switch folders.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMedia.map((asset) => (
              <div
                key={asset.id}
                onClick={() => openDetailDrawer(asset)}
                className="group rounded-[22px] border border-line bg-surface shadow-card overflow-hidden flex flex-col cursor-pointer hover:border-forest/45 transition-all"
              >
                <div className="aspect-[4/3] bg-surface-subtle relative overflow-hidden">
                  <img
                    src={asset.url}
                    alt={asset.alt || asset.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />

                  <span className="absolute top-2.5 start-2.5 px-2.5 py-0.5 rounded-full bg-ink/80 text-white text-[10px] font-mono tabular-nums">
                    {asset.format} · -{asset.optimizedSavingsPct}%
                  </span>

                  {/* Hover Action Overlay */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 bg-ink/45 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2 p-3"
                  >
                    <button
                      type="button"
                      onClick={() => openDetailDrawer(asset)}
                      title="Inspect details"
                      aria-label={`Inspect ${asset.name}`}
                      className="h-9 w-9 rounded-full bg-surface text-ink shadow-floating flex items-center justify-center hover:bg-forest hover:text-white transition-colors cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(asset)}
                      title="Copy asset URL"
                      aria-label={`Copy URL for ${asset.name}`}
                      className="h-9 w-9 rounded-full bg-surface text-ink shadow-floating flex items-center justify-center hover:bg-forest hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedId === asset.id ? (
                        <Check className="h-4 w-4 text-success" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(asset)}
                      title="Delete asset"
                      aria-label={`Delete ${asset.name}`}
                      className="h-9 w-9 rounded-full bg-surface text-error shadow-floating flex items-center justify-center hover:bg-error hover:text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-semibold text-xs text-ink truncate">{asset.name}</p>
                    <p className="text-[11px] text-muted-text tabular-nums">
                      {asset.dimensions} · {asset.sizeKb} KB · {asset.folder}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] font-medium text-forest dark:text-sage truncate">
                      {asset.usedIn.length > 0
                        ? `Used in ${asset.usedIn.length} ${asset.usedIn.length === 1 ? 'place' : 'places'}`
                        : 'Unused asset'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetailDrawer(asset);
                      }}
                      className="text-[11px] font-medium text-ink underline hover:text-forest cursor-pointer shrink-0"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right-Side Detail Drawer */}
      <Sheet open={Boolean(inspectAsset)} onOpenChange={(open) => !open && setInspectAsset(null)}>
        <SheetContent side="right" className="sm:max-w-md space-y-5">
          {inspectAsset && (
            <>
              <SheetHeader className="pe-10">
                <SheetTitle className="font-display text-2xl truncate">
                  {inspectAsset.name}
                </SheetTitle>
                <p className="text-xs text-muted-text tabular-nums">
                  Uploaded {inspectAsset.uploadedAt} · {inspectAsset.format}
                </p>
              </SheetHeader>

              <div className="rounded-[18px] border border-line bg-surface-subtle overflow-hidden aspect-[16/10] flex items-center justify-center">
                <img
                  src={replaceUrlDraft || inspectAsset.url}
                  alt={altDraft || inspectAsset.name}
                  className="max-h-full w-full object-contain"
                />
              </div>

              {/* File Specifications */}
              <div className="grid grid-cols-2 gap-2.5 rounded-[16px] border border-line bg-surface-subtle/50 p-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-text">
                    Dimensions
                  </span>
                  <p className="font-semibold text-ink tabular-nums mt-0.5">
                    {inspectAsset.dimensions}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-text">
                    File Size
                  </span>
                  <p className="font-semibold text-ink tabular-nums mt-0.5">
                    {inspectAsset.sizeKb} KB (-{inspectAsset.optimizedSavingsPct}%)
                  </p>
                </div>
              </div>

              {/* Editable Alt Text + Folder + Replace URL */}
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <Label>Alt Text (Accessibility &amp; SEO)</Label>
                  <Input
                    value={altDraft}
                    onChange={(e) => setAltDraft(e.target.value)}
                    placeholder="Describe what appears in this photograph..."
                  />
                </div>

                <div className="space-y-1">
                  <Label>Folder</Label>
                  <select
                    value={folderDraft}
                    onChange={(e) => setFolderDraft(e.target.value as MediaAsset['folder'])}
                    className="w-full h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                  >
                    {FOLDERS.filter((f) => f !== 'All').map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <RefreshCw className="h-3 w-3" /> Asset URL / Replace
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(inspectAsset)}
                      className="text-forest dark:text-sage hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="h-3 w-3" /> Copy URL
                    </button>
                  </Label>
                  <Input
                    value={replaceUrlDraft}
                    onChange={(e) => setReplaceUrlDraft(e.target.value)}
                    className="font-mono text-[11px]"
                  />
                </div>
              </div>

              {/* Used In Placements */}
              <div className="space-y-2 border-t border-line pt-4">
                <p className="eyebrow text-[10px] text-muted-text">Used In</p>
                {inspectAsset.usedIn.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectAsset.usedIn.map((place) => (
                      <SoftPill key={place} tone="forest">
                        {place}
                      </SoftPill>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-text">
                    This asset is not currently referenced by any product or editorial page.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-line">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-error hover:bg-error-soft"
                  onClick={() => setDeleteTarget(inspectAsset)}
                >
                  <Trash2 className="h-3.5 w-3.5 me-1" /> Delete
                </Button>
                <Button type="button" onClick={() => void handleSaveAssetDetails()}>
                  Save metadata
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name}?`}
        description={
          deleteTarget?.usedIn.length
            ? `Warning: this asset is used in ${deleteTarget.usedIn.join(', ')}. Removing it may leave broken visuals.`
            : 'This asset is not linked anywhere and will be permanently removed.'
        }
        confirmLabel="Delete Asset"
        onConfirm={async () => {
          if (!deleteTarget) return;
          const next = await saveMediaLibrary(media.filter((m) => m.id !== deleteTarget.id));
          onMediaChange(next);
          if (inspectAsset?.id === deleteTarget.id) setInspectAsset(null);
          toast.success('Media asset deleted');
        }}
      />
    </div>
  );
}
