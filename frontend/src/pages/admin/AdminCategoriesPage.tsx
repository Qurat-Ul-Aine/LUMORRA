import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  ExternalLink,
  FolderTree,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  countMatchingProducts,
  getAdminCategories,
  getAdminCollections,
  getAdminProducts,
  saveAdminCategories,
  saveAdminCollection,
} from '@/src/api/admin/productsApi';
import { AdminThumb, SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { Textarea } from '@/src/components/ui/textarea';
import { CATEGORY_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';
import {
  AdminCategoryNode,
  AdminCollection,
  AdminProduct,
  CollectionRule,
} from '@/src/types/admin';

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface SortableCategoryRowProps {
  cat: AdminCategoryNode;
  selected: boolean;
  hasNextSiblingChild?: boolean;
  onSelect: (cat: AdminCategoryNode) => void;
  onToggleActive: (cat: AdminCategoryNode) => void;
  onDelete: (id: string) => void;
}

function SortableCategoryRow({
  cat,
  selected,
  onSelect,
  onToggleActive,
  onDelete,
}: SortableCategoryRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cat.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const isChild = Boolean(cat.parentId);
  const isActive = cat.active !== false;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'relative flex items-stretch',
        isChild && 'ps-8 sm:ps-10',
        isDragging && 'z-20 opacity-90'
      )}
    >
      {/* Clean CSS L-connector for subcategories — zero text glyphs */}
      {isChild && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute start-3 sm:start-4 top-0 bottom-0 w-5 sm:w-6"
        >
          <span className="block h-1/2 w-full border-s-2 border-b-2 border-line rounded-bl-[10px]" />
        </div>
      )}

      <div
        onClick={() => onSelect(cat)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(cat);
          }
        }}
        className={cn(
          'flex flex-1 flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-[18px] border bg-surface px-3 py-2.5 text-xs transition-all cursor-pointer',
          selected
            ? 'border-forest ring-2 ring-forest/15 bg-surface-tint dark:border-sage dark:ring-sage/20'
            : 'border-line hover:border-forest/40 hover:bg-surface-subtle/50',
          isChild && !selected && 'bg-cream/60 dark:bg-surface-subtle/40',
          !isActive && 'opacity-70'
        )}
      >
        {/* Left: Drag Handle + Thumbnail + Name + Slug Chip */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Drag to reorder ${cat.name}`}
            className="cursor-grab active:cursor-grabbing text-muted-text hover:text-ink min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-surface-subtle shrink-0"
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <AdminThumb src={cat.imageUrl} alt={cat.name} className="h-10 w-10 rounded-[12px]" />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-semibold text-sm text-ink truncate">{cat.name}</span>
              <span className="inline-flex items-center rounded-md bg-surface-subtle border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted-text max-w-[140px] truncate">
                /{cat.slug}
              </span>
            </div>
            <p className="text-[11px] text-muted-text truncate">
              {cat.description || cat.seoDescription || 'No description set'}
            </p>
          </div>
        </div>

        {/* Right: Count + Active Toggle + Aligned Actions Group */}
        <div
          className="flex items-center gap-3 sm:gap-4 shrink-0 ms-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink border border-line">
            {cat.productCount} {cat.productCount === 1 ? 'item' : 'items'}
          </span>

          <div className="flex items-center gap-1.5">
            <ToggleSwitch
              checked={isActive}
              onChange={() => onToggleActive(cat)}
              label={`${isActive ? 'Disable' : 'Enable'} ${cat.name}`}
            />
          </div>

          <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => onSelect(cat)}
              title="Edit category"
              aria-label={`Edit ${cat.name}`}
              className={cn(
                'inline-flex h-9 w-9 lg:h-8 lg:w-8 items-center justify-center rounded-full transition-colors cursor-pointer',
                selected
                  ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                  : 'text-muted-text hover:text-ink hover:bg-surface-subtle'
              )}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <Link
              to={`/category/${cat.slug}`}
              target="_blank"
              title="View on storefront"
              aria-label={`View ${cat.name} on storefront`}
              className="inline-flex h-9 w-9 lg:h-8 lg:w-8 items-center justify-center rounded-full text-muted-text hover:text-ink hover:bg-surface-subtle transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => onDelete(cat.id)}
              title="Delete category"
              aria-label={`Delete ${cat.name}`}
              className="inline-flex h-9 w-9 lg:h-8 lg:w-8 items-center justify-center rounded-full text-error hover:bg-error-soft transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const IMAGE_PRESETS = Object.entries(CATEGORY_IMAGES).map(([key, img]) => ({
  key,
  label: key.replace('-', ' '),
  url: img.url,
}));

export function AdminCategoriesPage() {
  const [activeTab, setActiveTab] = useState<'categories' | 'collections'>('categories');
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<AdminCategoryNode[]>([]);
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);

  const [catQuery, setCatQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelDraft, setPanelDraft] = useState<AdminCategoryNode | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [savingCat, setSavingCat] = useState(false);

  const [editCol, setEditCol] = useState<AdminCollection | null>(null);
  const editPanelRef = useRef<HTMLDivElement | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    setLoading(true);
    Promise.all([getAdminCategories(), getAdminCollections(), getAdminProducts()])
      .then(([cats, cols, prods]) => {
        setCategories(cats);
        setCollections(cols);
        setProducts(prods);
        if (cats.length > 0) {
          setSelectedId(cats[0].id);
          setPanelDraft({ ...cats[0], active: cats[0].active ?? true });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const orderedCategories = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    const filtered = q
      ? categories.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q) ||
            (c.description || '').toLowerCase().includes(q)
        )
      : categories;
    return filtered;
  }, [categories, catQuery]);

  const handleSelectCategory = (cat: AdminCategoryNode) => {
    setIsCreatingNew(false);
    setSelectedId(cat.id);
    setPanelDraft({
      ...cat,
      active: cat.active ?? true,
      description: cat.description ?? cat.seoDescription ?? '',
    });
    if (window.innerWidth < 1024) {
      setTimeout(() => editPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };

  const handleStartAddCategory = () => {
    setActiveTab('categories');
    const draft: AdminCategoryNode = {
      id: `cat-${Date.now()}`,
      name: '',
      slug: '',
      parentId: null,
      imageUrl: IMAGE_PRESETS[0]?.url || '',
      description: '',
      active: true,
      seoTitle: '',
      seoDescription: '',
      productCount: 0,
      order: categories.length,
    };
    setIsCreatingNew(true);
    setSelectedId(null);
    setPanelDraft(draft);
    setTimeout(() => editPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const handleStartNewCollection = () => {
    setActiveTab('collections');
    setEditCol({
      id: `col-${Date.now()}`,
      title: 'New Curated Edit',
      slug: `curated-edit-${String(Date.now()).slice(-4)}`,
      description: 'Automated merchandising rule collection.',
      mode: 'automated',
      productIds: [],
      matchAllRules: true,
      rules: [{ id: `r-${Date.now()}`, field: 'tag', operator: 'equals', value: 'spring' }],
      updatedAt: new Date().toISOString().split('T')[0],
    });
  };

  const handleCategoryDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = categories.findIndex((c) => c.id === active.id);
    const newIdx = categories.findIndex((c) => c.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const moved = arrayMove(categories, oldIdx, newIdx);
    setCategories(moved);
    await saveAdminCategories(moved);
    toast.success('Category hierarchy reordered');
  };

  const handleToggleCategoryActive = async (cat: AdminCategoryNode) => {
    const nextVal = cat.active === false;
    const next = categories.map((c) => (c.id === cat.id ? { ...c, active: nextVal } : c));
    setCategories(next);
    if (panelDraft?.id === cat.id) {
      setPanelDraft({ ...panelDraft, active: nextVal });
    }
    await saveAdminCategories(next);
    toast.success(`${cat.name} ${nextVal ? 'activated' : 'hidden from storefront'}`);
  };

  const handleDeleteCategory = async (id: string) => {
    const target = categories.find((c) => c.id === id);
    const next = categories
      .filter((c) => c.id !== id)
      .map((c) => (c.parentId === id ? { ...c, parentId: null } : c));
    setCategories(next);
    await saveAdminCategories(next);
    if (selectedId === id || panelDraft?.id === id) {
      const fallback = next[0] || null;
      setSelectedId(fallback?.id ?? null);
      setPanelDraft(fallback ? { ...fallback, active: fallback.active ?? true } : null);
      setIsCreatingNew(false);
    }
    toast.success(`Deleted ${target?.name || 'category'}`);
  };

  const handleSavePanelDraft = async () => {
    if (!panelDraft) return;
    const cleanName = panelDraft.name.trim();
    if (!cleanName) {
      toast.error('Please enter a category name');
      return;
    }
    setSavingCat(true);
    try {
      const normalized: AdminCategoryNode = {
        ...panelDraft,
        name: cleanName,
        slug: slugify(panelDraft.slug || cleanName),
        seoTitle: panelDraft.seoTitle.trim() || `${cleanName} | Lumora`,
        seoDescription:
          panelDraft.seoDescription.trim() ||
          panelDraft.description?.trim() ||
          `Explore curated ${cleanName.toLowerCase()} essentials at Lumora.`,
      };
      const exists = categories.some((c) => c.id === normalized.id);
      const next = exists
        ? categories.map((c) => (c.id === normalized.id ? normalized : c))
        : [...categories, normalized];
      const saved = await saveAdminCategories(next);
      setCategories(saved);
      setIsCreatingNew(false);
      setSelectedId(normalized.id);
      setPanelDraft(normalized);
      toast.success(exists ? `Saved ${normalized.name}` : `Added ${normalized.name}`);
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveCollection = async () => {
    if (!editCol || !editCol.title.trim()) return;
    const normalized: AdminCollection = {
      ...editCol,
      slug: slugify(editCol.slug || editCol.title),
      updatedAt: new Date().toISOString().split('T')[0],
    };
    const next = await saveAdminCollection(normalized);
    setCollections(next);
    setEditCol(null);
    toast.success(`Saved collection "${normalized.title}"`);
  };

  const activeCount = categories.filter((c) => c.active !== false).length;
  const subCategoryCount = categories.filter((c) => Boolean(c.parentId)).length;

  return (
    <div className="space-y-6">
      {/* Page Header — "Add category" sits directly in page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Categories &amp; Collections
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Organize storefront taxonomy ({categories.length} categories, {subCategoryCount} nested) and automated merchandising collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeTab === 'collections' && (
            <Button type="button" variant="outline" onClick={handleStartNewCollection} className="gap-1.5">
              <Layers className="h-4 w-4" />
              New collection
            </Button>
          )}
          <Button type="button" onClick={handleStartAddCategory} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add category
          </Button>
        </div>
      </div>

      {/* Tabs: Category Tree & Collections */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'categories' | 'collections')}
        className="space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <TabsList>
            <TabsTrigger value="categories" className="gap-1.5">
              <FolderTree className="h-3.5 w-3.5" />
              <span>Category tree</span>
              <span className="ms-1 rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-text border border-line">
                {categories.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="collections" className="gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              <span>Collections</span>
              <span className="ms-1 rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-text border border-line">
                {collections.length}
              </span>
            </TabsTrigger>
          </TabsList>

          {activeTab === 'categories' && (
            <div className="flex items-center gap-3 text-xs text-muted-text">
              <span className="tabular-nums">
                <strong className="text-ink">{activeCount}</strong> active ·{' '}
                <strong className="text-ink">{categories.length - activeCount}</strong> hidden
              </span>
            </div>
          )}
        </div>

        {/* Tab 1: Category Tree + Right Edit Panel */}
        <TabsContent value="categories" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Tree List */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-[20px] border border-line bg-surface p-3 shadow-card">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-muted-text absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={catQuery}
                    onChange={(e) => setCatQuery(e.target.value)}
                    placeholder="Filter categories by name or slug..."
                    className="ps-9 h-9 bg-surface-subtle/60"
                  />
                </div>
                <p className="text-[11px] text-muted-text px-1 shrink-0">
                  Drag handles to reorder · Click a row to edit
                </p>
              </div>

              {loading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-[18px]" />
                  ))}
                </div>
              ) : orderedCategories.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-line bg-surface p-10 text-center space-y-3">
                  <FolderTree className="h-8 w-8 text-muted-text mx-auto" />
                  <div>
                    <p className="font-medium text-ink text-sm">No matching categories</p>
                    <p className="text-xs text-muted-text mt-1">
                      Try clearing your search or create a new storefront category.
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={() => setCatQuery('')}>
                    Reset filter
                  </Button>
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleCategoryDragEnd}
                >
                  <SortableContext
                    items={orderedCategories.map((c) => c.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {orderedCategories.map((cat) => (
                        <SortableCategoryRow
                          key={cat.id}
                          cat={cat}
                          selected={!isCreatingNew && selectedId === cat.id}
                          onSelect={handleSelectCategory}
                          onToggleActive={handleToggleCategoryActive}
                          onDelete={handleDeleteCategory}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>

            {/* Right: Sticky Edit Panel */}
            <div ref={editPanelRef} className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
              {panelDraft ? (
                <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-4">
                  {/* Panel Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <AdminThumb
                        src={panelDraft.imageUrl}
                        alt={panelDraft.name || 'Category'}
                        className="h-12 w-12 rounded-[14px]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-xl font-medium text-ink truncate">
                            {isCreatingNew ? 'New Category' : panelDraft.name || 'Edit Category'}
                          </h2>
                          <SoftPill tone={panelDraft.active !== false ? 'success' : 'neutral'}>
                            {panelDraft.active !== false ? 'Active' : 'Hidden'}
                          </SoftPill>
                        </div>
                        <p className="text-[11px] font-mono text-muted-text truncate">
                          /category/{panelDraft.slug || slugify(panelDraft.name) || 'new-category'}
                        </p>
                      </div>
                    </div>

                    {!isCreatingNew && (
                      <Link
                        to={`/category/${panelDraft.slug}`}
                        target="_blank"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted-text hover:text-ink hover:bg-surface-subtle shrink-0"
                        title="Open storefront category"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>

                  {/* Core Fields */}
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="font-semibold text-ink">Category Name</label>
                        <Input
                          value={panelDraft.name}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setPanelDraft({
                              ...panelDraft,
                              name: nextName,
                              slug: isCreatingNew ? slugify(nextName) : panelDraft.slug,
                            });
                          }}
                          placeholder="e.g. Footwear"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-semibold text-ink">URL Slug</label>
                        <Input
                          value={panelDraft.slug}
                          onChange={(e) =>
                            setPanelDraft({ ...panelDraft, slug: slugify(e.target.value) })
                          }
                          placeholder="e.g. footwear"
                          className="font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="space-y-1">
                        <label className="font-semibold text-ink">Parent Category</label>
                        <select
                          value={panelDraft.parentId || ''}
                          onChange={(e) =>
                            setPanelDraft({ ...panelDraft, parentId: e.target.value || null })
                          }
                          className="w-full h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink text-xs"
                        >
                          <option value="">Top Level Category</option>
                          {categories
                            .filter((c) => !c.parentId && c.id !== panelDraft.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between rounded-[12px] border border-line bg-surface-subtle/50 px-3 h-10">
                        <span className="font-medium text-ink">Visible on store</span>
                        <ToggleSwitch
                          checked={panelDraft.active !== false}
                          onChange={() =>
                            setPanelDraft({ ...panelDraft, active: panelDraft.active === false })
                          }
                          label="Toggle category visibility"
                        />
                      </div>
                    </div>

                    {/* Image Field + Presets */}
                    <div className="space-y-2 rounded-[16px] border border-line bg-surface-subtle/40 p-3">
                      <div className="flex items-center justify-between">
                        <label className="font-semibold text-ink flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5 text-forest dark:text-sage" />
                          Category Thumbnail
                        </label>
                        <span className="text-[10px] text-muted-text">4:5 editorial crop</span>
                      </div>
                      <Input
                        value={panelDraft.imageUrl || ''}
                        onChange={(e) =>
                          setPanelDraft({ ...panelDraft, imageUrl: e.target.value })
                        }
                        placeholder="https://..."
                        className="font-mono text-[11px] bg-surface"
                      />
                      <div className="flex items-center gap-1.5 pt-1 overflow-x-auto">
                        {IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() =>
                              setPanelDraft({ ...panelDraft, imageUrl: preset.url })
                            }
                            title={`Use ${preset.label} image`}
                            className={cn(
                              'h-9 w-9 rounded-[10px] overflow-hidden border shrink-0 cursor-pointer transition-all',
                              panelDraft.imageUrl === preset.url
                                ? 'border-forest ring-2 ring-forest/30'
                                : 'border-line opacity-80 hover:opacity-100'
                            )}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1">
                      <label className="font-semibold text-ink">Category Description</label>
                      <Textarea
                        rows={2}
                        value={panelDraft.description ?? ''}
                        onChange={(e) =>
                          setPanelDraft({ ...panelDraft, description: e.target.value })
                        }
                        placeholder="Short editorial introduction shown on the category landing header..."
                        className="text-xs resize-none"
                      />
                    </div>

                    {/* SEO Block + Live Google Preview */}
                    <div className="space-y-2.5 border-t border-line pt-3">
                      <p className="eyebrow text-[10px] text-forest dark:text-sage">
                        Search Engine Listing (SEO)
                      </p>
                      <div className="space-y-1">
                        <label className="font-semibold text-ink">SEO Title</label>
                        <Input
                          value={panelDraft.seoTitle}
                          onChange={(e) =>
                            setPanelDraft({ ...panelDraft, seoTitle: e.target.value })
                          }
                          placeholder={`${panelDraft.name || 'Category'} | Lumora`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-semibold text-ink">Meta Description</label>
                        <Textarea
                          rows={2}
                          value={panelDraft.seoDescription}
                          onChange={(e) =>
                            setPanelDraft({ ...panelDraft, seoDescription: e.target.value })
                          }
                          placeholder="Concise summary for search engines (140–160 characters)..."
                          className="text-xs resize-none"
                        />
                      </div>

                      <div className="rounded-[14px] border border-line bg-cream/70 dark:bg-surface-subtle p-3 space-y-0.5">
                        <p className="text-[10px] text-muted-text truncate">
                          lumora.store › category › {panelDraft.slug || 'category'}
                        </p>
                        <p className="text-xs font-semibold text-forest dark:text-sage truncate">
                          {panelDraft.seoTitle || `${panelDraft.name || 'Category'} | Lumora`}
                        </p>
                        <p className="text-[11px] text-muted-text line-clamp-2">
                          {panelDraft.seoDescription ||
                            panelDraft.description ||
                            'Shop small-batch apparel, leather accessories, and calm living essentials.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
                    {isCreatingNew ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setIsCreatingNew(false);
                          const fallback = categories[0] || null;
                          setSelectedId(fallback?.id ?? null);
                          setPanelDraft(fallback);
                        }}
                      >
                        Cancel
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-error hover:text-error hover:bg-error-soft"
                        onClick={() => handleDeleteCategory(panelDraft.id)}
                      >
                        Delete
                      </Button>
                    )}

                    <Button
                      type="button"
                      onClick={handleSavePanelDraft}
                      disabled={savingCat}
                      className="gap-1.5"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savingCat
                        ? 'Saving...'
                        : isCreatingNew
                        ? 'Create category'
                        : 'Save changes'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-[24px] border border-dashed border-line bg-surface p-8 text-center space-y-3">
                  <FolderTree className="h-7 w-7 text-muted-text mx-auto" />
                  <p className="text-sm font-medium text-ink">Select a category to edit</p>
                  <p className="text-xs text-muted-text">
                    Click any row on the left to update its thumbnail, description, parent group, or SEO metadata.
                  </p>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Collections */}
        <TabsContent value="collections" className="mt-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-surface px-4 py-3 shadow-card">
            <div className="flex items-center gap-2 text-xs text-muted-text">
              <Sparkles className="h-4 w-4 text-forest dark:text-sage" />
              <span>
                Automated collections evaluate catalog tags, prices, categories, and brands in real time.
              </span>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={handleStartNewCollection} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New collection
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {collections.map((col) => {
              const matched = countMatchingProducts(col, products);
              const thumbs = matched.slice(0, 4);
              return (
                <div
                  key={col.id}
                  className="rounded-[24px] border border-line bg-surface p-5 flex flex-col justify-between gap-4 shadow-card hover:border-forest/35 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SoftPill tone={col.mode === 'automated' ? 'sage' : 'blush'}>
                        {col.mode === 'automated' ? 'Automated Rules' : 'Manual Curated'}
                      </SoftPill>
                      <span className="text-xs font-semibold tabular-nums text-ink">
                        {matched.length} {matched.length === 1 ? 'product' : 'products'}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-2xl font-medium text-ink">{col.title}</h2>
                      <p className="text-xs text-muted-text mt-1 line-clamp-2">{col.description}</p>
                    </div>

                    {/* Matched Product Thumbnails Preview */}
                    {thumbs.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        {thumbs.map((p) => (
                          <AdminThumb
                            key={p.id}
                            src={p.images[0]?.url}
                            alt={p.title}
                            className="h-10 w-10 rounded-[10px]"
                          />
                        ))}
                        {matched.length > 4 && (
                          <span className="h-10 px-2.5 inline-flex items-center justify-center rounded-[10px] border border-line bg-surface-subtle text-[11px] font-semibold tabular-nums text-muted-text">
                            +{matched.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    {col.mode === 'automated' && col.rules.length > 0 && (
                      <div className="text-[11px] font-mono bg-cream/70 dark:bg-surface-subtle rounded-[14px] border border-line p-2.5 space-y-1 text-ink">
                        {col.rules.map((r) => (
                          <div key={r.id} className="truncate">
                            {r.field} {r.operator} &ldquo;{r.value}&rdquo;
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-line">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditCol(col)}
                      className="flex-1"
                    >
                      Edit rules &amp; items
                    </Button>
                    <Button asChild type="button" size="sm" variant="outline" className="gap-1">
                      <Link to={`/collections/${col.slug}`} target="_blank">
                        <ExternalLink className="h-3 w-3" />
                        <span>View</span>
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Collection Rule / Manual Builder Modal */}
      <Dialog open={Boolean(editCol)} onOpenChange={() => setEditCol(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Configure Collection
            </DialogTitle>
          </DialogHeader>
          {editCol && (
            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-ink">Title</label>
                  <Input
                    value={editCol.title}
                    onChange={(e) =>
                      setEditCol({
                        ...editCol,
                        title: e.target.value,
                        slug: editCol.slug || slugify(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-ink">Collection Type</label>
                  <select
                    value={editCol.mode}
                    onChange={(e) =>
                      setEditCol({ ...editCol, mode: e.target.value as 'manual' | 'automated' })
                    }
                    className="w-full h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                  >
                    <option value="automated">Rule-based (Automated)</option>
                    <option value="manual">Manual Selection</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-ink">Description</label>
                <Input
                  value={editCol.description}
                  onChange={(e) => setEditCol({ ...editCol, description: e.target.value })}
                />
              </div>

              {editCol.mode === 'automated' ? (
                <div className="space-y-2.5 rounded-[14px] border border-line p-3 bg-surface-subtle/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">Conditions</span>
                    <select
                      value={editCol.matchAllRules ? 'all' : 'any'}
                      onChange={(e) =>
                        setEditCol({ ...editCol, matchAllRules: e.target.value === 'all' })
                      }
                      className="h-8 rounded-[10px] border border-line px-2 bg-surface text-ink"
                    >
                      <option value="all">Match ALL conditions (AND)</option>
                      <option value="any">Match ANY condition (OR)</option>
                    </select>
                  </div>

                  {editCol.rules.map((rule, idx) => (
                    <div
                      key={rule.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-1.5 items-center"
                    >
                      <select
                        value={rule.field}
                        onChange={(e) =>
                          setEditCol({
                            ...editCol,
                            rules: editCol.rules.map((r, i) =>
                              i === idx ? { ...r, field: e.target.value as CollectionRule['field'] } : r
                            ),
                          })
                        }
                        className="sm:col-span-3 h-9 rounded-[10px] border border-line px-2 bg-surface text-ink"
                      >
                        <option value="tag">Tag</option>
                        <option value="price">Price</option>
                        <option value="category">Category</option>
                        <option value="brand">Brand</option>
                      </select>
                      <select
                        value={rule.operator}
                        onChange={(e) =>
                          setEditCol({
                            ...editCol,
                            rules: editCol.rules.map((r, i) =>
                              i === idx
                                ? { ...r, operator: e.target.value as CollectionRule['operator'] }
                                : r
                            ),
                          })
                        }
                        className="sm:col-span-4 h-9 rounded-[10px] border border-line px-2 bg-surface text-ink"
                      >
                        <option value="equals">is equal to</option>
                        <option value="contains">contains</option>
                        <option value="lt">less than</option>
                        <option value="gt">greater than</option>
                      </select>
                      <Input
                        value={rule.value}
                        onChange={(e) =>
                          setEditCol({
                            ...editCol,
                            rules: editCol.rules.map((r, i) =>
                              i === idx ? { ...r, value: e.target.value } : r
                            ),
                          })
                        }
                        className="sm:col-span-4 h-9"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditCol({
                            ...editCol,
                            rules: editCol.rules.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remove condition"
                        className="sm:col-span-1 text-error h-9 w-9 flex items-center justify-center rounded-full hover:bg-error-soft cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setEditCol({
                        ...editCol,
                        rules: [
                          ...editCol.rules,
                          { id: `r-${Date.now()}`, field: 'tag', operator: 'equals', value: '' },
                        ],
                      })
                    }
                    className="h-8 px-3 text-[11px]"
                  >
                    + Add condition
                  </Button>
                </div>
              ) : (
                <div className="max-h-52 overflow-y-auto rounded-[14px] border border-line p-2 space-y-1">
                  {products.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded-[12px] hover:bg-surface-tint cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-ink">
                        <input
                          type="checkbox"
                          checked={editCol.productIds.includes(p.id)}
                          onChange={(e) =>
                            setEditCol({
                              ...editCol,
                              productIds: e.target.checked
                                ? [...editCol.productIds, p.id]
                                : editCol.productIds.filter((x) => x !== p.id),
                            })
                          }
                          className="accent-[var(--token-forest)]"
                        />
                        <span>{p.title}</span>
                      </span>
                      <span className="tabular-nums text-muted-text">${p.price}</span>
                    </label>
                  ))}
                </div>
              )}

              <p className="text-[11px] font-semibold text-forest dark:text-sage tabular-nums">
                Live match: {countMatchingProducts(editCol, products).length} catalog products match
              </p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditCol(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSaveCollection}>
              Save collection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
