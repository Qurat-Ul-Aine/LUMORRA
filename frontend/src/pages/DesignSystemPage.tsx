import { useState } from 'react';
import { Heart, PackageSearch, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Chip,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  EmptyState,
  Input,
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
  Pagination,
  PriceTag,
  Rating,
  SectionHeader,
  SelectField,
  Skeleton,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from '@/src/components/ui';
import { ProductCard } from '@/src/components/ProductCard';
import { SeoHead } from '@/src/components/SeoHead';
import { getLiveStorefrontProducts } from '@/src/api/sharedStore';

const COLOR_TOKENS = [
  { name: 'Forest Primary', token: '--token-forest', hex: '#214B40', cls: 'bg-forest', darkText: false },
  { name: 'Sage Botanical', token: '--token-sage', hex: '#8FA98A', cls: 'bg-sage', darkText: true },
  { name: 'Blush Accent', token: '--token-blush', hex: '#EBC3C3', cls: 'bg-blush', darkText: true },
  { name: 'Cream Canvas', token: '--token-cream', hex: '#F7F1EA', cls: 'bg-cream border border-line', darkText: true },
  { name: 'White Card', token: '--token-white', hex: '#FFFFFF', cls: 'bg-surface border border-line', darkText: true },
  { name: 'Ink Text', token: '--token-ink', hex: '#1F2A25', cls: 'bg-ink', darkText: false },
  { name: 'Muted Text', token: '--token-muted', hex: '#6B746F', cls: 'bg-muted-text', darkText: false },
  { name: 'Line Border', token: '--token-line', hex: '#E8E1D6', cls: 'bg-line', darkText: true },
];

const STATUS_TOKENS = [
  { name: 'Success', cls: 'bg-success-soft text-success border-success-border', hex: '#1F623E / #EAF4EE' },
  { name: 'Warning', cls: 'bg-warning-soft text-warning border-warning-border', hex: '#8C5310 / #FBF2E4' },
  { name: 'Error', cls: 'bg-error-soft text-error border-error-border', hex: '#A92B24 / #FBECEC' },
];

export function DesignSystemPage() {
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [nameInput, setNameInput] = useState('Clara Lindqvist');
  const [emailInput, setEmailInput] = useState('invalid-email');
  const [notesInput, setNotesInput] = useState('');
  const [categorySelect, setCategorySelect] = useState('women');
  const [showErrors, setShowErrors] = useState(true);
  const [activeChips, setActiveChips] = useState<string[]>(['Linen', 'Organic Cotton']);
  const [page, setPage] = useState(2);
  const [sliderVal, setSliderVal] = useState([120]);
  const [checkedDemo, setCheckedDemo] = useState(true);

  const sampleProduct = getLiveStorefrontProducts()[0];

  const toggleChip = (label: string) => {
    setActiveChips((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  return (
    <div className="bg-cream text-ink min-h-screen pb-24">
      <SeoHead
        title="Design System"
        description="Unified Lumora design tokens, typography, shadows, motion, and canonical component library."
        canonicalPath="/design-system"
        noindex
      />

      <div className="container-lumora section-lumora space-y-16">
        <header className="space-y-4 border-b border-line pb-10">
          <Breadcrumb items={[{ label: 'Design System' }]} />
          <p className="eyebrow">Single Source of Truth · v1.0</p>
          <h1 className="type-display">Lumora Design System</h1>
          <p className="type-body text-muted-text prose-measure">
            Centralized tokens, typography hierarchy, surface radii, soft shadows, and reusable interface components shared across the Storefront, Account, Checkout, and Admin workspace.
          </p>
        </header>

        {/* 1. COLORS */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="01 · Color Palette"
            title="Tokens & Semantic Status"
            subtitle="Brand botanical tones paired with neutral cream, white cards, ink typography, and accessible status pairs."
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {COLOR_TOKENS.map((item) => (
              <Card key={item.name} className="overflow-hidden">
                <div className={`h-24 w-full ${item.cls}`} />
                <div className="p-4 space-y-1">
                  <p className="text-sm font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-muted-text font-mono tabular-nums">{item.hex}</p>
                  <p className="text-[11px] text-muted-text font-mono">{item.token}</p>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {STATUS_TOKENS.map((st) => (
              <div key={st.name} className={`rounded-[24px] border p-5 ${st.cls}`}>
                <p className="text-sm font-semibold">{st.name} Soft Surface</p>
                <p className="text-xs opacity-85 mt-1 font-mono">{st.hex}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. TYPOGRAPHY */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="02 · Typography"
            title="Cormorant Garamond & Inter Scale"
            subtitle="Headings in Cormorant Garamond, UI and body copy in Inter, maximum 65ch line length for paragraphs."
          />

          <Card padding="lg" className="space-y-6 divide-y divide-line">
            <div className="pb-5 space-y-1">
              <span className="eyebrow">Eyebrow · 0.2em Tracking</span>
              <p className="text-xs text-muted-text">11px uppercase semi-bold</p>
            </div>
            <div className="pb-5">
              <p className="type-display">Display · 64 / 68</p>
            </div>
            <div className="pb-5">
              <h1 className="type-h1">Heading 1 · 48px</h1>
            </div>
            <div className="pb-5">
              <h2 className="type-h2">Heading 2 · 36px</h2>
            </div>
            <div className="pb-5">
              <h3 className="type-h3">Heading 3 · 28px</h3>
            </div>
            <div className="pb-5">
              <h4 className="type-h4">Heading 4 · 22px</h4>
            </div>
            <div className="pb-5 space-y-2">
              <p className="type-body prose-measure text-ink">
                Body 16 / 26 — Crafted from breathable European flax linen and finished with corozo nut buttons. Every garment is pre-washed for softness from the first wear.
              </p>
              <p className="type-small text-muted-text">
                Small 14px — Used for metadata, table rows, and helper descriptions.
              </p>
              <p className="type-caption text-muted-text">
                Caption 12px — Secondary timestamps, SKU codes, and fine print.
              </p>
            </div>
          </Card>
        </section>

        {/* 3. SPACING, RADII, SHADOWS & MOTION */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="03 · Geometry & Elevation"
            title="Radii, Soft Shadows & Motion"
            subtitle="4px base scale, 80px desktop / 48px mobile sections, 1280px max width, and strictly two soft shadows."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card padding="md" className="space-y-2">
              <p className="eyebrow">Surface Border</p>
              <h4 className="type-h4">24px Card Radius</h4>
              <p className="type-small text-muted-text">1px solid #E8E1D6 line border without heavy shadow.</p>
            </Card>

            <Card elevated padding="md" className="space-y-2">
              <p className="eyebrow">Shadow 01</p>
              <h4 className="type-h4">Soft Card Shadow</h4>
              <p className="type-small text-muted-text">Used for elevated cards and active tab triggers.</p>
            </Card>

            <Card interactive padding="md" className="shadow-floating border-transparent space-y-2">
              <p className="eyebrow">Shadow 02 + Motion</p>
              <h4 className="type-h4">Floating &amp; Hover Lift</h4>
              <p className="type-small text-muted-text">Hover to see the 3px ease-out lift and floating elevation.</p>
            </Card>
          </div>
        </section>

        {/* 4. BUTTONS & BADGES & CHIPS */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="04 · Interactive Controls"
            title="Buttons, Badges & Chips"
            subtitle="Full pill geometry with consistent hover, visible focus ring, active press, loading, and disabled states."
          />

          <Card padding="lg" className="space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-text">
                Button Variants &amp; Sizes
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="blush">Blush Promo</Button>
                <Button variant="ghost">Ghost Action</Button>
                <Button variant="icon" aria-label="Add to wishlist">
                  <Heart className="h-4 w-4" />
                </Button>
                <Button
                  variant="primary"
                  loading={loadingDemo}
                  onClick={() => {
                    setLoadingDemo(true);
                    setTimeout(() => setLoadingDemo(false), 1200);
                  }}
                >
                  {loadingDemo ? 'Saving...' : 'Trigger Loading'}
                </Button>
                <Button variant="primary" disabled>
                  Disabled
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button size="sm">Small Pill</Button>
                <Button size="md">Medium Pill</Button>
                <Button size="lg">Large Pill</Button>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-line">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-text">
                Semantic Badges
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="neutral">Neutral</Badge>
                <Badge variant="primary">New Arrival</Badge>
                <Badge variant="sage">Botanical</Badge>
                <Badge variant="blush">Sale -20%</Badge>
                <Badge variant="success">Delivered</Badge>
                <Badge variant="warning">Low Stock</Badge>
                <Badge variant="error">Action Required</Badge>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-line">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-text">
                Filter &amp; Removable Chips
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {['Linen', 'Organic Cotton', 'Calfskin', 'Stoneware'].map((material) => (
                  <Chip
                    key={material}
                    selected={activeChips.includes(material)}
                    count={14}
                    onClick={() => toggleChip(material)}
                  >
                    {material}
                  </Chip>
                ))}
              </div>
              {activeChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs text-muted-text">Removable active filters:</span>
                  {activeChips.map((chip) => (
                    <Chip key={chip} removable onRemove={() => toggleChip(chip)}>
                      {chip}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </section>

        {/* 5. FORM INPUTS */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="05 · Form Fields"
            title="Floating Labels & Error States"
            subtitle="14px radius across inputs, selects, and textareas with clear inline validation."
          />

          <Card padding="lg" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">Validation Preview</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowErrors((prev) => !prev)}
              >
                {showErrors ? 'Hide Error State' : 'Show Error State'}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                label="Full name"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                hint="As printed on your delivery label."
              />
              <Input
                label="Email address"
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                error={showErrors ? 'Enter a valid email address such as name@domain.com.' : undefined}
              />
              <SelectField
                label="Preferred department"
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
              >
                <option value="women">Women&apos;s Apparel</option>
                <option value="men">Men&apos;s Tailoring</option>
                <option value="home-living">Home &amp; Living</option>
                <option value="beauty">Clean Botanicals</option>
              </SelectField>
              <Input label="Disabled field" value="Read-only account ID" disabled />
            </div>

            <Textarea
              label="Delivery instructions"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Gate code or concierge hours..."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="flex items-center gap-3">
                <Checkbox
                  id="ds-checkbox"
                  checked={checkedDemo}
                  onCheckedChange={(v) => setCheckedDemo(Boolean(v))}
                />
                <label htmlFor="ds-checkbox" className="text-sm text-ink cursor-pointer">
                  Receive restock alerts for saved linen sizes
                </label>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-text tabular-nums">
                  <span>Price ceiling</span>
                  <span className="font-medium text-ink">${sliderVal[0]}</span>
                </div>
                <Slider value={sliderVal} onValueChange={setSliderVal} max={300} step={10} />
              </div>
            </div>
          </Card>
        </section>

        {/* 6. OVERLAYS, NAVIGATION & FEEDBACK */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="06 · Patterns & Overlays"
            title="Tabs, Accordion, Modal, Drawer & Toast"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card padding="lg" className="space-y-6">
              <Tabs defaultValue="care">
                <TabsList>
                  <TabsTrigger value="care">Fabric &amp; Care</TabsTrigger>
                  <TabsTrigger value="shipping">Shipping</TabsTrigger>
                  <TabsTrigger value="fit">Fit Notes</TabsTrigger>
                </TabsList>
                <TabsContent value="care" className="text-sm text-muted-text prose-measure">
                  Machine wash cold on a gentle cycle with mild botanical detergent. Line dry away from direct sunlight.
                </TabsContent>
                <TabsContent value="shipping" className="text-sm text-muted-text prose-measure">
                  Tracked complimentary delivery on orders over $50 with 30-day prepaid returns.
                </TabsContent>
                <TabsContent value="fit" className="text-sm text-muted-text prose-measure">
                  Relaxed tailored silhouette. Take your usual size for an easy drape.
                </TabsContent>
              </Tabs>

              <Accordion type="single" collapsible defaultValue="q1">
                <AccordionItem value="q1">
                  <AccordionTrigger>How are linen dyes finished?</AccordionTrigger>
                  <AccordionContent>
                    Every batch is OEKO-TEX certified and enzyme-washed without harsh chlorine bleaches.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q2">
                  <AccordionTrigger>Do prices update automatically by currency?</AccordionTrigger>
                  <AccordionContent>
                    Yes, PriceTag converts USD base prices into your selected storefront locale using tabular numerals.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </Card>

            <Card padding="lg" className="space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-text">
                  Modals, Drawers &amp; Toasts
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <Modal>
                    <ModalTrigger asChild>
                      <Button variant="primary">Open Modal</Button>
                    </ModalTrigger>
                    <ModalContent>
                      <ModalHeader>
                        <ModalTitle>Seasonal Atelier Dispatch</ModalTitle>
                        <ModalDescription>
                          Dialogs share the 24px card radius and floating shadow across customer and admin views.
                        </ModalDescription>
                      </ModalHeader>
                      <ModalFooter>
                        <Button variant="secondary" type="button">
                          Cancel
                        </Button>
                        <Button variant="primary" type="button">
                          Confirm
                        </Button>
                      </ModalFooter>
                    </ModalContent>
                  </Modal>

                  <Drawer>
                    <DrawerTrigger asChild>
                      <Button variant="secondary">Open Drawer</Button>
                    </DrawerTrigger>
                    <DrawerContent>
                      <DrawerHeader>
                        <DrawerTitle>Side Drawer Panel</DrawerTitle>
                      </DrawerHeader>
                      <p className="text-sm text-muted-text prose-measure">
                        Used consistently for Mini Cart, Mobile Navigation, Filter Sidebars, and Product Comparisons.
                      </p>
                    </DrawerContent>
                  </Drawer>

                  <Button
                    variant="secondary"
                    onClick={() => toast.success('Item added to bag', { description: 'Ships within 24 hours.' })}
                  >
                    <Sparkles className="h-4 w-4" />
                    Success Toast
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => toast.error('Promo code expired', { description: 'Try SPRING10 at checkout.' })}
                  >
                    Error Toast
                  </Button>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-line">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-text">
                  Pagination &amp; Skeleton
                </p>
                <Pagination
                  currentPage={page}
                  totalPages={5}
                  onPageChange={setPage}
                  hasMore
                  onLoadMore={() => toast.info('Loading next 12 items')}
                />
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 7. E-COMMERCE COMPOSITES */}
        <section className="space-y-6">
          <SectionHeader
            eyebrow="07 · Storefront Composites"
            title="ProductCard, Rating, PriceTag & EmptyState"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4">
              {sampleProduct && <ProductCard product={sampleProduct} showCompare />}
            </div>

            <div className="lg:col-span-8 space-y-6">
              <Card padding="lg" className="flex flex-wrap items-center justify-between gap-6">
                <div className="space-y-2">
                  <p className="eyebrow">PriceTag</p>
                  <PriceTag price={128} originalPrice={160} size="lg" showDiscountBadge />
                </div>
                <div className="space-y-2">
                  <p className="eyebrow">Rating</p>
                  <Rating value={4.8} count={142} showStars size="md" />
                </div>
                <div className="space-y-2">
                  <p className="eyebrow">Quick Action</p>
                  <Button size="sm">
                    <ShoppingBag className="h-4 w-4" />
                    Add to bag
                  </Button>
                </div>
              </Card>

              <EmptyState
                icon={PackageSearch}
                title="No matching pieces found"
                description="Clear active filters or browse our New Arrivals edit for fresh seasonal silhouettes."
                actionLabel="Clear filters"
                onAction={() => setActiveChips([])}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
