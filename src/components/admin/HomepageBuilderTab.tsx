import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  ArrowRight,
  CalendarClock,
  ExternalLink,
  GripVertical,
  LayoutTemplate,
  Menu,
  Monitor,
  Plus,
  Rocket,
  ShoppingBag,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { getHomepageContentConfig, saveHomepageContentConfig } from '@/src/api/admin/operationsApi';
import { getAdminProducts } from '@/src/api/admin/productsApi';
import { SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { cn } from '@/src/lib/utils';
import { AdminProduct, HomepageContentConfig, HomepageSectionItem } from '@/src/types/admin';

function SortableSectionCard({
  section,
  active,
  onSelect,
  onToggleVisible,
}: {
  section: HomepageSectionItem;
  active: boolean;
  onSelect: () => void;
  onToggleVisible: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[16px] border text-xs cursor-pointer transition-all',
        active
          ? 'border-forest ring-2 ring-forest/15 bg-surface-tint dark:border-sage dark:ring-sage/20'
          : 'border-line bg-surface hover:border-forest/40',
        !section.visible && 'opacity-65 bg-surface-subtle/50',
        isDragging && 'z-20 shadow-floating'
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-text hover:text-ink hover:bg-surface-subtle cursor-grab active:cursor-grabbing shrink-0"
          aria-label={`Reorder ${section.label}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'truncate font-medium text-ink',
              !section.visible && 'line-through text-muted-text'
            )}
          >
            {section.label}
          </p>
          <p className="text-[10px] text-muted-text uppercase tracking-wider">
            {section.visible ? 'Visible on storefront' : 'Hidden'}
          </p>
        </div>
      </div>

      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
        <ToggleSwitch
          checked={section.visible}
          onChange={onToggleVisible}
          label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`}
        />
      </div>
    </div>
  );
}

export function HomepageBuilderTab() {
  const [config, setConfig] = useState<HomepageContentConfig | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [editingSection, setEditingSection] = useState<HomepageSectionItem['id']>('hero');
  const [scheduleDate, setScheduleDate] = useState('2026-12-18T09:00');
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    void getHomepageContentConfig().then((cfg) => {
      setConfig(cfg);
      if (cfg.scheduledFor) setScheduleDate(cfg.scheduledFor);
    });
    void getAdminProducts().then(setProducts);
  }, []);

  if (!config) {
    return (
      <div className="rounded-[24px] border border-line bg-surface p-10 text-center text-sm text-muted-text">
        Loading homepage layout studio...
      </div>
    );
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = config.sectionsOrder.findIndex((s) => s.id === active.id);
    const newIndex = config.sectionsOrder.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setConfig({
      ...config,
      sectionsOrder: arrayMove(config.sectionsOrder, oldIndex, newIndex),
    });
  };

  const handlePublish = async (mode: 'published' | 'scheduled') => {
    setSaving(true);
    try {
      const next: HomepageContentConfig = {
        ...config,
        status: mode,
        scheduledFor: mode === 'scheduled' ? scheduleDate : undefined,
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setConfig(await saveHomepageContentConfig(next));
      toast.success(
        mode === 'published'
          ? 'Homepage layout & content published live'
          : `Homepage update scheduled for ${scheduleDate.replace('T', ' ')}`
      );
    } finally {
      setSaving(false);
    }
  };

  const floatingProducts = products.filter((p) => config.hero.floatingProductIds.includes(p.id));
  const featuredProducts = products.filter((p) => config.featuredProductIds.includes(p.id));
  const announcementVisible =
    config.sectionsOrder.find((s) => s.id === 'announcement')?.visible ?? true;
  const isMobilePreview = previewDevice === 'mobile';

  return (
    <div className="space-y-5">
      {/* Header Bar with Status + Publish / Schedule */}
      <div className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-card">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-medium text-ink flex items-center gap-2">
              <LayoutTemplate className="h-5 w-5 text-forest dark:text-sage" />
              <span>Homepage Content Manager</span>
            </h2>
            <SoftPill tone={config.status === 'published' ? 'success' : 'warning'}>
              {config.status === 'published' ? 'Published' : 'Scheduled'}
            </SoftPill>
          </div>
          <p className="text-xs text-muted-text">
            Last updated <span className="tabular-nums font-medium text-ink">{config.updatedAt}</span>
            {config.scheduledFor
              ? ` · Scheduled for ${config.scheduledFor.replace('T', ' ')}`
              : ' · Drag sections on the left to reorder storefront layout'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild type="button" variant="ghost" size="sm" className="gap-1.5">
            <Link to="/" target="_blank">
              <ExternalLink className="h-3.5 w-3.5" />
              View live
            </Link>
          </Button>
          <Input
            type="datetime-local"
            value={scheduleDate}
            onChange={(e) => setScheduleDate(e.target.value)}
            aria-label="Schedule publish date and time"
            className="h-9 w-full sm:w-44 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => void handlePublish('scheduled')}
            className="gap-1.5"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>Schedule</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() => void handlePublish('published')}
            className="gap-1.5"
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Publish</span>
          </Button>
        </div>
      </div>

      {/* Split Screen: Left Section Cards + Active Editor / Right Device Frame Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Draggable Sections + Inline Inspector */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-[24px] border border-line bg-surface p-4 space-y-3 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-medium text-ink">Page Sections</h3>
                <p className="text-[11px] text-muted-text">
                  Drag to reorder, toggle visibility, or select a section to edit
                </p>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-muted-text">
                {config.sectionsOrder.filter((s) => s.visible).length}/{config.sectionsOrder.length} active
              </span>
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={config.sectionsOrder.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {config.sectionsOrder.map((sec) => (
                    <SortableSectionCard
                      key={sec.id}
                      section={sec}
                      active={editingSection === sec.id}
                      onSelect={() => setEditingSection(sec.id)}
                      onToggleVisible={() =>
                        setConfig({
                          ...config,
                          sectionsOrder: config.sectionsOrder.map((s) =>
                            s.id === sec.id ? { ...s, visible: !s.visible } : s
                          ),
                        })
                      }
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>

          {/* Active Section Form Card */}
          <div className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 space-y-3.5 text-xs shadow-card">
            {editingSection === 'announcement' && (
              <>
                <div>
                  <h3 className="font-display text-lg font-medium text-ink">Announcement Bar</h3>
                  <p className="text-[11px] text-muted-text">
                    Rotating top-bar messages displayed above navigation
                  </p>
                </div>
                <div className="space-y-2">
                  {config.announcementMessages.map((msg, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={msg}
                        onChange={(e) => {
                          const next = [...config.announcementMessages];
                          next[i] = e.target.value;
                          setConfig({ ...config, announcementMessages: next });
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setConfig({
                            ...config,
                            announcementMessages: config.announcementMessages.filter(
                              (_, idx) => idx !== i
                            ),
                          })
                        }
                        aria-label="Remove message"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-error" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input
                      value={newAnnouncement}
                      onChange={(e) => setNewAnnouncement(e.target.value)}
                      placeholder="Add announcement message..."
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        if (!newAnnouncement.trim()) return;
                        setConfig({
                          ...config,
                          announcementMessages: [
                            ...config.announcementMessages,
                            newAnnouncement.trim(),
                          ],
                        });
                        setNewAnnouncement('');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}

            {editingSection === 'hero' && (
              <>
                <div>
                  <h3 className="font-display text-lg font-medium text-ink">
                    Hero Showcase &amp; Floating Cards
                  </h3>
                  <p className="text-[11px] text-muted-text">
                    Primary headline, editorial image, and CTA destination
                  </p>
                </div>
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label>Eyebrow Label</Label>
                    <Input
                      value={config.hero.eyebrow}
                      onChange={(e) =>
                        setConfig({ ...config, hero: { ...config.hero, eyebrow: e.target.value } })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Headline Line 1</Label>
                      <Input
                        value={config.hero.headlineLine1}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            hero: { ...config.hero, headlineLine1: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Line 2 (Italic)</Label>
                      <Input
                        value={config.hero.headlineLine2Italic}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            hero: { ...config.hero, headlineLine2Italic: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Subtitle</Label>
                    <Input
                      value={config.hero.subtitle}
                      onChange={(e) =>
                        setConfig({ ...config, hero: { ...config.hero, subtitle: e.target.value } })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>CTA Label</Label>
                      <Input
                        value={config.hero.ctaLabel}
                        onChange={(e) =>
                          setConfig({ ...config, hero: { ...config.hero, ctaLabel: e.target.value } })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>CTA Link</Label>
                      <Input
                        value={config.hero.ctaUrl}
                        onChange={(e) =>
                          setConfig({ ...config, hero: { ...config.hero, ctaUrl: e.target.value } })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Hero Image URL</Label>
                    <Input
                      value={config.hero.imageUrl}
                      onChange={(e) =>
                        setConfig({ ...config, hero: { ...config.hero, imageUrl: e.target.value } })
                      }
                      className="font-mono text-[11px]"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.hero.showFloatingCards}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          hero: { ...config.hero, showFloatingCards: e.target.checked },
                        })
                      }
                      className="accent-[var(--token-forest)]"
                    />
                    <span className="font-medium text-ink">
                      Show Floating Product Card on Hero Image
                    </span>
                  </label>
                </div>
              </>
            )}

            {editingSection === 'categories' && (
              <>
                <h3 className="font-display text-lg font-medium text-ink">Category Tiles</h3>
                <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
                  {config.categoryTiles.map((tile, i) => (
                    <div
                      key={tile.id}
                      className="p-2.5 rounded-[14px] border border-line bg-surface-subtle/40 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={tile.title}
                          onChange={(e) => {
                            const next = [...config.categoryTiles];
                            next[i] = { ...tile, title: e.target.value };
                            setConfig({ ...config, categoryTiles: next });
                          }}
                        />
                        <Input
                          value={tile.subtitle}
                          onChange={(e) => {
                            const next = [...config.categoryTiles];
                            next[i] = { ...tile, subtitle: e.target.value };
                            setConfig({ ...config, categoryTiles: next });
                          }}
                        />
                      </div>
                      <Input
                        value={tile.imageUrl}
                        placeholder="Image URL"
                        onChange={(e) => {
                          const next = [...config.categoryTiles];
                          next[i] = { ...tile, imageUrl: e.target.value };
                          setConfig({ ...config, categoryTiles: next });
                        }}
                        className="font-mono text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            {editingSection === 'promo-banner' && (
              <>
                <h3 className="font-display text-lg font-medium text-ink">
                  Promo Banner &amp; Countdown
                </h3>
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label>Eyebrow</Label>
                    <Input
                      value={config.promoBanner.eyebrow}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          promoBanner: { ...config.promoBanner, eyebrow: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Headline</Label>
                    <Input
                      value={config.promoBanner.title}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          promoBanner: { ...config.promoBanner, title: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Description</Label>
                    <Input
                      value={config.promoBanner.text}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          promoBanner: { ...config.promoBanner, text: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label>Button Label</Label>
                      <Input
                        value={config.promoBanner.buttonLabel}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            promoBanner: { ...config.promoBanner, buttonLabel: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Countdown End</Label>
                      <Input
                        type="datetime-local"
                        value={config.promoBanner.countdownEnd}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            promoBanner: { ...config.promoBanner, countdownEnd: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {(editingSection === 'featured' || editingSection === 'new-arrivals') && (
              <>
                <h3 className="font-display text-lg font-medium text-ink">
                  Featured &amp; New Arrivals Rules
                </h3>
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label>New Arrivals Selection Rule</Label>
                    <select
                      value={config.newArrivalsRule}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          newArrivalsRule: e.target.value as HomepageContentConfig['newArrivalsRule'],
                        })
                      }
                      className="w-full h-10 rounded-[12px] border border-line bg-surface px-3 text-ink"
                    >
                      <option value="latest">Auto: Most recently added</option>
                      <option value="tagged-new">Auto: Products tagged &quot;new&quot;</option>
                      <option value="manual">Manual selection below</option>
                    </select>
                  </div>

                  <Label className="block pt-1">
                    Featured Products ({config.featuredProductIds.length})
                  </Label>
                  <div className="max-h-52 overflow-y-auto space-y-1 border border-line rounded-[14px] p-2">
                    {products.slice(0, 12).map((p) => {
                      const checked = config.featuredProductIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[10px] hover:bg-surface-tint cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  featuredProductIds: e.target.checked
                                    ? [...config.featuredProductIds, p.id]
                                    : config.featuredProductIds.filter((id) => id !== p.id),
                                })
                              }
                              className="accent-[var(--token-forest)]"
                            />
                            <span className="truncate font-medium text-ink">{p.title}</span>
                          </span>
                          <span className="tabular-nums text-muted-text shrink-0">${p.price}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {editingSection === 'newsletter' && (
              <>
                <h3 className="font-display text-lg font-medium text-ink">
                  Newsletter Section Copy
                </h3>
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label>Title</Label>
                    <Input
                      value={config.newsletter.title}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          newsletter: { ...config.newsletter, title: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Subtitle</Label>
                    <Input
                      value={config.newsletter.subtitle}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          newsletter: { ...config.newsletter, subtitle: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Button Label</Label>
                    <Input
                      value={config.newsletter.buttonLabel}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          newsletter: { ...config.newsletter, buttonLabel: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>
              </>
            )}

            {editingSection === 'trust-row' && (
              <>
                <h3 className="font-display text-lg font-medium text-ink">Trust Guarantees Row</h3>
                <div className="space-y-2">
                  {config.trustRow.map((tr, i) => (
                    <div key={tr.id} className="grid grid-cols-2 gap-2">
                      <Input
                        value={tr.title}
                        onChange={(e) => {
                          const next = [...config.trustRow];
                          next[i] = { ...tr, title: e.target.value };
                          setConfig({ ...config, trustRow: next });
                        }}
                      />
                      <Input
                        value={tr.subtitle}
                        onChange={(e) => {
                          const next = [...config.trustRow];
                          next[i] = { ...tr, subtitle: e.target.value };
                          setConfig({ ...config, trustRow: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Device Frame Live Preview */}
        <div className="xl:col-span-7 xl:sticky xl:top-20 rounded-[24px] border border-line bg-surface-subtle/60 p-3 sm:p-4 space-y-3 shadow-card">
          {/* Preview Toolbar + Desktop / Mobile Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <span className="text-xs font-semibold text-ink">Storefront Live Preview</span>
              <span className="ms-2 text-[11px] font-mono text-muted-text">lumora.store/</span>
            </div>

            <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  previewDevice === 'desktop'
                    ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  previewDevice === 'mobile'
                    ? 'bg-forest text-white dark:bg-sage dark:text-ink'
                    : 'text-muted-text hover:text-ink'
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          {/* Device Frame Container */}
          <div className="flex justify-center overflow-x-auto py-1">
            <div
              className={cn(
                'bg-cream text-ink overflow-hidden transition-all duration-300',
                isMobilePreview
                  ? 'w-full max-w-[360px] rounded-[28px] sm:rounded-[36px] border-[4px] sm:border-[6px] border-ink/85 shadow-floating'
                  : 'w-full rounded-[20px] border border-line shadow-card'
              )}
            >
              {/* Device Top Bezel / Browser Chrome */}
              {isMobilePreview ? (
                <div className="bg-surface border-b border-line px-4 pt-2 pb-2.5">
                  <div className="w-16 h-1.5 rounded-full bg-line mx-auto mb-2.5" />
                  <div className="flex items-center justify-between text-ink">
                    <Menu className="h-4 w-4 text-muted-text" />
                    <span className="font-display text-sm tracking-[0.22em] font-semibold">
                      LUMORA
                    </span>
                    <ShoppingBag className="h-4 w-4 text-muted-text" />
                  </div>
                </div>
              ) : (
                <div className="px-4 py-2.5 bg-surface border-b border-line flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-line" />
                    <span className="h-2.5 w-2.5 rounded-full bg-line" />
                    <span className="h-2.5 w-2.5 rounded-full bg-line" />
                  </div>
                  <div className="rounded-full bg-surface-subtle border border-line px-3 py-0.5 font-mono text-[10px] text-muted-text">
                    https://lumora.store/
                  </div>
                  <span className="font-display text-xs tracking-[0.18em] font-semibold text-ink">
                    LUMORA
                  </span>
                </div>
              )}

              {/* Announcement Bar Preview (respects announcement section visibility) */}
              {announcementVisible && (
                <div
                  onClick={() => setEditingSection('announcement')}
                  className={cn(
                    'bg-forest text-white text-[10px] py-1.5 px-3 text-center truncate cursor-pointer transition-opacity hover:opacity-95',
                    editingSection === 'announcement' && 'ring-2 ring-inset ring-blush'
                  )}
                >
                  {config.announcementMessages[0] || 'Announcement bar active'}
                </div>
              )}

              {/* Scrollable Storefront Sections */}
              <div className="p-3.5 space-y-3.5 max-h-[640px] overflow-y-auto">
                {config.sectionsOrder
                  .filter((s) => s.visible && s.id !== 'announcement')
                  .map((sec) => {
                    const isFocused = editingSection === sec.id;
                    const focusRing = isFocused
                      ? 'ring-2 ring-forest/40 dark:ring-sage/50'
                      : 'hover:ring-1 hover:ring-forest/20';

                    if (sec.id === 'hero') {
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setEditingSection('hero')}
                          className={cn(
                            'rounded-[20px] bg-surface-tint border border-line p-4 grid gap-4 items-center relative cursor-pointer transition-all',
                            isMobilePreview ? 'grid-cols-1 text-center' : 'sm:grid-cols-12',
                            focusRing
                          )}
                        >
                          <div className={cn('space-y-2', !isMobilePreview && 'sm:col-span-7')}>
                            <p className="text-[9px] uppercase tracking-[0.2em] text-muted-text">
                              {config.hero.eyebrow}
                            </p>
                            <p className="font-display text-2xl leading-tight font-medium text-ink">
                              {config.hero.headlineLine1}
                              <br />
                              <span className="italic">{config.hero.headlineLine2Italic}</span>
                            </p>
                            <p className="text-[11px] text-muted-text">{config.hero.subtitle}</p>
                            <span className="inline-flex items-center gap-1 rounded-full bg-forest text-white px-3.5 py-1.5 text-[10px] font-medium">
                              {config.hero.ctaLabel} <ArrowRight className="h-3 w-3" />
                            </span>
                          </div>
                          <div
                            className={cn(
                              'relative flex justify-center',
                              !isMobilePreview && 'sm:col-span-5'
                            )}
                          >
                            <img
                              src={config.hero.imageUrl}
                              alt="Hero preview"
                              className="w-32 h-40 object-cover rounded-t-full border border-line"
                            />
                            {config.hero.showFloatingCards && floatingProducts[0] && (
                              <div className="absolute -bottom-2 end-2 bg-surface rounded-[12px] p-1.5 shadow-floating border border-line w-24 text-[9px] text-start">
                                <img
                                  src={floatingProducts[0].images[0]?.url}
                                  alt={floatingProducts[0].title}
                                  className="w-full h-10 object-cover rounded-[8px]"
                                />
                                <p className="font-semibold truncate mt-1 text-ink">
                                  {floatingProducts[0].title}
                                </p>
                                <p className="text-forest tabular-nums">
                                  ${floatingProducts[0].price}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (sec.id === 'categories') {
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setEditingSection('categories')}
                          className={cn(
                            'rounded-[20px] bg-surface p-3.5 border border-line cursor-pointer transition-all',
                            focusRing
                          )}
                        >
                          <p className="font-display text-base font-medium mb-2.5 text-ink">
                            Shop by Category
                          </p>
                          <div
                            className={cn(
                              'grid gap-2',
                              isMobilePreview ? 'grid-cols-3' : 'grid-cols-5'
                            )}
                          >
                            {config.categoryTiles.map((t) => (
                              <div key={t.id} className="text-center space-y-1">
                                <img
                                  src={t.imageUrl}
                                  alt={t.title}
                                  className="w-11 h-11 rounded-full object-cover mx-auto border border-line"
                                />
                                <p className="text-[10px] font-medium truncate text-ink">
                                  {t.title}
                                </p>
                                <p className="text-[9px] text-muted-text truncate">{t.subtitle}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (sec.id === 'promo-banner') {
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setEditingSection('promo-banner')}
                          className={cn(
                            'rounded-[20px] bg-forest text-white p-4 flex items-center justify-between gap-3 cursor-pointer transition-all',
                            isMobilePreview && 'flex-col text-center',
                            focusRing
                          )}
                        >
                          <div className="space-y-1">
                            <p className="text-[9px] uppercase tracking-widest text-blush">
                              {config.promoBanner.eyebrow} · Ends{' '}
                              {config.promoBanner.countdownEnd.slice(0, 10)}
                            </p>
                            <p className="font-display text-xl font-medium text-white">
                              {config.promoBanner.title}
                            </p>
                            <p className="text-[11px] text-white/80">{config.promoBanner.text}</p>
                            <span className="inline-block mt-1 px-3 py-1 rounded-full bg-blush text-ink text-[10px] font-semibold">
                              {config.promoBanner.buttonLabel}
                            </span>
                          </div>
                          <div className="w-14 h-14 rounded-full bg-blush text-ink flex flex-col items-center justify-center shrink-0 text-center">
                            <span className="text-[8px] uppercase">Up to</span>
                            <span className="font-display text-base font-semibold leading-none">
                              40%
                            </span>
                            <span className="text-[8px] uppercase">Off</span>
                          </div>
                        </div>
                      );
                    }

                    if (sec.id === 'featured' || sec.id === 'new-arrivals') {
                      const list = sec.id === 'featured' ? featuredProducts : products.slice(0, 4);
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setEditingSection(sec.id)}
                          className={cn(
                            'rounded-[20px] bg-surface p-3.5 border border-line space-y-2 cursor-pointer transition-all',
                            focusRing
                          )}
                        >
                          <p className="font-display text-base font-medium text-ink">
                            {sec.id === 'featured'
                              ? 'Featured Collection'
                              : `New Arrivals (${config.newArrivalsRule})`}
                          </p>
                          <div
                            className={cn(
                              'grid gap-2',
                              isMobilePreview ? 'grid-cols-2' : 'grid-cols-4'
                            )}
                          >
                            {list.slice(0, 4).map((p) => (
                              <div
                                key={p.id}
                                className="rounded-[14px] bg-surface-subtle/50 p-1.5 border border-line"
                              >
                                <img
                                  src={p.images[0]?.url}
                                  alt={p.title}
                                  className="w-full h-16 object-cover rounded-[10px]"
                                />
                                <p className="text-[10px] font-medium truncate mt-1 text-ink">
                                  {p.title}
                                </p>
                                <p className="text-[9px] text-muted-text tabular-nums">${p.price}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (sec.id === 'newsletter') {
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setEditingSection('newsletter')}
                          className={cn(
                            'rounded-[20px] bg-blush-soft border border-blush p-3.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-all',
                            isMobilePreview && 'flex-col text-center',
                            focusRing
                          )}
                        >
                          <div>
                            <p className="font-display text-base font-medium text-ink">
                              {config.newsletter.title}
                            </p>
                            <p className="text-[10px] text-ink/80">{config.newsletter.subtitle}</p>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-forest text-white text-[10px] font-medium">
                            {config.newsletter.buttonLabel}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={sec.id}
                        onClick={() => setEditingSection('trust-row')}
                        className={cn(
                          'rounded-[16px] bg-surface p-3 border border-line grid gap-2 cursor-pointer transition-all',
                          isMobilePreview ? 'grid-cols-2' : 'grid-cols-4',
                          focusRing
                        )}
                      >
                        {config.trustRow.map((tr) => (
                          <div key={tr.id} className="text-[9px]">
                            <p className="font-semibold text-ink">{tr.title}</p>
                            <p className="text-muted-text">{tr.subtitle}</p>
                          </div>
                        ))}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
