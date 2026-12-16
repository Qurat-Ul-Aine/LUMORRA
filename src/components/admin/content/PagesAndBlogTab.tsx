import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  History,
  Plus,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { saveBlogPost, saveCmsPage } from '@/src/api/admin/contentFinanceApi';
import {
  AdminListTemplate,
  AdminThumb,
  SoftPill,
} from '@/src/components/admin/AdminListTemplate';
import { DataTableColumn } from '@/src/components/admin/DataTable';
import { RichTextEditor } from '@/src/components/admin/RichTextEditor';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { Textarea } from '@/src/components/ui/textarea';
import { BLOG_IMAGES } from '@/src/data/images';
import { BlogPostRecord, CmsPageRecord } from '@/src/types/admin';

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* -------------------------------------------------------------------------- */
/* 1. CMS Pages List + Clean Two-Column Writing View                           */
/* -------------------------------------------------------------------------- */

interface PagesManagerTabProps {
  pages: CmsPageRecord[];
  actor: string;
  loading?: boolean;
  onPagesChange: (next: CmsPageRecord[]) => void;
}

export function PagesManagerTab({
  pages,
  actor,
  loading = false,
  onPagesChange,
}: PagesManagerTabProps) {
  const navigate = useNavigate();
  const [statusTab, setStatusTab] = useState<'all' | 'Published' | 'Draft'>('all');
  const [query, setQuery] = useState('');
  const [editingPage, setEditingPage] = useState<CmsPageRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => {
      const st = p.status || 'Published';
      if (statusTab !== 'all' && st !== statusTab) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.excerpt || '').toLowerCase().includes(q)
      );
    });
  }, [pages, statusTab, query]);

  const counts = useMemo(
    () => ({
      all: pages.length,
      Published: pages.filter((p) => (p.status || 'Published') === 'Published').length,
      Draft: pages.filter((p) => p.status === 'Draft').length,
    }),
    [pages]
  );

  const handleNewPage = () => {
    setEditingPage({
      id: `pg-${Date.now()}`,
      title: '',
      slug: '/new-page',
      status: 'Draft',
      excerpt: '',
      contentHtml: '<p>Write your page content here...</p>',
      seoTitle: '',
      seoDescription: '',
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      versions: [],
    });
  };

  const handleSave = async () => {
    if (!editingPage || !editingPage.title.trim()) {
      toast.error('Please enter a page title');
      return;
    }
    setSaving(true);
    try {
      const existing = pages.find((p) => p.id === editingPage.id);
      const normalizedSlug = editingPage.slug.startsWith('/')
        ? editingPage.slug
        : `/${slugify(editingPage.slug || editingPage.title)}`;
      const updated: CmsPageRecord = {
        ...editingPage,
        title: editingPage.title.trim(),
        slug: normalizedSlug,
        status: editingPage.status || 'Published',
        seoTitle: editingPage.seoTitle.trim() || `${editingPage.title.trim()} | Lumora`,
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        versions: existing
          ? [
              {
                id: `v-${Date.now()}`,
                savedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                author: actor,
                contentHtml: existing.contentHtml,
              },
              ...existing.versions,
            ].slice(0, 8)
          : editingPage.versions,
      };
      const next = await saveCmsPage(updated, actor);
      onPagesChange(next);
      setEditingPage(updated);
      toast.success(`Saved "${updated.title}"`);
    } finally {
      setSaving(false);
    }
  };

  if (editingPage) {
    return (
      <div className="space-y-5">
        {/* Writing View Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-line bg-surface px-4 sm:px-5 py-3.5 shadow-card">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditingPage(null)}
              className="gap-1.5 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              All pages
            </Button>
            <div className="h-5 w-px bg-line hidden sm:block" />
            <div className="min-w-0 flex items-center gap-2">
              <span className="font-display text-xl font-medium text-ink truncate">
                {editingPage.title || 'Untitled Page'}
              </span>
              <SoftPill tone={(editingPage.status || 'Published') === 'Published' ? 'success' : 'neutral'}>
                {editingPage.status || 'Published'}
              </SoftPill>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button asChild type="button" variant="outline" size="sm" className="gap-1.5">
              <Link to={editingPage.slug || '/about'} target="_blank">
                <ExternalLink className="h-3.5 w-3.5" />
                View live
              </Link>
            </Button>
            <Button type="button" size="sm" disabled={saving} onClick={handleSave} className="gap-1.5">
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save page'}
            </Button>
          </div>
        </div>

        {/* Clean Two-Column Writing View */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Writing Canvas (2/3) */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
              <div className="space-y-1.5">
                <Label>Page Title</Label>
                <Input
                  value={editingPage.title}
                  onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                  placeholder="e.g. Sustainability & Craft Standards"
                  className="font-display text-xl h-12"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <Label>URL Slug</Label>
                  <Input
                    value={editingPage.slug}
                    onChange={(e) => setEditingPage({ ...editingPage, slug: e.target.value })}
                    className="font-mono"
                    placeholder="/about"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Short Summary</Label>
                  <Input
                    value={editingPage.excerpt || ''}
                    onChange={(e) => setEditingPage({ ...editingPage, excerpt: e.target.value })}
                    placeholder="Brief description shown in admin list..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Page Body</Label>
                <RichTextEditor
                  value={editingPage.contentHtml}
                  onChange={(html) => setEditingPage({ ...editingPage, contentHtml: html })}
                />
              </div>
            </div>

            {/* Revision History */}
            <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-3 text-xs">
              <h3 className="font-display text-lg font-medium text-ink flex items-center gap-2">
                <History className="h-4 w-4 text-forest dark:text-sage" />
                <span>Revision History ({editingPage.versions.length})</span>
              </h3>
              {editingPage.versions.length === 0 ? (
                <p className="text-muted-text">
                  Previous snapshots appear automatically each time you publish edits.
                </p>
              ) : (
                <div className="space-y-2">
                  {editingPage.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[14px] border border-line bg-surface-subtle/40"
                    >
                      <span className="text-ink">
                        <span className="tabular-nums font-medium">{ver.savedAt}</span> · {ver.author}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingPage({ ...editingPage, contentHtml: ver.contentHtml });
                          toast.info('Restored previous draft into editor (click Save page to publish)');
                        }}
                      >
                        Restore
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sticky Settings Panel (1/3) */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-4 text-xs">
              <div className="border-b border-line pb-3">
                <h3 className="font-display text-lg font-medium text-ink">Page Settings</h3>
                <p className="text-[11px] text-muted-text">Visibility &amp; search listing</p>
              </div>

              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={editingPage.status || 'Published'}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      status: e.target.value as 'Published' | 'Draft',
                    })
                  }
                  className="w-full h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label>SEO Title</Label>
                <Input
                  value={editingPage.seoTitle}
                  onChange={(e) => setEditingPage({ ...editingPage, seoTitle: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <Label>Meta Description</Label>
                <Textarea
                  rows={3}
                  value={editingPage.seoDescription}
                  onChange={(e) =>
                    setEditingPage({ ...editingPage, seoDescription: e.target.value })
                  }
                  className="text-xs resize-none"
                />
              </div>

              <div className="rounded-[14px] border border-line bg-cream/70 dark:bg-surface-subtle p-3 space-y-0.5">
                <p className="text-[10px] text-muted-text truncate">
                  lumora.store{editingPage.slug || '/page'}
                </p>
                <p className="text-xs font-semibold text-forest dark:text-sage truncate">
                  {editingPage.seoTitle || `${editingPage.title || 'Page'} | Lumora`}
                </p>
                <p className="text-[11px] text-muted-text line-clamp-2">
                  {editingPage.seoDescription || editingPage.excerpt || 'Storefront informational page.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const pageColumns: DataTableColumn<CmsPageRecord>[] = [
    {
      key: 'title',
      header: 'Page',
      sortable: true,
      sortValue: (r) => r.title,
      csvValue: (r) => r.title,
      render: (r) => (
        <div className="min-w-0">
          <p className="font-semibold text-ink truncate">{r.title}</p>
          <p className="text-[11px] text-muted-text truncate">
            {r.excerpt || r.seoDescription}
          </p>
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'URL Path',
      sortValue: (r) => r.slug,
      csvValue: (r) => r.slug,
      render: (r) => (
        <span className="inline-flex rounded-md bg-surface-subtle border border-line px-2 py-0.5 font-mono text-[11px] text-muted-text">
          {r.slug}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status || 'Published',
      csvValue: (r) => r.status || 'Published',
      render: (r) => (
        <SoftPill tone={(r.status || 'Published') === 'Published' ? 'success' : 'neutral'}>
          {r.status || 'Published'}
        </SoftPill>
      ),
    },
    {
      key: 'versions',
      header: 'Revisions',
      align: 'right',
      sortValue: (r) => r.versions.length,
      csvValue: (r) => r.versions.length,
      render: (r) => <span className="tabular-nums text-muted-text">{r.versions.length}</span>,
    },
    {
      key: 'updatedAt',
      header: 'Last Updated',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.updatedAt,
      csvValue: (r) => r.updatedAt,
      render: (r) => <span className="tabular-nums text-xs text-muted-text">{r.updatedAt}</span>,
    },
  ];

  return (
    <AdminListTemplate
      title="Storefront Pages"
      description="Create and maintain informational, policy, and brand story pages."
      primaryAction={
        <Button type="button" onClick={handleNewPage} className="gap-1.5">
          <Plus className="h-4 w-4" />
          New page
        </Button>
      }
      statusTabs={[
        { id: 'all', label: 'All', count: counts.all },
        { id: 'Published', label: 'Published', count: counts.Published },
        { id: 'Draft', label: 'Draft', count: counts.Draft },
      ]}
      activeStatusTab={statusTab}
      onStatusTabChange={(id) => setStatusTab(id as 'all' | 'Published' | 'Draft')}
      data={filteredPages}
      columns={pageColumns}
      loading={loading}
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search page title or URL..."
      onRowClick={(row) => setEditingPage({ ...row, status: row.status || 'Published' })}
      rowActions={(row) => [
        {
          id: 'edit',
          label: 'Edit page',
          icon: <FileText className="h-3.5 w-3.5" />,
          onClick: () => setEditingPage({ ...row, status: row.status || 'Published' }),
        },
        {
          id: 'view',
          label: 'View on store',
          icon: <ExternalLink className="h-3.5 w-3.5" />,
          onClick: () => navigate(row.slug),
        },
      ]}
      emptyTitle="No pages match this filter"
      emptyDescription="Try adjusting your search or add a new storefront page."
      emptyAction={
        <Button type="button" onClick={handleNewPage}>
          Create page
        </Button>
      }
    />
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Blog Posts List + Clean Two-Column Writing View                          */
/* -------------------------------------------------------------------------- */

interface BlogManagerTabProps {
  posts: BlogPostRecord[];
  loading?: boolean;
  onPostsChange: (next: BlogPostRecord[]) => void;
}

export function BlogManagerTab({
  posts,
  loading = false,
  onPostsChange,
}: BlogManagerTabProps) {
  const [statusTab, setStatusTab] = useState<'all' | BlogPostRecord['status']>('all');
  const [query, setQuery] = useState('');
  const [editingPost, setEditingPost] = useState<BlogPostRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((b) => {
      if (statusTab !== 'all' && b.status !== statusTab) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.excerpt.toLowerCase().includes(q)
      );
    });
  }, [posts, statusTab, query]);

  const counts = useMemo(
    () => ({
      all: posts.length,
      Published: posts.filter((b) => b.status === 'Published').length,
      Scheduled: posts.filter((b) => b.status === 'Scheduled').length,
      Draft: posts.filter((b) => b.status === 'Draft').length,
    }),
    [posts]
  );

  const handleNewPost = () => {
    setEditingPost({
      id: `blog-${Date.now()}`,
      title: '',
      slug: '',
      category: 'Editorial',
      coverImage: BLOG_IMAGES['blog-1'].url,
      excerpt: '',
      contentHtml: '<p>Start writing your editorial story...</p>',
      seoTitle: '',
      seoDescription: '',
      status: 'Draft',
      publishDate: new Date().toISOString().split('T')[0],
    });
  };

  const handleSave = async () => {
    if (!editingPost || !editingPost.title.trim()) {
      toast.error('Please enter a post title');
      return;
    }
    setSaving(true);
    try {
      const normalized: BlogPostRecord = {
        ...editingPost,
        title: editingPost.title.trim(),
        slug: slugify(editingPost.slug || editingPost.title),
        seoTitle: editingPost.seoTitle.trim() || `${editingPost.title.trim()} | Lumora Journal`,
        seoDescription:
          editingPost.seoDescription.trim() ||
          editingPost.excerpt.trim() ||
          'Editorial story from the Lumora Journal.',
      };
      const next = await saveBlogPost(normalized);
      onPostsChange(next);
      setEditingPost(normalized);
      toast.success(`Saved article "${normalized.title}"`);
    } finally {
      setSaving(false);
    }
  };

  if (editingPost) {
    return (
      <div className="space-y-5">
        {/* Writing View Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-line bg-surface px-4 sm:px-5 py-3.5 shadow-card">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditingPost(null)}
              className="gap-1.5 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              All articles
            </Button>
            <div className="h-5 w-px bg-line hidden sm:block" />
            <div className="min-w-0 flex items-center gap-2">
              <span className="font-display text-xl font-medium text-ink truncate">
                {editingPost.title || 'Untitled Article'}
              </span>
              <SoftPill
                tone={
                  editingPost.status === 'Published'
                    ? 'success'
                    : editingPost.status === 'Scheduled'
                    ? 'warning'
                    : 'neutral'
                }
              >
                {editingPost.status}
              </SoftPill>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" size="sm" disabled={saving} onClick={handleSave} className="gap-1.5">
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save article'}
            </Button>
          </div>
        </div>

        {/* Clean Two-Column Writing View */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Writing Canvas (2/3) */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
              <div className="space-y-1.5">
                <Label>Article Title</Label>
                <Input
                  value={editingPost.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setEditingPost({
                      ...editingPost,
                      title,
                      slug: editingPost.slug || slugify(title),
                    });
                  }}
                  placeholder="e.g. Caring for Vegetable-Tanned Leather"
                  className="font-display text-xl h-12"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <Label>URL Slug</Label>
                  <Input
                    value={editingPost.slug}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, slug: slugify(e.target.value) })
                    }
                    className="font-mono"
                    placeholder="caring-for-vegetable-tanned-leather"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Excerpt</Label>
                  <Input
                    value={editingPost.excerpt}
                    onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
                    placeholder="One-sentence summary for cards & feeds..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Story Body</Label>
                <RichTextEditor
                  value={editingPost.contentHtml}
                  onChange={(html) => setEditingPost({ ...editingPost, contentHtml: html })}
                />
              </div>
            </div>
          </div>

          {/* Right Sticky Settings Panel (1/3) */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-[24px] border border-line bg-surface p-5 shadow-card space-y-4 text-xs">
              <div className="border-b border-line pb-3">
                <h3 className="font-display text-lg font-medium text-ink">Publishing Settings</h3>
                <p className="text-[11px] text-muted-text">Schedule, cover image, &amp; SEO</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>Status</Label>
                  <select
                    value={editingPost.status}
                    onChange={(e) =>
                      setEditingPost({
                        ...editingPost,
                        status: e.target.value as BlogPostRecord['status'],
                      })
                    }
                    className="w-full h-10 rounded-[12px] border border-line bg-surface px-2.5 text-ink"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Published">Published</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Publish Date</Label>
                  <Input
                    type="date"
                    value={editingPost.publishDate}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, publishDate: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Category</Label>
                <Input
                  value={editingPost.category}
                  onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                  placeholder="Craft & Care"
                />
              </div>

              <div className="space-y-2 border-t border-line pt-3">
                <Label>Cover Image</Label>
                {editingPost.coverImage && (
                  <img
                    src={editingPost.coverImage}
                    alt={editingPost.title || 'Cover'}
                    className="w-full aspect-[16/9] object-cover rounded-[14px] border border-line"
                  />
                )}
                <Input
                  value={editingPost.coverImage}
                  onChange={(e) =>
                    setEditingPost({ ...editingPost, coverImage: e.target.value })
                  }
                  className="font-mono text-[11px]"
                />
              </div>

              <div className="space-y-2.5 border-t border-line pt-3">
                <p className="eyebrow text-[10px] text-forest dark:text-sage">SEO Preview</p>
                <div className="space-y-1">
                  <Label>SEO Title</Label>
                  <Input
                    value={editingPost.seoTitle}
                    onChange={(e) => setEditingPost({ ...editingPost, seoTitle: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Meta Description</Label>
                  <Textarea
                    rows={2}
                    value={editingPost.seoDescription}
                    onChange={(e) =>
                      setEditingPost({ ...editingPost, seoDescription: e.target.value })
                    }
                    className="text-xs resize-none"
                  />
                </div>
                <div className="rounded-[14px] border border-line bg-cream/70 dark:bg-surface-subtle p-3 space-y-0.5">
                  <p className="text-[10px] text-muted-text truncate">
                    lumora.store › journal › {editingPost.slug || 'article'}
                  </p>
                  <p className="text-xs font-semibold text-forest dark:text-sage truncate">
                    {editingPost.seoTitle || `${editingPost.title || 'Article'} | Lumora Journal`}
                  </p>
                  <p className="text-[11px] text-muted-text line-clamp-2">
                    {editingPost.seoDescription || editingPost.excerpt || 'Lumora Journal editorial.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const blogColumns: DataTableColumn<BlogPostRecord>[] = [
    {
      key: 'title',
      header: 'Article',
      sortable: true,
      sortValue: (r) => r.title,
      csvValue: (r) => r.title,
      render: (r) => (
        <div className="flex items-center gap-3 min-w-0">
          <AdminThumb src={r.coverImage} alt={r.title} className="h-11 w-14 rounded-[10px]" />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">{r.title}</p>
            <p className="text-[11px] text-muted-text truncate">{r.excerpt}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (r) => r.category,
      csvValue: (r) => r.category,
      render: (r) => <SoftPill tone="neutral">{r.category}</SoftPill>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      csvValue: (r) => r.status,
      render: (r) => (
        <SoftPill
          tone={
            r.status === 'Published' ? 'success' : r.status === 'Scheduled' ? 'warning' : 'neutral'
          }
        >
          {r.status}
        </SoftPill>
      ),
    },
    {
      key: 'publishDate',
      header: 'Publish Date',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.publishDate,
      csvValue: (r) => r.publishDate,
      render: (r) => <span className="tabular-nums text-xs text-muted-text">{r.publishDate}</span>,
    },
  ];

  return (
    <AdminListTemplate
      title="Journal & Blog"
      description="Publish editorial lookbooks, garment care guides, and studio stories."
      primaryAction={
        <Button type="button" onClick={handleNewPost} className="gap-1.5">
          <Plus className="h-4 w-4" />
          New post
        </Button>
      }
      statusTabs={[
        { id: 'all', label: 'All', count: counts.all },
        { id: 'Published', label: 'Published', count: counts.Published },
        { id: 'Scheduled', label: 'Scheduled', count: counts.Scheduled },
        { id: 'Draft', label: 'Draft', count: counts.Draft },
      ]}
      activeStatusTab={statusTab}
      onStatusTabChange={(id) => setStatusTab(id as 'all' | BlogPostRecord['status'])}
      data={filteredPosts}
      columns={blogColumns}
      loading={loading}
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder="Search articles or categories..."
      onRowClick={(row) => setEditingPost(row)}
      rowActions={(row) => [
        {
          id: 'edit',
          label: 'Open writing editor',
          icon: <BookOpen className="h-3.5 w-3.5" />,
          onClick: () => setEditingPost(row),
        },
      ]}
      emptyTitle="No articles match this status"
      emptyDescription="Draft a new journal story to engage returning customers."
      emptyAction={
        <Button type="button" onClick={handleNewPost}>
          Write first post
        </Button>
      }
    />
  );
}
