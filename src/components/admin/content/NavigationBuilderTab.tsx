import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  GripVertical,
  Plus,
  Save,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { saveNavMenus } from '@/src/api/admin/contentFinanceApi';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { cn } from '@/src/lib/utils';
import { NavMenuItem } from '@/src/types/admin';

function SortableTreeRow({
  item,
  canIndent,
  onChange,
  onToggleIndent,
  onAddSublink,
  onRemove,
}: {
  item: NavMenuItem;
  canIndent: boolean;
  onChange: (next: NavMenuItem) => void;
  onToggleIndent: () => void;
  onAddSublink: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const isChild = Boolean(item.parentId);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative flex items-stretch', isChild && 'ps-7 sm:ps-9', isDragging && 'z-20 opacity-90')}
    >
      {isChild && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute start-2.5 sm:start-3.5 top-0 bottom-0 w-4 sm:w-5"
        >
          <span className="block h-1/2 w-full border-s-2 border-b-2 border-line rounded-bl-[8px]" />
        </div>
      )}

      <div
        className={cn(
          'flex-1 flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-[14px] border border-line text-xs',
          isChild ? 'bg-cream/70 dark:bg-surface-subtle/50' : 'bg-surface'
        )}
      >
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-muted-text hover:text-ink cursor-grab h-8 w-7 inline-flex items-center justify-center shrink-0"
          aria-label={`Reorder ${item.label}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <Input
          value={item.label}
          onChange={(e) => onChange({ ...item, label: e.target.value })}
          placeholder="Link label"
          className="h-8 text-xs flex-1 min-w-[110px]"
        />
        <Input
          value={item.url}
          onChange={(e) => onChange({ ...item, url: e.target.value })}
          placeholder="/path"
          className="h-8 text-xs font-mono flex-1 min-w-[110px]"
        />

        <div className="flex items-center gap-1 shrink-0 ms-auto">
          {(isChild || canIndent) && (
            <button
              type="button"
              onClick={onToggleIndent}
              title={isChild ? 'Promote to top-level link' : 'Nest under previous link'}
              aria-label={isChild ? 'Promote to top-level link' : 'Nest under previous link'}
              className="h-8 w-8 rounded-lg border border-line text-muted-text hover:text-ink hover:bg-surface-subtle inline-flex items-center justify-center cursor-pointer"
            >
              {isChild ? (
                <ChevronLeft className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          {!isChild && (
            <button
              type="button"
              onClick={onAddSublink}
              title="Add nested sub-link"
              aria-label={`Add sub-link under ${item.label}`}
              className="h-8 px-2 rounded-lg border border-line text-[11px] font-medium text-forest dark:text-sage hover:bg-surface-tint inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span className="hidden md:inline">Sub</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="h-8 w-8 rounded-lg text-error hover:bg-error-soft inline-flex items-center justify-center cursor-pointer"
            aria-label={`Remove ${item.label}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface NavigationBuilderTabProps {
  menus: { header: NavMenuItem[]; footer: NavMenuItem[] };
  onMenusChange: (next: { header: NavMenuItem[]; footer: NavMenuItem[] }) => void;
}

export function NavigationBuilderTab({ menus, onMenusChange }: NavigationBuilderTabProps) {
  const [activeSlot, setActiveSlot] = useState<'header' | 'footer'>('header');
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const currentItems = menus[activeSlot];

  const updateSlot = (nextItems: NavMenuItem[]) => {
    onMenusChange({ ...menus, [activeSlot]: nextItems });
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = currentItems.findIndex((i) => i.id === active.id);
    const newIdx = currentItems.findIndex((i) => i.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const moved = arrayMove(currentItems, oldIdx, newIdx);
    // Ensure index 0 cannot stay orphaned as a child
    const normalized = moved.map((item, idx) =>
      idx === 0 && item.parentId ? { ...item, parentId: null } : item
    );
    updateSlot(normalized);
  };

  const handleToggleIndent = (idx: number) => {
    const item = currentItems[idx];
    if (item.parentId) {
      updateSlot(currentItems.map((m, i) => (i === idx ? { ...m, parentId: null } : m)));
      return;
    }
    // Find nearest preceding top-level parent
    const parent = [...currentItems.slice(0, idx)].reverse().find((m) => !m.parentId);
    if (!parent) return;
    // Also un-parent any children pointing to this item
    updateSlot(
      currentItems.map((m, i) => {
        if (i === idx) return { ...m, parentId: parent.id };
        if (m.parentId === item.id) return { ...m, parentId: parent.id };
        return m;
      })
    );
  };

  const handleAddSublink = (parentIdx: number) => {
    const parent = currentItems[parentIdx];
    const newSub: NavMenuItem = {
      id: `nav-${Date.now()}`,
      label: 'Sub-link',
      url: '/shop',
      parentId: parent.id,
    };
    // Insert after last existing child of this parent
    let insertAt = parentIdx + 1;
    while (insertAt < currentItems.length && currentItems[insertAt].parentId === parent.id) {
      insertAt++;
    }
    const next = [...currentItems];
    next.splice(insertAt, 0, newSub);
    updateSlot(next);
  };

  const handleRemove = (id: string) => {
    updateSlot(
      currentItems
        .filter((m) => m.id !== id)
        .map((m) => (m.parentId === id ? { ...m, parentId: null } : m))
    );
  };

  const handleSaveMenus = async () => {
    setSaving(true);
    try {
      onMenusChange(await saveNavMenus(menus));
      toast.success('Header & Footer navigation saved to storefront');
    } finally {
      setSaving(false);
    }
  };

  // Build hierarchical tree for live mini preview
  const buildTree = (list: NavMenuItem[]) => {
    const tops = list.filter((m) => !m.parentId);
    return tops.map((t) => ({
      ...t,
      children: list.filter((c) => c.parentId === t.id),
    }));
  };

  const headerTree = buildTree(menus.header);
  const footerTree = buildTree(menus.footer);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-line bg-surface p-4 sm:p-5 shadow-card">
        <div>
          <h2 className="font-display text-2xl font-medium text-ink flex items-center gap-2">
            <Compass className="h-5 w-5 text-forest dark:text-sage" />
            <span>Navigation Builder</span>
          </h2>
          <p className="text-xs text-muted-text mt-0.5">
            Drag to reorder links, nest sub-items for dropdown menus, and preview header/footer layout live.
          </p>
        </div>

        <Button type="button" disabled={saving} onClick={handleSaveMenus} className="gap-1.5">
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : 'Save Navigation'}
        </Button>
      </div>

      {/* Split Screen: Drag-and-Drop Tree Left + Live Mini Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Tree Editor */}
        <div className="lg:col-span-7 rounded-[24px] border border-line bg-surface p-4 sm:p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="inline-flex rounded-full bg-surface-subtle p-1 border border-line">
              <button
                type="button"
                onClick={() => setActiveSlot('header')}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  activeSlot === 'header'
                    ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                Header Menu ({menus.header.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot('footer')}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  activeSlot === 'footer'
                    ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                Footer Menu ({menus.footer.length})
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                updateSlot([
                  ...currentItems,
                  { id: `nav-${Date.now()}`, label: 'New Link', url: '/shop', parentId: null },
                ])
              }
              className="gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add top link
            </Button>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={currentItems.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {currentItems.map((item, idx) => (
                  <SortableTreeRow
                    key={item.id}
                    item={item}
                    canIndent={idx > 0 && currentItems.slice(0, idx).some((m) => !m.parentId)}
                    onChange={(next) =>
                      updateSlot(currentItems.map((m) => (m.id === item.id ? next : m)))
                    }
                    onToggleIndent={() => handleToggleIndent(idx)}
                    onAddSublink={() => handleAddSublink(idx)}
                    onRemove={() => handleRemove(item.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Right Sticky Live Mini Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          {/* Header Mini Preview */}
          <div className="rounded-[24px] border border-line bg-cream dark:bg-surface-subtle overflow-hidden shadow-card">
            <div className="px-4 py-2.5 bg-surface border-b border-line flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                Storefront Header Preview
              </span>
              <span className="text-[10px] font-mono text-muted-text">
                {headerTree.length} top links
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="rounded-[16px] border border-line bg-surface px-4 py-3 flex items-center justify-between gap-3">
                <span className="font-display text-xs tracking-[0.2em] font-semibold text-ink shrink-0">
                  LUMORA
                </span>
                <nav className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-ink">
                  {headerTree.map((item) => (
                    <span key={item.id} className="inline-flex items-center gap-0.5">
                      <span>{item.label || 'Untitled'}</span>
                      {item.children.length > 0 && (
                        <ChevronDown className="h-3 w-3 text-muted-text" />
                      )}
                    </span>
                  ))}
                </nav>
                <div className="flex items-center gap-2 text-muted-text shrink-0">
                  <Search className="h-3.5 w-3.5" />
                  <ShoppingBag className="h-3.5 w-3.5" />
                </div>
              </div>

              {/* Nested Dropdown Preview */}
              {headerTree.some((t) => t.children.length > 0) && (
                <div className="rounded-[14px] border border-line bg-surface p-3 space-y-2 text-[11px]">
                  <p className="text-[10px] uppercase tracking-wider text-muted-text">
                    Active Dropdown Sub-Links
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {headerTree
                      .filter((t) => t.children.length > 0)
                      .map((parent) => (
                        <div key={parent.id} className="space-y-1 min-w-[110px]">
                          <p className="font-semibold text-forest dark:text-sage">{parent.label}</p>
                          <ul className="space-y-0.5 text-muted-text">
                            {parent.children.map((ch) => (
                              <li key={ch.id} className="truncate">
                                {ch.label}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Mini Preview */}
          <div className="rounded-[24px] border border-line bg-forest text-white overflow-hidden shadow-card">
            <div className="px-4 py-2.5 bg-ink/20 border-b border-white/10 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Storefront Footer Preview
              </span>
              <span className="text-[10px] font-mono text-white/70">
                {footerTree.length} links
              </span>
            </div>
            <div className="p-4 grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-display text-sm tracking-[0.2em] font-semibold">LUMORA</p>
                <p className="text-[10px] text-white/70">
                  Calm luxury apparel &amp; crafted objects.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-blush font-semibold">
                  Customer Care
                </p>
                <ul className="space-y-1 text-[11px] text-white/85">
                  {footerTree.map((item) => (
                    <li key={item.id} className="truncate">
                      {item.label || 'Untitled'}
                      {item.children.length > 0 && (
                        <span className="ms-1.5 text-[10px] text-white/60">
                          (+{item.children.length})
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
