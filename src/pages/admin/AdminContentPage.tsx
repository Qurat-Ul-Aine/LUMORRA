import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  BookOpen,
  Compass,
  FileText,
  GripVertical,
  HelpCircle,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getBlogPosts,
  getCmsPages,
  getFaqs,
  getMediaLibrary,
  getNavMenus,
  saveFaqs,
} from '@/src/api/admin/contentFinanceApi';
import { SoftPill } from '@/src/components/admin/AdminListTemplate';
import { MediaLibraryTab } from '@/src/components/admin/content/MediaLibraryTab';
import { NavigationBuilderTab } from '@/src/components/admin/content/NavigationBuilderTab';
import { BlogManagerTab, PagesManagerTab } from '@/src/components/admin/content/PagesAndBlogTab';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { cn } from '@/src/lib/utils';
import { BlogPostRecord, CmsPageRecord, FaqItem, MediaAsset, NavMenuItem } from '@/src/types/admin';

type ContentTab = 'pages' | 'faqs' | 'blog' | 'menus' | 'media';

function SortableFaqCard({
  faq,
  onDelete,
}: {
  faq: FaqItem;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: faq.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="rounded-[24px] border border-line bg-surface shadow-card p-4 flex items-start justify-between gap-3 text-xs"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-muted-text cursor-grab min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0"
          aria-label={`Reorder FAQ ${faq.question}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <SoftPill tone="neutral" className="uppercase tracking-wider">
            {faq.category}
          </SoftPill>
          <p className="font-semibold text-sm text-ink mt-1.5">{faq.question}</p>
          <p className="text-muted-text mt-0.5 leading-relaxed">{faq.answer}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDelete}
        className="text-error h-9 w-9 inline-flex items-center justify-center shrink-0 cursor-pointer rounded-full hover:bg-error-soft"
        aria-label="Delete FAQ"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

export function AdminContentPage() {
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Julian Brooks';
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<ContentTab>('pages');
  const [loading, setLoading] = useState(true);

  const [pages, setPages] = useState<CmsPageRecord[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [newFaq, setNewFaq] = useState({
    category: 'Orders & Shipping' as FaqItem['category'],
    question: '',
    answer: '',
  });
  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [menus, setMenus] = useState<{ header: NavMenuItem[]; footer: NavMenuItem[] }>({
    header: [],
    footer: [],
  });
  const [media, setMedia] = useState<MediaAsset[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (
      requested === 'pages' ||
      requested === 'faqs' ||
      requested === 'blog' ||
      requested === 'menus' ||
      requested === 'media'
    ) {
      setTab(requested);
    }
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    Promise.all([getCmsPages(), getFaqs(), getBlogPosts(), getNavMenus(), getMediaLibrary()])
      .then(([p, f, b, m, med]) => {
        setPages(p);
        setFaqs(f);
        setPosts(b);
        setMenus(m);
        setMedia(med);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleFaqDrag = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = faqs.findIndex((f) => f.id === active.id);
    const newIdx = faqs.findIndex((f) => f.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    const next = arrayMove(faqs, oldIdx, newIdx);
    setFaqs(next);
    await saveFaqs(next);
    toast.success('FAQ order saved');
  };

  const handleAddFaq = async () => {
    if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
    const item: FaqItem = {
      id: `faq-${Date.now()}`,
      category: newFaq.category,
      question: newFaq.question.trim(),
      answer: newFaq.answer.trim(),
      order: faqs.length,
    };
    const next = await saveFaqs([...faqs, item]);
    setFaqs(next);
    setNewFaq({ category: 'Orders & Shipping', question: '', answer: '' });
    toast.success('FAQ item added');
  };

  const tabs: { id: ContentTab; label: string; icon: typeof FileText; count?: number }[] = [
    { id: 'pages', label: 'Pages', icon: FileText, count: pages.length },
    { id: 'blog', label: 'Blog & Journal', icon: BookOpen, count: posts.length },
    { id: 'menus', label: 'Navigation', icon: Compass },
    { id: 'media', label: 'Media Library', icon: ImageIcon, count: media.length },
    { id: 'faqs', label: 'FAQ Manager', icon: HelpCircle, count: faqs.length },
  ];

  return (
    <div className="space-y-6">
      {/* Top Content Switcher */}
      <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSearchParams({ tab: t.id });
              }}
              className={cn(
                'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] lg:min-h-0',
                active
                  ? 'text-forest dark:text-sage font-semibold'
                  : 'text-muted-text hover:text-ink'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                    active
                      ? 'bg-forest-soft text-forest dark:bg-forest/25 dark:text-sage'
                      : 'bg-surface-subtle text-muted-text'
                  )}
                >
                  {t.count}
                </span>
              )}
              {active && (
                <span className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-forest dark:bg-sage" />
              )}
            </button>
          );
        })}
      </div>

      {tab === 'pages' && (
        <PagesManagerTab
          pages={pages}
          actor={actor}
          loading={loading}
          onPagesChange={setPages}
        />
      )}

      {tab === 'blog' && (
        <BlogManagerTab posts={posts} loading={loading} onPostsChange={setPosts} />
      )}

      {tab === 'menus' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Navigation
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Manage header and footer navigation trees and preview storefront menus live.
            </p>
          </div>
          <NavigationBuilderTab menus={menus} onMenusChange={setMenus} />
        </div>
      )}

      {tab === 'media' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              Media Library
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Organize product photography, editorial visuals, alt text, and placement tags.
            </p>
          </div>
          <MediaLibraryTab media={media} onMediaChange={setMedia} />
        </div>
      )}

      {tab === 'faqs' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              FAQ Manager
            </h1>
            <p className="text-sm text-muted-text mt-1">
              Curate customer help topics and drag entries to control storefront display order.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3 text-xs">
              <h2 className="font-display text-2xl font-medium text-ink">Add FAQ Entry</h2>
              <select
                value={newFaq.category}
                onChange={(e) =>
                  setNewFaq({ ...newFaq, category: e.target.value as FaqItem['category'] })
                }
                className="w-full h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint text-ink px-3 cursor-pointer"
              >
                <option value="Orders & Shipping">Orders &amp; Shipping</option>
                <option value="Returns">Returns</option>
                <option value="Sizing & Care">Sizing &amp; Care</option>
                <option value="Loyalty">Loyalty</option>
              </select>
              <Input
                value={newFaq.question}
                onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                placeholder="Customer question..."
              />
              <textarea
                value={newFaq.answer}
                onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                rows={4}
                placeholder="Clear answer..."
                className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 text-xs"
              />
              <Button type="button" onClick={() => void handleAddFaq()} className="w-full gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add FAQ
              </Button>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleFaqDrag}
              >
                <SortableContext items={faqs.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                  {faqs.map((faq) => (
                    <SortableFaqCard
                      key={faq.id}
                      faq={faq}
                      onDelete={async () => {
                        setFaqs(await saveFaqs(faqs.filter((f) => f.id !== faq.id)));
                        toast.success('FAQ deleted');
                      }}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
