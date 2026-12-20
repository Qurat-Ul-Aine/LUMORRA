import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Boxes,
  DollarSign,
  ExternalLink,
  FileText,
  Globe,
  Images,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  duplicateAdminProduct,
  getAdminProductById,
  saveAdminProduct,
} from '@/src/api/admin/productsApi';
import {
  AdminDetailTemplate,
  DetailCard,
  FieldError,
} from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill } from '@/src/components/admin/AdminListTemplate';
import { ConfirmDialog } from '@/src/components/admin/ConfirmDialog';
import { ImageUploader } from '@/src/components/admin/ImageUploader';
import { RichTextEditor } from '@/src/components/admin/RichTextEditor';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { CATEGORY_IMAGES, SITE_IMAGES } from '@/src/data/images';
import { CategorySlug } from '@/src/types';
import {
  AdminProduct,
  AdminProductImage,
  AdminProductStatus,
  AdminProductVariant,
  AdminVariantOption,
} from '@/src/types/admin';

const EDITABLE_CATEGORY_SLUGS = ['women', 'men', 'home-living', 'beauty', 'accessories'] as const;
type EditableCategorySlug = (typeof EDITABLE_CATEGORY_SLUGS)[number];

function isEditableCategorySlug(value: string): value is EditableCategorySlug {
  return EDITABLE_CATEGORY_SLUGS.some((slug) => slug === value);
}

const productSchema = z.object({
  title: z.string().trim().min(2, 'Product title must be at least 2 characters'),
  slug: z
    .string()
    .trim()
    .min(2, 'URL handle is required')
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only'),
  brand: z.string().trim().min(1, 'Brand or studio name is required'),
  category: z.enum(['women', 'men', 'home-living', 'beauty', 'accessories']),
  subCategory: z.string().trim().min(1, 'Subcategory is required'),
  descriptionHtml: z.string(),
  price: z.coerce.number().min(0.01, 'Price must be greater than $0.00'),
  compareAtPrice: z.coerce.number().min(0).optional(),
  costPerItem: z.coerce.number().min(0).optional(),
  sku: z.string().trim().min(2, 'Base SKU is required'),
  barcode: z.string().optional(),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  lowStockThreshold: z.coerce.number().int().min(0, 'Threshold cannot be negative'),
  weightKg: z.coerce.number().min(0).optional(),
  dimensionsCm: z.string().optional(),
  seoTitle: z.string().max(70, 'Keep SEO title under 70 characters'),
  seoDescription: z.string().max(165, 'Keep meta description under 165 characters'),
  status: z.enum(['active', 'draft', 'archived']),
});

type ProductFormValues = z.infer<typeof productSchema>;

const COLLECTIONS_OPTIONS = [
  { id: 'col-spring', label: 'Spring Edit' },
  { id: 'col-new', label: 'New Arrivals' },
  { id: 'col-deals', label: 'Spring Sale' },
];

const STATUS_BADGE: Record<
  AdminProductStatus,
  { label: string; tone: 'success' | 'warning' | 'neutral' }
> = {
  active: { label: 'Active', tone: 'success' },
  draft: { label: 'Draft', tone: 'warning' },
  archived: { label: 'Archived', tone: 'neutral' },
};

const DEFAULT_VARIANT_OPTIONS: AdminVariantOption[] = [
  { name: 'Size', values: ['S', 'M', 'L'] },
  { name: 'Color', values: ['Warm Cream', 'Sage Olive'] },
];

export function AdminProductEditorPage() {
  const { productId: id } = useParams<{ productId?: string }>();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const autosaveKey = `lumora_product_autosave_${isNew ? 'new' : id}`;

  const [images, setImages] = useState<AdminProductImage[]>([]);
  const [collections, setCollections] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [flags, setFlags] = useState({ featured: false, newArrival: true, flashSale: false });
  const [variantOptions, setVariantOptions] = useState<AdminVariantOption[]>(DEFAULT_VARIANT_OPTIONS);
  const [optionInputMap, setOptionInputMap] = useState<Record<number, string>>({});
  const [variants, setVariants] = useState<AdminProductVariant[]>([]);

  const [initialExtrasJson, setInitialExtrasJson] = useState('');
  const [initialFormValues, setInitialFormValues] = useState<ProductFormValues | null>(null);
  const [autosaveTime, setAutosaveTime] = useState<string | null>(null);
  const [hasSavedDraftBanner, setHasSavedDraftBanner] = useState(false);
  const [unsavedCancelConfirm, setUnsavedCancelConfirm] = useState(false);
  const [loading, setLoading] = useState(!isNew);

  const defaultForm: ProductFormValues = useMemo(
    () => ({
      title: '',
      slug: '',
      brand: 'Atelier Verve',
      category: 'women',
      subCategory: 'Dresses',
      descriptionHtml:
        '<p>Garment-washed European flax linen finished with natural corozo buttons.</p>',
      price: 89,
      compareAtPrice: 0,
      costPerItem: 38,
      sku: `LUM-${Math.floor(200 + Math.random() * 700)}`,
      barcode: '',
      stock: 20,
      lowStockThreshold: 5,
      weightKg: 0.45,
      dimensionsCm: '32 × 24 × 8 cm',
      seoTitle: '',
      seoDescription: '',
      status: 'draft',
    }),
    []
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    getValues,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as any,
    mode: 'onChange',
    defaultValues: defaultForm,
  });

  const watched = watch();

  const serializeExtras = useCallback(
    (
      imgs: AdminProductImage[],
      cols: string[],
      tgs: string[],
      flgs: typeof flags,
      vOpts: AdminVariantOption[],
      vars: AdminProductVariant[]
    ) => JSON.stringify({ imgs, cols, tgs, flgs, vOpts, vars }),
    []
  );

  useEffect(() => {
    if (isNew) {
      setInitialFormValues(defaultForm);
      setInitialExtrasJson(
        serializeExtras([], [], [], { featured: false, newArrival: true, flashSale: false }, DEFAULT_VARIANT_OPTIONS, [])
      );
      try {
        if (localStorage.getItem(autosaveKey)) setHasSavedDraftBanner(true);
      } catch {
        // ignore
      }
      return;
    }

    setLoading(true);
    getAdminProductById(id!).then((found) => {
      setLoading(false);
      if (!found) {
        toast.error('Product not found');
        navigate('/admin/products');
        return;
      }
      if (!isEditableCategorySlug(found.category)) {
        toast.error('This product uses a category that cannot be edited here.');
        navigate('/admin/products');
        return;
      }
      const loadedValues: ProductFormValues = {
        title: found.title,
        slug: found.slug,
        brand: found.brand,
        category: found.category,
        subCategory: found.subCategory,
        descriptionHtml: found.descriptionHtml,
        price: found.price,
        compareAtPrice: found.compareAtPrice || 0,
        costPerItem: found.costPerItem || 0,
        sku: found.sku,
        barcode: found.barcode || '',
        stock: found.stock,
        lowStockThreshold: found.lowStockThreshold,
        weightKg: found.weightKg || 0.4,
        dimensionsCm: found.dimensionsCm || '',
        seoTitle: found.seoTitle,
        seoDescription: found.seoDescription,
        status: found.status,
      };
      reset(loadedValues);
      setInitialFormValues(loadedValues);
      setImages(found.images);
      setCollections(found.collections);
      setTags(found.tags);
      setFlags(found.flags);
      setVariantOptions(found.variantOptions);
      setVariants(found.variants);
      setInitialExtrasJson(
        serializeExtras(
          found.images,
          found.collections,
          found.tags,
          found.flags,
          found.variantOptions,
          found.variants
        )
      );
      try {
        if (localStorage.getItem(autosaveKey)) setHasSavedDraftBanner(true);
      } catch {
        // ignore
      }
    });
  }, [id, isNew, navigate, reset, autosaveKey, defaultForm, serializeExtras]);

  const extrasDirty = useMemo(() => {
    if (!initialExtrasJson) return false;
    return (
      serializeExtras(images, collections, tags, flags, variantOptions, variants) !==
      initialExtrasJson
    );
  }, [images, collections, tags, flags, variantOptions, variants, initialExtrasJson, serializeExtras]);

  const hasUnsavedChanges = isDirty || extrasDirty;

  // Autosave draft locally when dirty
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          autosaveKey,
          JSON.stringify({
            form: getValues(),
            images,
            tags,
            collections,
            flags,
            variantOptions,
            variants,
            savedAt: new Date().toLocaleTimeString(),
          })
        );
        setAutosaveTime(new Date().toLocaleTimeString());
      } catch {
        // ignore
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [hasUnsavedChanges, watched, images, tags, collections, flags, variantOptions, variants, autosaveKey, getValues]);

  const restoreAutosave = () => {
    try {
      const raw = localStorage.getItem(autosaveKey);
      if (!raw) return;
      const data = JSON.parse(raw);
      reset(data.form, { keepDefaultValues: true });
      if (data.images) setImages(data.images);
      if (data.tags) setTags(data.tags);
      if (data.collections) setCollections(data.collections);
      if (data.flags) setFlags(data.flags);
      if (data.variantOptions) setVariantOptions(data.variantOptions);
      if (data.variants) setVariants(data.variants);
      setHasSavedDraftBanner(false);
      toast.success('Autosaved draft restored');
    } catch {
      // ignore
    }
  };

  const handleDiscard = () => {
    if (initialFormValues) {
      reset(initialFormValues);
    }
    if (initialExtrasJson) {
      try {
        const parsed = JSON.parse(initialExtrasJson);
        setImages(parsed.imgs || []);
        setCollections(parsed.cols || []);
        setTags(parsed.tgs || []);
        setFlags(parsed.flgs || { featured: false, newArrival: true, flashSale: false });
        setVariantOptions(parsed.vOpts || DEFAULT_VARIANT_OPTIONS);
        setVariants(parsed.vars || []);
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem(autosaveKey);
    } catch {
      // ignore
    }
    setAutosaveTime(null);
    toast.info('Unsaved product edits discarded');
  };

  const generateVariants = () => {
    const activeGroups = variantOptions.filter((g) => g.values.length > 0 && g.name.trim());
    if (activeGroups.length === 0) {
      setVariants([]);
      return;
    }
    const cartesian = (groups: AdminVariantOption[]): Record<string, string>[] => {
      if (groups.length === 0) return [{}];
      const [first, ...rest] = groups;
      const tail = cartesian(rest);
      const out: Record<string, string>[] = [];
      for (const val of first.values) {
        for (const t of tail) {
          out.push({ [first.name]: val, ...t });
        }
      }
      return out;
    };

    const combos = cartesian(activeGroups);
    const baseSku = (watched.sku || 'LUM').toUpperCase();
    const basePrice = Number(watched.price) || 49;

    const built: AdminProductVariant[] = combos.map((optMap, idx) => {
      const title = Object.values(optMap).join(' / ');
      const existing = variants.find((v) => v.title === title);
      const suffix = Object.values(optMap)
        .map((s) => s.replace(/[^A-Z0-9]/gi, '').slice(0, 3).toUpperCase())
        .join('-');
      return (
        existing || {
          id: `var-${Date.now()}-${idx}`,
          title,
          options: optMap,
          sku: `${baseSku}-${suffix}`,
          price: basePrice,
          stock: 10,
        }
      );
    });
    setVariants(built);
    toast.success(`Generated ${built.length} variant combinations`);
  };

  const marginStats = useMemo(() => {
    const p = Number(watched.price) || 0;
    const c = Number(watched.costPerItem) || 0;
    if (p <= 0 || c <= 0) return { profit: 0, margin: 0 };
    const profit = p - c;
    const margin = (profit / p) * 100;
    return { profit, margin };
  }, [watched.price, watched.costPerItem]);

  const onSubmit = async (values: ProductFormValues) => {
    const finalImages =
      images.length > 0
        ? images
        : [
            {
              id: 'img-default',
              url: CATEGORY_IMAGES[values.category as CategorySlug]?.url || SITE_IMAGES.ogDefault.url,
              alt: values.title,
              isCover: true,
            },
          ];

    const productPayload: AdminProduct = {
      id: isNew ? `prod-${Date.now()}` : id!,
      title: values.title,
      slug: values.slug,
      descriptionHtml: values.descriptionHtml,
      brand: values.brand,
      category: values.category,
      subCategory: values.subCategory,
      collections,
      tags,
      price: values.price,
      compareAtPrice:
        values.compareAtPrice && values.compareAtPrice > 0 ? values.compareAtPrice : undefined,
      costPerItem:
        values.costPerItem && values.costPerItem > 0 ? values.costPerItem : undefined,
      sku: values.sku,
      barcode: values.barcode,
      stock: variants.length > 0 ? variants.reduce((s, v) => s + v.stock, 0) : values.stock,
      lowStockThreshold: values.lowStockThreshold,
      weightKg: values.weightKg,
      dimensionsCm: values.dimensionsCm,
      images: finalImages,
      variantOptions,
      variants,
      seoTitle: values.seoTitle || `${values.title} | Lumora`,
      seoDescription: values.seoDescription || `${values.title} by ${values.brand}.`,
      status: values.status as AdminProductStatus,
      flags,
      updatedAt: new Date().toISOString(),
    };

    const saved = await saveAdminProduct(productPayload);
    try {
      localStorage.removeItem(autosaveKey);
    } catch {
      // ignore
    }
    reset(values);
    setInitialFormValues(values);
    setImages(finalImages);
    setInitialExtrasJson(
      serializeExtras(finalImages, collections, tags, flags, variantOptions, variants)
    );
    setAutosaveTime(null);
    toast.success(`Saved "${saved.title}"`);
    if (isNew) {
      navigate(`/admin/products/${saved.id}`, { replace: true });
    }
  };

  const handleDuplicate = async () => {
    if (isNew || !id) return;
    const copy = await duplicateAdminProduct(id);
    toast.success(`Duplicated as "${copy.title}"`);
    navigate(`/admin/products/${copy.id}`);
  };

  const coverImg =
    images[0]?.url ||
    CATEGORY_IMAGES[watched.category as CategorySlug]?.url ||
    SITE_IMAGES.ogDefault.url;

  const statusMeta = STATUS_BADGE[watched.status || 'draft'];

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <AdminDetailTemplate
        backTo="/admin/products"
        backLabel="Back to Products"
        onBack={() =>
          hasUnsavedChanges ? setUnsavedCancelConfirm(true) : navigate('/admin/products')
        }
        title={isNew ? 'Add Product' : watched.title || 'Edit Product'}
        statusBadge={<SoftPill tone={statusMeta.tone}>{statusMeta.label}</SoftPill>}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{isNew ? 'New catalog listing' : `SKU ${watched.sku || '—'}`}</span>
            {autosaveTime && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-forest dark:text-sage">
                  Draft autosaved at {autosaveTime}
                </span>
              </>
            )}
          </span>
        }
        onDuplicate={!isNew ? handleDuplicate : undefined}
        previewTo={!isNew && watched.slug ? `/product/${watched.slug}` : undefined}
        previewLabel="View on store"
        saveType="submit"
        saveLabel="Save product"
        saving={isSubmitting}
        loading={loading}
        isDirty={hasUnsavedChanges}
        onDiscard={handleDiscard}
        topSlot={
          hasSavedDraftBanner ? (
            <div className="rounded-[20px] border border-warning-border bg-warning-soft px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink">
              <span>An autosaved draft was found from your last editing session.</span>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={restoreAutosave}
                  className="min-h-[44px] lg:min-h-0 lg:h-8 px-3"
                >
                  Restore draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    localStorage.removeItem(autosaveKey);
                    setHasSavedDraftBanner(false);
                  }}
                  className="min-h-[44px] lg:min-h-0 lg:h-8 px-3"
                >
                  Dismiss
                </Button>
              </div>
            </div>
          ) : undefined
        }
        settingsRail={{
          status: (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-status">Catalog Status</Label>
                <select
                  id="prod-status"
                  {...register('status')}
                  className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-3 text-xs font-medium text-ink"
                >
                  <option value="active">Active (Visible on Storefront)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <p className="text-[11px] text-muted-text">
                {watched.status === 'active'
                  ? 'Discoverable in search, category shelves, and direct links.'
                  : watched.status === 'draft'
                    ? 'Saved safely in admin; hidden from storefront shoppers.'
                    : 'Removed from storefront while keeping historical order records intact.'}
              </p>
            </div>
          ),
          visibility: (
            <div className="space-y-2.5">
              <p className="text-[11px] text-muted-text">
                Highlight this item in curated homepage and promotional placements.
              </p>
              {[
                { key: 'featured' as const, label: 'Featured on Homepage / Trending' },
                { key: 'newArrival' as const, label: 'New Arrival Badge' },
                { key: 'flashSale' as const, label: 'Include in Spring Sale Deals' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 text-xs text-ink cursor-pointer min-h-[44px] lg:min-h-[32px]"
                >
                  <input
                    type="checkbox"
                    checked={flags[item.key]}
                    onChange={(e) =>
                      setFlags((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--token-forest)]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          ),
          organization: (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-brand">Brand / Studio *</Label>
                <Input id="prod-brand" {...register('brand')} />
                <FieldError message={errors.brand?.message} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label htmlFor="prod-cat">Category</Label>
                  <select
                    id="prod-cat"
                    {...register('category')}
                    className="w-full h-11 lg:h-9 rounded-[12px] border border-line bg-surface-tint px-2.5 text-xs text-ink"
                  >
                    <option value="women">Women</option>
                    <option value="men">Men</option>
                    <option value="accessories">Accessories</option>
                    <option value="home-living">Home &amp; Living</option>
                    <option value="beauty">Beauty</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-sub">Subcategory *</Label>
                  <Input id="prod-sub" {...register('subCategory')} className="h-11 lg:h-9 text-xs" />
                  <FieldError message={errors.subCategory?.message} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Collections</Label>
                <div className="space-y-1">
                  {COLLECTIONS_OPTIONS.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center gap-2.5 text-xs text-ink cursor-pointer min-h-[44px] lg:min-h-[28px]"
                    >
                      <input
                        type="checkbox"
                        checked={collections.includes(c.id)}
                        onChange={(e) =>
                          setCollections((prev) =>
                            e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)
                          )
                        }
                        className="h-4 w-4 accent-[var(--token-forest)]"
                      />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-tag-input">Tags</Label>
                <div className="flex gap-1.5">
                  <Input
                    id="prod-tag-input"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const t = tagInput.trim().toLowerCase();
                        if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
                        setTagInput('');
                      }
                    }}
                    placeholder="e.g. spring, linen"
                    className="h-11 lg:h-8 text-xs min-w-0"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-[44px] lg:min-h-0 lg:h-8 text-xs shrink-0"
                    onClick={() => {
                      const t = tagInput.trim().toLowerCase();
                      if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
                      setTagInput('');
                    }}
                  >
                    Add
                  </Button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                        className="px-3 py-1 lg:px-2.5 lg:py-0.5 min-h-[44px] lg:min-h-0 rounded-full bg-cream border border-line text-[11px] text-ink hover:border-error hover:text-error cursor-pointer"
                      >
                        {t} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ),
          preview: (
            <div className="rounded-[20px] bg-cream p-4 max-w-[240px] mx-auto space-y-2.5 border border-line">
              <div className="relative aspect-[4/5] rounded-[14px] overflow-hidden bg-surface-subtle">
                <img
                  src={coverImg}
                  alt={watched.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
                {flags.newArrival && (
                  <span className="absolute top-2 start-2 px-2.5 py-0.5 rounded-full bg-surface text-forest dark:text-sage text-[10px] font-semibold">
                    New
                  </span>
                )}
              </div>
              <div>
                <p className="text-[11px] text-muted-text">{watched.brand || 'Lumora'}</p>
                <p className="text-sm font-medium text-ink truncate">
                  {watched.title || 'Untitled Product'}
                </p>
                <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                  <span className="text-sm font-semibold text-forest dark:text-sage">
                    ${(Number(watched.price) || 0).toFixed(2)}
                  </span>
                  {Number(watched.compareAtPrice) > Number(watched.price) && (
                    <span className="text-xs text-muted-text line-through">
                      ${Number(watched.compareAtPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ),
        }}
      >
        {/* Basic Info & Rich Description */}
        <DetailCard
          title="General Details"
          icon={<FileText className="h-4 w-4" />}
          description="Set the storefront title and craft editorial copy describing fabric, fit, and care."
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prod-title">Product Title *</Label>
              <Input
                id="prod-title"
                {...register('title')}
                onBlur={(e) => {
                  if (!watched.slug && e.target.value) {
                    setValue(
                      'slug',
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/(^-|-$)/g, ''),
                      { shouldDirty: true, shouldValidate: true }
                    );
                  }
                  if (!watched.seoTitle && e.target.value) {
                    setValue('seoTitle', `${e.target.value} | Lumora`, { shouldDirty: true });
                  }
                }}
                placeholder="e.g. Tailored European Linen Midi Dress"
              />
              <FieldError message={errors.title?.message} />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Controller
                name="descriptionHtml"
                control={control}
                render={({ field }) => (
                  <RichTextEditor value={field.value} onChange={field.onChange} />
                )}
              />
            </div>
          </div>
        </DetailCard>

        {/* Media Gallery */}
        <DetailCard
          title="Media Gallery"
          icon={<Images className="h-4 w-4" />}
          description="Drag and drop files directly onto the dropzone, or reorder thumbnails to pick your cover photo."
        >
          <ImageUploader images={images} onChange={setImages} />
        </DetailCard>

        {/* Pricing & Margin */}
        <DetailCard
          title="Pricing & Margin"
          icon={<DollarSign className="h-4 w-4" />}
          description="Configure retail pricing, compare-at anchor prices, and unit cost for live margin tracking."
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-price">Price ($) *</Label>
                <Input id="prod-price" type="number" step="0.01" {...register('price')} />
                <FieldError message={errors.price?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-compare">Compare-at price ($)</Label>
                <Input id="prod-compare" type="number" step="0.01" {...register('compareAtPrice')} />
                <FieldError message={errors.compareAtPrice?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-cost">Cost per item ($)</Label>
                <Input id="prod-cost" type="number" step="0.01" {...register('costPerItem')} />
                <FieldError message={errors.costPerItem?.message} />
              </div>
            </div>

            <div className="rounded-[14px] bg-surface-tint border border-line px-4 py-3 flex flex-wrap gap-6 text-xs tabular-nums text-muted-text">
              <span>
                Estimated profit:{' '}
                <strong className="text-ink">${marginStats.profit.toFixed(2)}</strong>
              </span>
              <span>
                Gross margin:{' '}
                <strong className="text-forest dark:text-sage">
                  {marginStats.margin.toFixed(1)}%
                </strong>
              </span>
            </div>
          </div>
        </DetailCard>

        {/* Inventory & Dimensions */}
        <DetailCard
          title="Inventory & Dimensions"
          icon={<Boxes className="h-4 w-4" />}
          description="Manage warehouse SKU codes, stock counts, reorder alerts, and shipping package measurements."
        >
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">Base SKU *</Label>
              <Input id="prod-sku" {...register('sku')} className="font-mono" />
              <FieldError message={errors.sku?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-barcode">Barcode (ISBN/GTIN)</Label>
              <Input id="prod-barcode" {...register('barcode')} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-threshold">Low-stock alert threshold</Label>
              <Input id="prod-threshold" type="number" {...register('lowStockThreshold')} />
              <FieldError message={errors.lowStockThreshold?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-stock">Stock quantity (non-variant)</Label>
              <Input
                id="prod-stock"
                type="number"
                {...register('stock')}
                disabled={variants.length > 0}
              />
              <FieldError message={errors.stock?.message} />
              {variants.length > 0 && (
                <p className="text-[11px] text-muted-text">
                  Calculated automatically from variant rows ({variants.reduce((s, v) => s + v.stock, 0)} total).
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-weight">Shipping Weight (kg)</Label>
              <Input id="prod-weight" type="number" step="0.01" {...register('weightKg')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-dims">Dimensions (L × W × H)</Label>
              <Input id="prod-dims" {...register('dimensionsCm')} placeholder="32 × 24 × 8 cm" />
            </div>
          </div>
        </DetailCard>

        {/* Variants Matrix */}
        <DetailCard
          title="Variants"
          icon={<Layers className="h-4 w-4" />}
          description="Define Size, Color, or Finish options and generate editable per-variant price, SKU, and stock rows."
          headerAction={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setVariantOptions((prev) => [...prev, { name: 'Finish', values: ['Matte'] }])
                }
                className="min-h-[44px] lg:min-h-0 lg:h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add option
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={generateVariants}
                className="min-h-[44px] lg:min-h-0 lg:h-8 text-xs gap-1"
              >
                <Sparkles className="h-3.5 w-3.5" /> Generate combinations
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="space-y-3">
              {variantOptions.map((opt, idx) => (
                <div
                  key={idx}
                  className="rounded-[14px] border border-line bg-surface-tint p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <Input
                      value={opt.name}
                      onChange={(e) =>
                        setVariantOptions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                        )
                      }
                      placeholder="Option name (e.g. Size)"
                      className="h-11 lg:h-8 text-xs w-full sm:w-40"
                    />
                    <div className="flex-1 min-w-0 flex gap-1.5 w-full sm:w-auto">
                      <Input
                        value={optionInputMap[idx] || ''}
                        onChange={(e) =>
                          setOptionInputMap((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const val = (optionInputMap[idx] || '').trim();
                            if (!val) return;
                            setVariantOptions((prev) =>
                              prev.map((item, i) =>
                                i === idx && !item.values.includes(val)
                                  ? { ...item, values: [...item.values, val] }
                                  : item
                              )
                            );
                            setOptionInputMap((prev) => ({ ...prev, [idx]: '' }));
                          }
                        }}
                        placeholder="Add value (e.g. XL)"
                        className="h-11 lg:h-8 text-xs min-w-0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-[44px] lg:min-h-0 lg:h-8 text-xs shrink-0"
                        onClick={() => {
                          const val = (optionInputMap[idx] || '').trim();
                          if (!val) return;
                          setVariantOptions((prev) =>
                            prev.map((item, i) =>
                              i === idx && !item.values.includes(val)
                                ? { ...item, values: [...item.values, val] }
                                : item
                            )
                          );
                          setOptionInputMap((prev) => ({ ...prev, [idx]: '' }));
                        }}
                      >
                        Add
                      </Button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVariantOptions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove option"
                      className="text-error w-11 h-11 lg:w-8 lg:h-8 flex items-center justify-center rounded-full hover:bg-error-soft cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {opt.values.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setVariantOptions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, values: item.values.filter((v) => v !== val) }
                                : item
                            )
                          )
                        }
                        className="px-3 py-1.5 lg:px-2.5 lg:py-1 min-h-[44px] lg:min-h-0 rounded-full bg-cream border border-line text-[11px] font-medium text-ink hover:line-through cursor-pointer"
                      >
                        {val} ×
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {variants.length > 0 && (
              <div className="overflow-x-auto border border-line rounded-[14px]">
                <table className="w-full text-xs text-start min-w-[540px]">
                  <thead className="bg-cream text-muted-text">
                    <tr>
                      <th className="py-2.5 px-3 text-start">Variant</th>
                      <th className="py-2.5 px-3 text-start">SKU</th>
                      <th className="py-2.5 px-3 text-end">Price ($)</th>
                      <th className="py-2.5 px-3 text-end">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {variants.map((v, vIdx) => (
                      <tr key={v.id} className="hover:bg-surface-tint/60">
                        <td className="py-2 px-3 font-medium text-ink">{v.title}</td>
                        <td className="py-2 px-3">
                          <Input
                            value={v.sku}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === vIdx ? { ...item, sku: e.target.value } : item
                                )
                              )
                            }
                            className="h-11 lg:h-7 text-[11px] font-mono w-36"
                          />
                        </td>
                        <td className="py-2 px-3 text-end">
                          <Input
                            type="number"
                            step="0.01"
                            value={v.price}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === vIdx ? { ...item, price: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            className="h-11 lg:h-7 text-xs w-24 ms-auto text-end tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-3 text-end">
                          <Input
                            type="number"
                            value={v.stock}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((item, i) =>
                                  i === vIdx ? { ...item, stock: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            className="h-11 lg:h-7 text-xs w-20 ms-auto text-end tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </DetailCard>

        {/* SEO Card with Google-Style Preview */}
        <DetailCard
          title="Search Engine Listing (SEO)"
          icon={<Globe className="h-4 w-4" />}
          description="Customize how this product appears in Google search results and social previews."
        >
          <div className="space-y-4">
            <div className="rounded-[16px] border border-line bg-surface-tint p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-text">
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  https://lumora.store › product › {watched.slug || 'product-handle'}
                </span>
              </div>
              <p className="text-base font-medium text-forest dark:text-sage truncate">
                {watched.seoTitle || watched.title || 'Product Page Title | Lumora'}
              </p>
              <p className="text-xs text-muted-text line-clamp-2">
                {watched.seoDescription ||
                  'Add a concise meta description highlighting material weight, fit notes, and 30-day complimentary returns.'}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="prod-seo-title">SEO Title ({(watched.seoTitle || '').length}/70)</Label>
                <Input id="prod-seo-title" {...register('seoTitle')} maxLength={70} />
                <FieldError message={errors.seoTitle?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-slug">URL Handle (Slug) *</Label>
                <Input id="prod-slug" {...register('slug')} className="font-mono text-xs" />
                <FieldError message={errors.slug?.message} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-seo-desc">
                Meta Description ({(watched.seoDescription || '').length}/165)
              </Label>
              <textarea
                id="prod-seo-desc"
                rows={2}
                maxLength={165}
                {...register('seoDescription')}
                className="w-full rounded-[14px] border border-line bg-surface p-3 text-xs text-ink"
              />
              <FieldError message={errors.seoDescription?.message} />
            </div>
          </div>
        </DetailCard>
      </AdminDetailTemplate>

      <ConfirmDialog
        open={unsavedCancelConfirm}
        onOpenChange={setUnsavedCancelConfirm}
        title="Discard unsaved changes?"
        description="You have edited fields that have not been saved to the catalog yet."
        confirmLabel="Discard edits"
        onConfirm={() => navigate('/admin/products')}
      />
    </form>
  );
}
