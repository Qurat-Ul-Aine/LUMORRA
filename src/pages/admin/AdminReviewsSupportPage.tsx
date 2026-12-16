import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Flag,
  HelpCircle,
  Inbox,
  MessageSquare,
  Plus,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteAdminProductQuestion,
  getAdminProductQuestions,
  getModerationReviews,
  getSupportTickets,
  saveAdminProductQuestion,
  saveReviewModerationPatch,
  saveSupportTickets,
} from '@/src/api/admin/analyticsApi';
import {
  AdminAvatar,
  AdminListTemplate,
  AdminThumb,
  SoftPill,
} from '@/src/components/admin/AdminListTemplate';
import {
  DataTableBulkAction,
  DataTableColumn,
  DataTableFilterChip,
  DataTableRowAction,
  DataTableSortOption,
  exportRowsToCsv,
} from '@/src/components/admin/DataTable';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { PRODUCTS } from '@/src/data/products';
import { cn } from '@/src/lib/utils';
import {
  AdminModerationReview,
  AdminProductQuestion,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
} from '@/src/types/admin';

const CANNED_REPLIES = [
  {
    label: 'Address Updated',
    text: 'We have updated your delivery instructions with our fulfillment team prior to courier handoff.',
  },
  {
    label: 'Gift Receipt Sent',
    text: 'Attached is a price-hidden gift receipt copy for your order. Let us know if you need anything else.',
  },
  {
    label: 'Return Label Ready',
    text: 'Your prepaid 30-day return label has been generated and sent to your account email.',
  },
];

const STAFF_LIST = ['Nadia Chen', 'Elena Vance', 'Marcus Reid', 'Julian Brooks'];

const REVIEW_SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'newest', label: 'Newest first', key: 'createdAt', dir: 'desc' },
  { id: 'rating-desc', label: 'Highest rating', key: 'rating', dir: 'desc' },
  { id: 'rating-asc', label: 'Lowest rating', key: 'rating', dir: 'asc' },
  { id: 'product-asc', label: 'Product (A–Z)', key: 'product', dir: 'asc' },
];

const TICKET_SORT_OPTIONS: DataTableSortOption[] = [
  { id: 'updated', label: 'Recently updated', key: 'updatedAt', dir: 'desc' },
  { id: 'priority', label: 'Priority (Urgent first)', key: 'priority', dir: 'desc' },
  { id: 'ticket', label: 'Ticket # (Newest)', key: 'ticketNumber', dir: 'desc' },
];

const PRIORITY_WEIGHT: Record<SupportTicketPriority, number> = {
  Urgent: 4,
  High: 3,
  Normal: 2,
  Low: 1,
};

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            'h-3.5 w-3.5',
            i <= rating ? 'fill-warning text-warning' : 'text-line'
          )}
        />
      ))}
    </div>
  );
}

export function AdminReviewsSupportPage({
  defaultTab = 'reviews',
}: {
  defaultTab?: 'reviews' | 'qa' | 'support';
}) {
  const { adminUser } = useAdminAuth();
  const actor = adminUser?.name || 'Nadia Chen';

  const [tab, setTab] = useState<'reviews' | 'qa' | 'support'>(defaultTab);
  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  // Reviews State
  const [reviews, setReviews] = useState<AdminModerationReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewStatusTab, setReviewStatusTab] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [photosFilter, setPhotosFilter] = useState('all');
  const [quickViewReview, setQuickViewReview] = useState<AdminModerationReview | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyTarget, setReplyTarget] = useState<AdminModerationReview | null>(null);

  // Q&A State
  const [questions, setQuestions] = useState<AdminProductQuestion[]>([]);
  const [qaDrafts, setQaDrafts] = useState<Record<string, string>>({});

  // Support Inbox State
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState<string>('tkt-1');
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusTab, setTicketStatusTab] = useState<string>('all');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('all');
  const [ticketAssigneeFilter, setTicketAssigneeFilter] = useState<string>('all');
  const [composerBody, setComposerBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [newTicketOpen, setNewTicketOpen] = useState(false);
  const [newTicketCustomer, setNewTicketCustomer] = useState('');
  const [newTicketEmail, setNewTicketEmail] = useState('');
  const [newTicketSubject, setNewTicketSubject] = useState('');
  const [newTicketMessage, setNewTicketMessage] = useState('');
  const [newTicketPriority, setNewTicketPriority] = useState<SupportTicketPriority>('Normal');

  useEffect(() => {
    setReviewsLoading(true);
    void getModerationReviews()
      .then(setReviews)
      .finally(() => setReviewsLoading(false));

    void getAdminProductQuestions().then((list) => {
      setQuestions(list);
      const map: Record<string, string> = {};
      list.forEach((q) => (map[q.id] = q.answer));
      setQaDrafts(map);
    });

    setTicketsLoading(true);
    void getSupportTickets()
      .then((list) => {
        setTickets(list);
        if (list[0]) setSelectedTicketId(list[0].id);
      })
      .finally(() => setTicketsLoading(false));
  }, []);

  const productThumbMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of PRODUCTS) {
      if (p.images[0]?.url) map.set(p.id, p.images[0].url);
    }
    return map;
  }, []);

  const productNames = useMemo(
    () => Array.from(new Set(reviews.map((r) => r.productTitle))).sort(),
    [reviews]
  );

  // ---------------- REVIEWS ----------------
  const reviewCounts = useMemo(
    () => ({
      all: reviews.length,
      pending: reviews.filter((r) => r.status === 'Pending').length,
      approved: reviews.filter((r) => r.status === 'Approved').length,
      rejected: reviews.filter((r) => r.status === 'Rejected').length,
      featured: reviews.filter((r) => r.featured).length,
    }),
    [reviews]
  );

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return reviews.filter((r) => {
      if (reviewStatusTab === 'pending' && r.status !== 'Pending') return false;
      if (reviewStatusTab === 'approved' && r.status !== 'Approved') return false;
      if (reviewStatusTab === 'rejected' && r.status !== 'Rejected') return false;
      if (reviewStatusTab === 'featured' && !r.featured) return false;

      if (ratingFilter !== 'all' && String(r.rating) !== ratingFilter) return false;
      if (productFilter !== 'all' && r.productTitle !== productFilter) return false;
      if (photosFilter === 'with-photos' && (!r.photos || r.photos.length === 0)) return false;

      if (q) {
        const hay = `${r.productTitle} ${r.authorName} ${r.title} ${r.comment} ${r.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, reviewSearch, reviewStatusTab, ratingFilter, productFilter, photosFilter]);

  const reviewFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (ratingFilter !== 'all') {
      chips.push({
        id: 'rating',
        label: `Rating: ${ratingFilter} stars`,
        onRemove: () => setRatingFilter('all'),
      });
    }
    if (productFilter !== 'all') {
      chips.push({
        id: 'product',
        label: `Product: ${productFilter}`,
        onRemove: () => setProductFilter('all'),
      });
    }
    if (photosFilter === 'with-photos') {
      chips.push({
        id: 'photos',
        label: 'Photos: Customer attachments only',
        onRemove: () => setPhotosFilter('all'),
      });
    }
    return chips;
  }, [ratingFilter, productFilter, photosFilter]);

  const resetReviewFilters = () => {
    setReviewSearch('');
    setReviewStatusTab('all');
    setRatingFilter('all');
    setProductFilter('all');
    setPhotosFilter('all');
  };

  const patchReview = async (id: string, patch: Partial<AdminModerationReview>, msg: string) => {
    const next = await saveReviewModerationPatch(id, patch);
    setReviews(next);
    if (quickViewReview?.id === id) {
      const updated = next.find((r) => r.id === id) || null;
      setQuickViewReview(updated);
    }
    toast.success(msg);
  };

  const handleBulkReviewAction = async (
    ids: string[],
    patch: Partial<AdminModerationReview>,
    label: string
  ) => {
    let latest = reviews;
    for (const id of ids) {
      latest = await saveReviewModerationPatch(id, patch);
    }
    setReviews(latest);
    toast.success(`${ids.length} review(s) ${label}`);
  };

  const handleSavePublicReply = async (e: React.FormEvent, targetOverride?: AdminModerationReview) => {
    e.preventDefault();
    const target = targetOverride || replyTarget;
    if (!target) return;
    await patchReview(
      target.id,
      { publicReply: replyText.trim(), status: 'Approved' },
      'Public reply published'
    );
    setReplyTarget(null);
    if (!targetOverride) setReplyText('');
  };

  const reviewColumns: DataTableColumn<AdminModerationReview>[] = [
    {
      key: 'product',
      header: 'Product & Author',
      sortable: true,
      sortValue: (r) => r.productTitle,
      csvValue: (r) => `${r.productTitle} — ${r.authorName}`,
      render: (r) => (
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <AdminThumb src={productThumbMap.get(r.productId)} alt={r.productTitle} />
          <div className="min-w-0">
            <p className="font-semibold text-ink truncate">{r.productTitle}</p>
            <p className="text-[11px] text-muted-text truncate">
              {r.authorName} · {r.createdAt}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Rating & Review',
      sortable: true,
      sortValue: (r) => r.rating,
      csvValue: (r) => `${r.rating}/5 - ${r.title}: ${r.comment}`,
      render: (r) => (
        <div className="max-w-[300px] space-y-1">
          <div className="flex items-center gap-2">
            <StarRow rating={r.rating} />
            {r.featured && <SoftPill tone="warning">Featured</SoftPill>}
            {r.reported && <SoftPill tone="error">Reported</SoftPill>}
          </div>
          <p className="font-medium text-ink truncate">{r.title}</p>
          <p className="text-[11px] text-muted-text truncate">{r.comment}</p>
        </div>
      ),
    },
    {
      key: 'photos',
      header: 'Photos',
      csvValue: (r) => r.photos?.length || 0,
      render: (r) =>
        r.photos && r.photos.length > 0 ? (
          <div className="flex items-center gap-1">
            {r.photos.slice(0, 3).map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt="Buyer review attachment"
                className="w-8 h-8 rounded-[8px] object-cover border border-line bg-surface-subtle shrink-0"
              />
            ))}
            {r.photos.length > 3 && (
              <span className="text-[10px] font-semibold text-muted-text ps-0.5 tabular-nums">
                +{r.photos.length - 3}
              </span>
            )}
          </div>
        ) : (
          <span className="text-muted-text text-xs">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Submitted',
      sortable: true,
      sortValue: (r) => r.createdAt,
      csvValue: (r) => r.createdAt,
      defaultHidden: true,
      render: (r) => <span className="tabular-nums text-muted-text">{r.createdAt}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      csvValue: (r) => r.status,
      render: (r) => (
        <SoftPill
          tone={
            r.status === 'Approved'
              ? 'success'
              : r.status === 'Rejected'
                ? 'error'
                : 'warning'
          }
        >
          {r.status}
        </SoftPill>
      ),
    },
    {
      key: 'moderate',
      header: 'Moderate',
      align: 'right',
      render: (r) => (
        <div
          className="inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={r.status === 'Approved'}
            onClick={() => void patchReview(r.id, { status: 'Approved' }, 'Review approved')}
            className="h-7 px-2.5 text-[11px] gap-1 text-forest dark:text-sage border-forest/25 hover:bg-forest-soft"
          >
            <Check className="h-3 w-3" />
            <span>Approve</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={r.status === 'Rejected'}
            onClick={() => void patchReview(r.id, { status: 'Rejected' }, 'Review rejected')}
            className="h-7 px-2.5 text-[11px] gap-1 text-error border-error-border hover:bg-error-soft"
          >
            <X className="h-3 w-3" />
            <span>Reject</span>
          </Button>
        </div>
      ),
    },
  ];

  const reviewRowActions = (r: AdminModerationReview): DataTableRowAction[] => [
    {
      id: 'reply',
      label: r.publicReply ? 'Edit public reply' : 'Write public reply',
      icon: <MessageSquare className="h-3.5 w-3.5" />,
      onClick: () => {
        setReplyTarget(r);
        setReplyText(r.publicReply || '');
      },
    },
    {
      id: 'feature',
      label: r.featured ? 'Unfeature review' : 'Feature on product page',
      icon: <Star className="h-3.5 w-3.5" />,
      onClick: () =>
        void patchReview(
          r.id,
          { featured: !r.featured },
          !r.featured ? 'Featured on product page' : 'Unfeatured'
        ),
    },
    {
      id: 'flag',
      label: r.reported ? 'Clear report flag' : 'Flag for audit',
      icon: <Flag className="h-3.5 w-3.5" />,
      dividerBefore: true,
      onClick: () =>
        void patchReview(
          r.id,
          { reported: !r.reported },
          !r.reported ? 'Flagged for moderation audit' : 'Report cleared'
        ),
    },
  ];

  const reviewBulkActions: DataTableBulkAction[] = [
    {
      id: 'approve',
      label: 'Approve',
      onClick: (ids) => void handleBulkReviewAction(ids, { status: 'Approved' }, 'approved'),
    },
    {
      id: 'feature',
      label: 'Feature',
      onClick: (ids) => void handleBulkReviewAction(ids, { featured: true }, 'featured'),
    },
    {
      id: 'reject',
      label: 'Reject',
      destructive: true,
      onClick: (ids) => void handleBulkReviewAction(ids, { status: 'Rejected' }, 'rejected'),
    },
  ];

  // ---------------- Q&A ----------------
  const handleSaveQa = async (q: AdminProductQuestion, status: AdminProductQuestion['status']) => {
    const updated: AdminProductQuestion = {
      ...q,
      answer: qaDrafts[q.id] ?? q.answer,
      status,
    };
    const next = await saveAdminProductQuestion(updated);
    setQuestions(next);
    toast.success(`Question ${status.toLowerCase()}`);
  };

  const handleDeleteQa = async (id: string) => {
    setQuestions(await deleteAdminProductQuestion(id));
    toast.success('Question deleted');
  };

  // ---------------- SUPPORT INBOX ----------------
  const ticketCounts = useMemo(
    () => ({
      all: tickets.length,
      Open: tickets.filter((t) => t.status === 'Open').length,
      Pending: tickets.filter((t) => t.status === 'Pending').length,
      Resolved: tickets.filter((t) => t.status === 'Resolved').length,
      Closed: tickets.filter((t) => t.status === 'Closed').length,
    }),
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return tickets.filter((t) => {
      if (ticketStatusTab !== 'all' && t.status !== ticketStatusTab) return false;
      if (ticketPriorityFilter !== 'all' && t.priority !== ticketPriorityFilter) return false;
      if (ticketAssigneeFilter !== 'all' && t.assignee !== ticketAssigneeFilter) return false;
      if (q) {
        const hay = `${t.ticketNumber} ${t.subject} ${t.customerName} ${t.customerEmail} ${t.orderId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, ticketSearch, ticketStatusTab, ticketPriorityFilter, ticketAssigneeFilter]);

  const ticketFilterChips = useMemo<DataTableFilterChip[]>(() => {
    const chips: DataTableFilterChip[] = [];
    if (ticketPriorityFilter !== 'all') {
      chips.push({
        id: 'priority',
        label: `Priority: ${ticketPriorityFilter}`,
        onRemove: () => setTicketPriorityFilter('all'),
      });
    }
    if (ticketAssigneeFilter !== 'all') {
      chips.push({
        id: 'assignee',
        label: `Assignee: ${ticketAssigneeFilter}`,
        onRemove: () => setTicketAssigneeFilter('all'),
      });
    }
    return chips;
  }, [ticketPriorityFilter, ticketAssigneeFilter]);

  const resetTicketFilters = () => {
    setTicketSearch('');
    setTicketStatusTab('all');
    setTicketPriorityFilter('all');
    setTicketAssigneeFilter('all');
  };

  const activeTicket =
    filteredTickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null;

  const updateTicket = async (updated: SupportTicket, msg?: string) => {
    const next = tickets.map((t) => (t.id === updated.id ? updated : t));
    setTickets(await saveSupportTickets(next));
    if (msg) toast.success(msg);
  };

  const handleSendTicketMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !composerBody.trim()) return;
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const next: SupportTicket = {
      ...activeTicket,
      updatedAt: now,
      status: isInternalNote ? activeTicket.status : 'Pending',
      messages: [
        ...activeTicket.messages,
        {
          id: `tm-${Date.now()}`,
          senderName: actor,
          senderType: 'staff',
          isInternal: isInternalNote,
          body: composerBody.trim(),
          createdAt: now,
        },
      ],
    };
    await updateTicket(
      next,
      isInternalNote ? 'Internal note added' : `Reply sent to ${activeTicket.customerEmail}`
    );
    setComposerBody('');
  };

  const handleMergeTicket = async () => {
    if (!activeTicket || !mergeTargetId || mergeTargetId === activeTicket.id) return;
    const target = tickets.find((t) => t.id === mergeTargetId);
    if (!target) return;

    const mergedTarget: SupportTicket = {
      ...target,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      messages: [
        ...target.messages,
        {
          id: `tm-m-${Date.now()}`,
          senderName: actor,
          senderType: 'staff',
          isInternal: true,
          body: `Merged from ${activeTicket.ticketNumber} (${activeTicket.subject})`,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        },
        ...activeTicket.messages,
      ],
    };
    const nextList = tickets
      .filter((t) => t.id !== activeTicket.id)
      .map((t) => (t.id === target.id ? mergedTarget : t));
    setTickets(await saveSupportTickets(nextList));
    setSelectedTicketId(target.id);
    setMergeOpen(false);
    toast.success(`Merged ${activeTicket.ticketNumber} into ${target.ticketNumber}`);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicketCustomer.trim() || !newTicketSubject.trim()) {
      toast.error('Enter customer name and ticket subject.');
      return;
    }
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const num = 2040 + tickets.length;
    const created: SupportTicket = {
      id: `tkt-${Date.now()}`,
      ticketNumber: `TKT-${num}`,
      subject: newTicketSubject.trim(),
      customerName: newTicketCustomer.trim(),
      customerEmail: newTicketEmail.trim() || 'customer@example.com',
      status: 'Open',
      priority: newTicketPriority,
      assignee: actor,
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `tm-${Date.now()}`,
          senderName: actor,
          senderType: 'staff',
          body: newTicketMessage.trim() || 'Ticket opened by support team.',
          createdAt: now,
        },
      ],
    };
    const next = [created, ...tickets];
    setTickets(await saveSupportTickets(next));
    setSelectedTicketId(created.id);
    setNewTicketOpen(false);
    setNewTicketCustomer('');
    setNewTicketEmail('');
    setNewTicketSubject('');
    setNewTicketMessage('');
    toast.success(`Created ticket ${created.ticketNumber}`);
  };

  const ticketCsvColumns: DataTableColumn<SupportTicket>[] = [
    {
      key: 'ticketNumber',
      header: 'Ticket #',
      sortValue: (t) => t.ticketNumber,
      csvValue: (t) => t.ticketNumber,
      render: (t) => t.ticketNumber,
    },
    {
      key: 'subject',
      header: 'Subject',
      csvValue: (t) => t.subject,
      render: (t) => t.subject,
    },
    {
      key: 'customerName',
      header: 'Customer',
      csvValue: (t) => `${t.customerName} <${t.customerEmail}>`,
      render: (t) => t.customerName,
    },
    {
      key: 'priority',
      header: 'Priority',
      sortValue: (t) => PRIORITY_WEIGHT[t.priority],
      csvValue: (t) => t.priority,
      render: (t) => t.priority,
    },
    {
      key: 'status',
      header: 'Status',
      csvValue: (t) => t.status,
      render: (t) => t.status,
    },
    {
      key: 'assignee',
      header: 'Assignee',
      csvValue: (t) => t.assignee,
      render: (t) => t.assignee,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      sortValue: (t) => t.updatedAt,
      csvValue: (t) => t.updatedAt,
      render: (t) => t.updatedAt,
    },
  ];

  const modeSwitcherBar = (
    <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
      <button
        type="button"
        onClick={() => setTab('reviews')}
        className={cn(
          'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] lg:min-h-0',
          tab === 'reviews'
            ? 'text-forest dark:text-sage font-semibold'
            : 'text-muted-text hover:text-ink'
        )}
      >
        <Star className="h-3.5 w-3.5" />
        <span>Reviews</span>
        <span
          className={cn(
            'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
            tab === 'reviews'
              ? 'bg-forest-soft text-forest dark:bg-forest/25 dark:text-sage'
              : 'bg-surface-subtle text-muted-text'
          )}
        >
          {reviewCounts.pending} pending
        </span>
        {tab === 'reviews' && (
          <span className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-forest dark:bg-sage" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setTab('qa')}
        className={cn(
          'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] lg:min-h-0',
          tab === 'qa'
            ? 'text-forest dark:text-sage font-semibold'
            : 'text-muted-text hover:text-ink'
        )}
      >
        <HelpCircle className="h-3.5 w-3.5" />
        <span>Product Q&amp;A</span>
        <span
          className={cn(
            'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
            tab === 'qa'
              ? 'bg-forest-soft text-forest dark:bg-forest/25 dark:text-sage'
              : 'bg-surface-subtle text-muted-text'
          )}
        >
          {questions.length}
        </span>
        {tab === 'qa' && (
          <span className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-forest dark:bg-sage" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setTab('support')}
        className={cn(
          'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[44px] lg:min-h-0',
          tab === 'support'
            ? 'text-forest dark:text-sage font-semibold'
            : 'text-muted-text hover:text-ink'
        )}
      >
        <Inbox className="h-3.5 w-3.5" />
        <span>Support Inbox</span>
        <span
          className={cn(
            'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
            tab === 'support'
              ? 'bg-forest-soft text-forest dark:bg-forest/25 dark:text-sage'
              : 'bg-surface-subtle text-muted-text'
          )}
        >
          {ticketCounts.Open} open
        </span>
        {tab === 'support' && (
          <span className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-forest dark:bg-sage" />
        )}
      </button>
    </div>
  );

  return (
    <>
      {tab === 'reviews' && (
        <AdminListTemplate
          title="Customer Reviews"
          description="Moderate buyer star ratings, inspect customer photos, publish store replies, and feature top testimonials."
          belowHeaderSlot={modeSwitcherBar}
          secondaryActions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportRowsToCsv(filteredReviews, reviewColumns, 'lumora-reviews.csv')}
            >
              Export
            </Button>
          }
          primaryAction={
            <Button
              type="button"
              size="sm"
              disabled={reviewCounts.pending === 0}
              onClick={() =>
                void handleBulkReviewAction(
                  reviews.filter((r) => r.status === 'Pending').map((r) => r.id),
                  { status: 'Approved' },
                  'approved'
                )
              }
              className="gap-1.5"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Approve pending ({reviewCounts.pending})</span>
            </Button>
          }
          statusTabs={[
            { id: 'all', label: 'All', count: reviewCounts.all },
            { id: 'pending', label: 'Pending', count: reviewCounts.pending },
            { id: 'approved', label: 'Approved', count: reviewCounts.approved },
            { id: 'rejected', label: 'Rejected', count: reviewCounts.rejected },
            { id: 'featured', label: 'Featured', count: reviewCounts.featured },
          ]}
          activeStatusTab={reviewStatusTab}
          onStatusTabChange={setReviewStatusTab}
          data={filteredReviews}
          columns={reviewColumns}
          loading={reviewsLoading}
          searchValue={reviewSearch}
          onSearchChange={setReviewSearch}
          searchPlaceholder="Search product, author, headline, or review text..."
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter reviews by rating"
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Ratings</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
              </select>
              <select
                aria-label="Filter reviews by product"
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Products</option>
                {productNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter reviews by buyer photos"
                value={photosFilter}
                onChange={(e) => setPhotosFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Reviews</option>
                <option value="with-photos">With Photos Only</option>
              </select>
            </div>
          }
          activeFilterChips={reviewFilterChips}
          onClearAllFilters={resetReviewFilters}
          sortOptions={REVIEW_SORT_OPTIONS}
          bulkActions={reviewBulkActions}
          rowActions={reviewRowActions}
          exportFilename="lumora-reviews.csv"
          emptyTitle="No reviews match your filters"
          emptyDescription="Clear your active rating or product filters to review all submissions."
          emptyAction={
            <Button type="button" size="sm" variant="outline" onClick={resetReviewFilters}>
              Clear filters
            </Button>
          }
          onRowClick={(rev) => {
            setQuickViewReview(rev);
            setReplyText(rev.publicReply || '');
          }}
          quickView={{
            row: quickViewReview,
            onClose: () => setQuickViewReview(null),
            title: (r) => r.productTitle,
            subtitle: (r) => `${r.authorName} (${r.city}) · ${r.createdAt}`,
            badge: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <SoftPill
                  tone={
                    r.status === 'Approved'
                      ? 'success'
                      : r.status === 'Rejected'
                        ? 'error'
                        : 'warning'
                  }
                >
                  {r.status}
                </SoftPill>
                {r.featured && <SoftPill tone="warning">Featured</SoftPill>}
                {r.reported && <SoftPill tone="error">Reported</SoftPill>}
              </div>
            ),
            fullPageTo: (r) => `/products/${r.productId}`,
            fullPageLabel: 'Open product page',
            renderSummary: (r) => (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface-tint p-3">
                  <AdminThumb src={productThumbMap.get(r.productId)} alt={r.productTitle} className="w-12 h-12" />
                  <div>
                    <StarRow rating={r.rating} />
                    <p className="font-semibold text-ink mt-1">{r.title}</p>
                  </div>
                </div>

                <p className="text-ink leading-relaxed">{r.comment}</p>

                {r.photos && r.photos.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="eyebrow text-[10px] text-muted-text">Customer Photos</p>
                    <div className="flex flex-wrap gap-2">
                      {r.photos.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt="Buyer attachment"
                          className="w-20 h-20 rounded-[12px] object-cover border border-line bg-surface-subtle"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSavePublicReply(e, r)}
                  className="rounded-[14px] border border-line bg-cream p-3.5 space-y-2"
                >
                  <Label>Public Store Reply</Label>
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Thank you for sharing your fit notes..."
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" variant="outline">
                      Publish Reply
                    </Button>
                  </div>
                </form>
              </div>
            ),
            renderActions: (r) => (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void patchReview(r.id, { status: 'Approved' }, 'Review approved')}
                  className="gap-1"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Approve</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void patchReview(
                      r.id,
                      { featured: !r.featured },
                      !r.featured ? 'Featured on product page' : 'Unfeatured'
                    )
                  }
                >
                  {r.featured ? 'Unfeature' : 'Feature'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void patchReview(r.id, { status: 'Rejected' }, 'Review rejected')}
                  className="text-error border-error-border hover:bg-error-soft gap-1"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reject</span>
                </Button>
              </>
            ),
          }}
        />
      )}

      {tab === 'qa' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
                Product Q&amp;A Moderation
              </h1>
              <p className="text-sm text-muted-text mt-1">
                Answer shopper questions directly on product detail pages and curate sizing guidance.
              </p>
            </div>
          </div>

          {modeSwitcherBar}

          <div className="space-y-3">
            {questions.map((q) => (
              <div
                key={q.id}
                className="rounded-[24px] border border-line bg-surface shadow-card p-5 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-muted-text">
                    <AdminThumb src={productThumbMap.get(q.productId)} alt={q.productTitle} className="w-8 h-8" />
                    <div>
                      <span className="font-semibold text-ink">{q.productTitle}</span>
                      <p className="text-[11px] text-muted-text">
                        Asked by {q.askedBy} on {q.createdAt}
                      </p>
                    </div>
                  </div>
                  <SoftPill
                    tone={
                      q.status === 'Published'
                        ? 'success'
                        : q.status === 'Hidden'
                          ? 'neutral'
                          : 'warning'
                    }
                  >
                    {q.status}
                  </SoftPill>
                </div>

                <p className="font-medium text-sm text-ink">{q.question}</p>

                <textarea
                  rows={2}
                  value={qaDrafts[q.id] ?? q.answer}
                  onChange={(e) => setQaDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Write storefront answer..."
                  className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-3 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" onClick={() => void handleSaveQa(q, 'Published')}>
                    Publish Answer
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSaveQa(q, 'Hidden')}
                  >
                    Hide
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleDeleteQa(q.id)}
                    className="text-error border-error-border hover:bg-error-soft"
                    aria-label="Delete question"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <AdminListTemplate
          title="Support Inbox"
          description="Resolve buyer conversations with SLA priority tracking, assignees, canned replies, and private staff notes."
          belowHeaderSlot={modeSwitcherBar}
          secondaryActions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(filteredTickets, ticketCsvColumns, 'lumora-support-tickets.csv')
              }
            >
              Export
            </Button>
          }
          primaryAction={
            <Button
              type="button"
              size="sm"
              onClick={() => setNewTicketOpen(true)}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New ticket</span>
            </Button>
          }
          statusTabs={[
            { id: 'all', label: 'All', count: ticketCounts.all },
            { id: 'Open', label: 'Open', count: ticketCounts.Open },
            { id: 'Pending', label: 'Pending', count: ticketCounts.Pending },
            { id: 'Resolved', label: 'Resolved', count: ticketCounts.Resolved },
            { id: 'Closed', label: 'Closed', count: ticketCounts.Closed },
          ]}
          activeStatusTab={ticketStatusTab}
          onStatusTabChange={setTicketStatusTab}
          data={filteredTickets}
          columns={ticketCsvColumns}
          loading={ticketsLoading}
          searchValue={ticketSearch}
          onSearchChange={setTicketSearch}
          searchPlaceholder="Search ticket #, customer, order ID, or subject..."
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter tickets by priority"
                value={ticketPriorityFilter}
                onChange={(e) => setTicketPriorityFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Priorities</option>
                {(['Low', 'Normal', 'High', 'Urgent'] as SupportTicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {p} Priority
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter tickets by assignee"
                value={ticketAssigneeFilter}
                onChange={(e) => setTicketAssigneeFilter(e.target.value)}
                className="h-10 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs text-ink cursor-pointer"
              >
                <option value="all">All Assignees</option>
                {STAFF_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          }
          activeFilterChips={ticketFilterChips}
          onClearAllFilters={resetTicketFilters}
          sortOptions={TICKET_SORT_OPTIONS}
          showColumnVisibility={false}
          showDensityToggle={false}
          enableSelection={false}
          exportFilename="lumora-support-tickets.csv"
          customBody={
            <div className="grid lg:grid-cols-12 border-t border-line min-h-[540px]">
              {/* Left Pane: Ticket List */}
              <div
                className={cn(
                  'lg:col-span-5 lg:border-e border-line divide-y divide-line max-h-[580px] overflow-y-auto',
                  mobileShowThread ? 'hidden lg:block' : 'block'
                )}
              >
                {filteredTickets.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="font-display text-lg text-ink">No conversations found</p>
                    <p className="text-xs text-muted-text">
                      Adjust status or priority filters to inspect all buyer threads.
                    </p>
                    <Button type="button" size="sm" variant="outline" onClick={resetTicketFilters}>
                      Clear filters
                    </Button>
                  </div>
                ) : (
                  filteredTickets.map((t) => {
                    const selected = activeTicket?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTicketId(t.id);
                          setMobileShowThread(true);
                        }}
                        className={cn(
                          'w-full text-start p-4 space-y-1.5 transition-colors cursor-pointer text-xs',
                          selected ? 'bg-cream' : 'hover:bg-surface-tint'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-forest dark:text-sage tabular-nums">
                            {t.ticketNumber}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <SoftPill
                              tone={
                                t.priority === 'Urgent'
                                  ? 'error'
                                  : t.priority === 'High'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {t.priority}
                            </SoftPill>
                            <SoftPill
                              tone={
                                t.status === 'Open'
                                  ? 'forest'
                                  : t.status === 'Pending'
                                    ? 'warning'
                                    : t.status === 'Resolved'
                                      ? 'success'
                                      : 'neutral'
                              }
                            >
                              {t.status}
                            </SoftPill>
                          </div>
                        </div>
                        <p className="font-semibold text-ink truncate">{t.subject}</p>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-text">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <AdminAvatar name={t.customerName} className="h-5 w-5 text-[9px]" />
                            <span className="truncate">{t.customerName}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">{t.assignee}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Pane: Active Conversation */}
              <div
                className={cn(
                  'lg:col-span-7 p-4 sm:p-5 flex-col justify-between gap-4',
                  mobileShowThread ? 'flex' : 'hidden lg:flex'
                )}
              >
                {activeTicket ? (
                  <>
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => setMobileShowThread(false)}
                        className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-forest dark:text-sage min-h-[36px] -my-1 cursor-pointer"
                      >
                        ← All tickets ({filteredTickets.length})
                      </button>

                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] text-muted-text tabular-nums">
                            {activeTicket.ticketNumber}
                            {activeTicket.orderId ? ` · Order #${activeTicket.orderId}` : ''}
                            {` · Updated ${activeTicket.updatedAt}`}
                          </p>
                          <h2 className="font-display text-xl font-medium text-ink mt-0.5">
                            {activeTicket.subject}
                          </h2>
                          <p className="text-[11px] text-muted-text">
                            {activeTicket.customerName} ({activeTicket.customerEmail})
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label="Ticket status"
                            value={activeTicket.status}
                            onChange={(e) =>
                              void updateTicket(
                                { ...activeTicket, status: e.target.value as SupportTicketStatus },
                                `Status changed to ${e.target.value}`
                              )
                            }
                            className="h-10 lg:h-8 rounded-[10px] border border-line bg-surface-tint text-ink px-2.5 text-xs cursor-pointer"
                          >
                            {(['Open', 'Pending', 'Resolved', 'Closed'] as SupportTicketStatus[]).map(
                              (s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              )
                            )}
                          </select>

                          <select
                            aria-label="Ticket priority"
                            value={activeTicket.priority}
                            onChange={(e) =>
                              void updateTicket(
                                {
                                  ...activeTicket,
                                  priority: e.target.value as SupportTicketPriority,
                                },
                                `Priority set to ${e.target.value}`
                              )
                            }
                            className="h-10 lg:h-8 rounded-[10px] border border-line bg-surface-tint text-ink px-2.5 text-xs cursor-pointer"
                          >
                            {(['Low', 'Normal', 'High', 'Urgent'] as SupportTicketPriority[]).map(
                              (p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              )
                            )}
                          </select>

                          <select
                            aria-label="Assign ticket"
                            value={activeTicket.assignee}
                            onChange={(e) =>
                              void updateTicket(
                                { ...activeTicket, assignee: e.target.value },
                                `Assigned to ${e.target.value}`
                              )
                            }
                            className="h-10 lg:h-8 rounded-[10px] border border-line bg-surface-tint text-ink px-2.5 text-xs cursor-pointer"
                          >
                            {STAFF_LIST.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={tickets.length < 2}
                            onClick={() => {
                              const other = tickets.find((t) => t.id !== activeTicket.id);
                              setMergeTargetId(other?.id || '');
                              setMergeOpen(true);
                            }}
                            className="h-10 lg:h-8 text-xs"
                          >
                            Merge
                          </Button>
                        </div>
                      </div>

                      {/* Thread Messages */}
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 text-xs">
                        {activeTicket.messages.map((m) => (
                          <div
                            key={m.id}
                            className={cn(
                              'rounded-[14px] p-3.5 border',
                              m.isInternal
                                ? 'bg-warning-soft border-warning-border text-ink'
                                : m.senderType === 'staff'
                                  ? 'bg-forest-soft border-forest/20 text-ink ms-3 sm:ms-6'
                                  : 'bg-surface-tint border-line text-ink me-3 sm:me-6'
                            )}
                          >
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-semibold">
                                {m.senderName} {m.isInternal ? '· Internal Note' : ''}
                              </span>
                              <span className="text-muted-text tabular-nums">{m.createdAt}</span>
                            </div>
                            <p className="leading-relaxed">{m.body}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Reply Composer */}
                    <form
                      onSubmit={handleSendTicketMessage}
                      className="border-t border-line pt-3.5 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-muted-text">Canned:</span>
                          {CANNED_REPLIES.map((cr) => (
                            <button
                              key={cr.label}
                              type="button"
                              onClick={() => setComposerBody(cr.text)}
                              className="px-2.5 py-1 rounded-full bg-cream hover:bg-surface-subtle text-ink text-[11px] font-medium cursor-pointer transition-colors"
                            >
                              {cr.label}
                            </button>
                          ))}
                        </div>

                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={isInternalNote}
                            onChange={(e) => setIsInternalNote(e.target.checked)}
                            className="accent-[var(--token-warning)]"
                          />
                          <span>Internal note</span>
                        </label>
                      </div>

                      <textarea
                        rows={3}
                        value={composerBody}
                        onChange={(e) => setComposerBody(e.target.value)}
                        placeholder={
                          isInternalNote
                            ? 'Write a private staff note...'
                            : `Reply to ${activeTicket.customerName}...`
                        }
                        className={cn(
                          'w-full rounded-[14px] border p-3 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30',
                          isInternalNote
                            ? 'bg-warning-soft border-warning-border text-ink'
                            : 'bg-surface-tint border-line text-ink'
                        )}
                      />

                      <div className="flex justify-end">
                        <Button type="submit" size="sm" className="gap-1.5">
                          <Send className="h-3.5 w-3.5" />
                          <span>{isInternalNote ? 'Save Internal Note' : 'Send Reply'}</span>
                        </Button>
                      </div>
                    </form>
                  </>
                ) : (
                  <p className="text-xs text-muted-text py-16 text-center">
                    Select a conversation on the left to inspect and reply.
                  </p>
                )}
              </div>
            </div>
          }
        />
      )}

      {/* Public Reply Modal */}
      <Dialog open={Boolean(replyTarget)} onOpenChange={() => setReplyTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Public Reply to {replyTarget?.authorName}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleSavePublicReply(e)} className="space-y-4 text-xs">
            <Input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Thank you for sharing your fit notes..."
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReplyTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Publish Reply</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Merge Ticket Modal */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Merge {activeTicket?.ticketNumber}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-text">Select destination ticket to combine threads into:</p>
            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface-tint text-ink px-3"
            >
              {tickets
                .filter((t) => t.id !== activeTicket?.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticketNumber} — {t.subject}
                  </option>
                ))}
            </select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMergeOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleMergeTicket}>
              Confirm Merge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Support Ticket Modal */}
      <Dialog open={newTicketOpen} onOpenChange={setNewTicketOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Create Support Ticket</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Customer Name</Label>
                <Input
                  value={newTicketCustomer}
                  onChange={(e) => setNewTicketCustomer(e.target.value)}
                  placeholder="Claire Bennett"
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={newTicketEmail}
                  onChange={(e) => setNewTicketEmail(e.target.value)}
                  placeholder="claire@example.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 space-y-1">
                <Label>Subject</Label>
                <Input
                  value={newTicketSubject}
                  onChange={(e) => setNewTicketSubject(e.target.value)}
                  placeholder="Sizing question before shipping"
                />
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <select
                  value={newTicketPriority}
                  onChange={(e) => setNewTicketPriority(e.target.value as SupportTicketPriority)}
                  className="w-full h-11 lg:h-10 rounded-[14px] border border-line bg-surface-tint px-2.5 text-ink"
                >
                  {(['Low', 'Normal', 'High', 'Urgent'] as SupportTicketPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Initial Message</Label>
              <textarea
                rows={3}
                value={newTicketMessage}
                onChange={(e) => setNewTicketMessage(e.target.value)}
                placeholder="Notes or outreach message..."
                className="w-full rounded-[14px] border border-line bg-surface-tint p-3 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewTicketOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Ticket</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
