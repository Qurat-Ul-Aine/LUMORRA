import React, { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  MapPin,
  Package,
  Plus,
  Save,
  Trash2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { DetailCard } from '@/src/components/admin/AdminDetailTemplate';
import { SoftPill, ToggleSwitch } from '@/src/components/admin/AdminListTemplate';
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
import { cn } from '@/src/lib/utils';
import {
  ShippingRateRule,
  ShippingSettingsConfig,
  ShippingZone,
} from '@/src/types/admin';

interface ShippingSettingsViewProps {
  shippingCfg: ShippingSettingsConfig;
  brandName: string;
  onSave: (next: ShippingSettingsConfig) => Promise<void>;
}

export function ShippingSettingsView({
  shippingCfg: initialCfg,
  brandName,
  onSave,
}: ShippingSettingsViewProps) {
  const [draft, setDraft] = useState<ShippingSettingsConfig>(initialCfg);
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    initialCfg.zones[0]?.id ?? ''
  );
  const [saving, setSaving] = useState(false);

  // Add zone modal
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneCountries, setNewZoneCountries] = useState('');

  // Inline new rate draft for active zone
  const [newRate, setNewRate] = useState<{
    name: string;
    basis: 'price' | 'weight';
    minVal: string;
    maxVal: string;
    fee: string;
    estimatedDays: string;
    carrier: string;
  }>({
    name: '',
    basis: 'price',
    minVal: '0',
    maxVal: '150',
    fee: '12',
    estimatedDays: '2–4 business days',
    carrier: 'DHL Tracked',
  });

  // Add pickup showroom
  const [newPickupName, setNewPickupName] = useState('');
  const [newPickupAddr, setNewPickupAddr] = useState('');
  const [newPickupHours, setNewPickupHours] = useState('Mon–Sat 10 AM – 6 PM');

  // Sync if parent reloads backup/reset
  React.useEffect(() => {
    setDraft(initialCfg);
    if (!initialCfg.zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(initialCfg.zones[0]?.id ?? '');
    }
  }, [initialCfg, selectedZoneId]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(initialCfg),
    [draft, initialCfg]
  );

  const selectedZone: ShippingZone | null = useMemo(
    () => draft.zones.find((z) => z.id === selectedZoneId) || draft.zones[0] || null,
    [draft.zones, selectedZoneId]
  );

  const handlePersist = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim() || !newZoneCountries.trim()) {
      toast.error('Enter a zone name and at least one country.');
      return;
    }
    const created: ShippingZone = {
      id: `zn-${Date.now()}`,
      name: newZoneName.trim(),
      countries: newZoneCountries
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      rates: [],
    };
    setDraft((prev) => ({ ...prev, zones: [...prev.zones, created] }));
    setSelectedZoneId(created.id);
    setNewZoneName('');
    setNewZoneCountries('');
    setZoneModalOpen(false);
    toast.success(`Added zone "${created.name}"`);
  };

  const handleDeleteZone = (zoneId: string) => {
    setDraft((prev) => {
      const nextZones = prev.zones.filter((z) => z.id !== zoneId);
      if (selectedZoneId === zoneId) {
        setSelectedZoneId(nextZones[0]?.id ?? '');
      }
      return { ...prev, zones: nextZones };
    });
  };

  const updateRateField = <K extends keyof ShippingRateRule>(
    zoneId: string,
    rateId: string,
    key: K,
    value: ShippingRateRule[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      zones: prev.zones.map((z) =>
        z.id === zoneId
          ? {
              ...z,
              rates: z.rates.map((r) => (r.id === rateId ? { ...r, [key]: value } : r)),
            }
          : z
      ),
    }));
  };

  const handleAddRate = () => {
    if (!selectedZone) return;
    if (!newRate.name.trim()) {
      toast.error('Enter a rate name.');
      return;
    }
    const created: ShippingRateRule = {
      id: `sr-${Date.now()}`,
      name: newRate.name.trim(),
      basis: newRate.basis,
      minVal: Number(newRate.minVal) || 0,
      maxVal: Number(newRate.maxVal) || 100,
      fee: Number(newRate.fee) || 0,
      estimatedDays: newRate.estimatedDays.trim() || '2–4 business days',
      carrier: newRate.carrier.trim() || 'DHL Express',
    };
    setDraft((prev) => ({
      ...prev,
      zones: prev.zones.map((z) =>
        z.id === selectedZone.id ? { ...z, rates: [...z.rates, created] } : z
      ),
    }));
    setNewRate({
      name: '',
      basis: 'price',
      minVal: '0',
      maxVal: '150',
      fee: '12',
      estimatedDays: '2–4 business days',
      carrier: 'DHL Tracked',
    });
  };

  const handleDeleteRate = (zoneId: string, rateId: string) => {
    setDraft((prev) => ({
      ...prev,
      zones: prev.zones.map((z) =>
        z.id === zoneId ? { ...z, rates: z.rates.filter((r) => r.id !== rateId) } : z
      ),
    }));
  };

  const handleAddPickup = () => {
    if (!newPickupName.trim() || !newPickupAddr.trim()) {
      toast.error('Enter pickup studio name and street address.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      pickupLocations: [
        ...prev.pickupLocations,
        {
          id: `pk-${Date.now()}`,
          name: newPickupName.trim(),
          address: newPickupAddr.trim(),
          hours: newPickupHours.trim() || 'Mon–Sat 10 AM – 6 PM',
          prepTime: 'Ready in 2 hours',
          enabled: true,
        },
      ],
    }));
    setNewPickupName('');
    setNewPickupAddr('');
    toast.success('Pickup location added');
  };

  return (
    <form onSubmit={handlePersist} className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Shipping &amp; Delivery
          </h1>
          <p className="text-sm text-muted-text mt-1">
            Configure complimentary shipping thresholds, regional zones, inline rate rules, carriers, and packing slips.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDraft(initialCfg)}
              className="rounded-full"
            >
              Discard
            </Button>
          )}
          <Button type="submit" size="sm" disabled={saving} className="gap-1.5 rounded-full">
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Shipping'}</span>
          </Button>
        </div>
      </div>

      {/* Free-Shipping Threshold Card */}
      <DetailCard
        title="Free-Shipping Threshold &amp; Default Flat Rates"
        description="Orders meeting the complimentary threshold automatically unlock free standard delivery across eligible domestic zones."
        icon={<Truck className="h-4 w-4" />}
        headerAction={
          <SoftPill tone="forest" className="tabular-nums">
            Free over ${draft.freeShippingThreshold.toFixed(0)}
          </SoftPill>
        }
      >
        <div className="grid sm:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1.5">
            <Label>Free Shipping Threshold ($)</Label>
            <Input
              type="number"
              min={0}
              value={draft.freeShippingThreshold}
              onChange={(e) =>
                setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) || 0 })
              }
              className="tabular-nums font-semibold"
            />
            <p className="text-[11px] text-muted-text">Set to 0 to offer free shipping on all orders.</p>
          </div>
          <div className="space-y-1.5">
            <Label>Standard Flat Rate ($)</Label>
            <Input
              type="number"
              min={0}
              step="0.5"
              value={draft.standardShippingFee}
              onChange={(e) =>
                setDraft({ ...draft, standardShippingFee: Number(e.target.value) || 0 })
              }
              className="tabular-nums"
            />
            <p className="text-[11px] text-muted-text">Fallback rate below complimentary threshold.</p>
          </div>
          <div className="space-y-1.5">
            <Label>Express Air Flat Rate ($)</Label>
            <Input
              type="number"
              min={0}
              step="0.5"
              value={draft.expressShippingFee}
              onChange={(e) =>
                setDraft({ ...draft, expressShippingFee: Number(e.target.value) || 0 })
              }
              className="tabular-nums"
            />
            <p className="text-[11px] text-muted-text">Priority 1–2 day air courier upgrade fee.</p>
          </div>
        </div>
      </DetailCard>

      {/* Split Master-Detail: Zone Cards Left, Selected Zone Inline Rate Editor Right */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Zone Cards */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="type-h4 font-display text-ink">Shipping Zones</h2>
              <p className="text-xs text-muted-text">Select a zone to edit its rates.</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setZoneModalOpen(true)}
              className="gap-1 rounded-full"
            >
              <Plus className="h-3.5 w-3.5" /> Add Zone
            </Button>
          </div>

          <div className="space-y-2.5">
            {draft.zones.map((zone) => {
              const isSelected = selectedZone?.id === zone.id;
              return (
                <div
                  key={zone.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedZoneId(zone.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedZoneId(zone.id);
                    }
                  }}
                  className={cn(
                    'rounded-[20px] border p-4 cursor-pointer transition-all text-xs space-y-2',
                    isSelected
                      ? 'border-forest bg-forest-soft/35 shadow-card dark:border-sage'
                      : 'border-line bg-surface hover:border-forest/40'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          'h-7 w-7 rounded-full flex items-center justify-center shrink-0',
                          isSelected
                            ? 'bg-forest text-white'
                            : 'bg-surface-tint text-muted-text'
                        )}
                      >
                        <Globe className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-ink truncate">{zone.name}</p>
                        <p className="text-[11px] text-muted-text tabular-nums">
                          {zone.rates.length} {zone.rates.length === 1 ? 'rate' : 'rates'} · {zone.countries.length} countries
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${zone.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteZone(zone.id);
                      }}
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-muted-text hover:text-error hover:bg-error-soft/40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-muted-text line-clamp-2">
                    {zone.countries.join(', ')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Zone's Inline Rate Editor */}
        <div className="lg:col-span-8">
          {selectedZone ? (
            <DetailCard
              title={`${selectedZone.name} Rates`}
              description={`Countries covered: ${selectedZone.countries.join(', ')}`}
              noBodyPadding
              headerAction={
                <SoftPill tone="neutral" className="tabular-nums">
                  {selectedZone.rates.length} active rule(s)
                </SoftPill>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-tint border-b border-line text-muted-text text-left">
                      <th className="py-2.5 px-4 font-medium">Rate Name</th>
                      <th className="py-2.5 px-2 font-medium w-28">Basis</th>
                      <th className="py-2.5 px-2 font-medium w-20 text-right">Min</th>
                      <th className="py-2.5 px-2 font-medium w-20 text-right">Max</th>
                      <th className="py-2.5 px-2 font-medium w-24 text-right">Fee ($)</th>
                      <th className="py-2.5 px-2 font-medium w-36">Delivery ETA</th>
                      <th className="py-2.5 px-3 font-medium w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {selectedZone.rates.map((r) => (
                      <tr key={r.id} className="hover:bg-surface-tint/50">
                        <td className="py-2.5 px-4">
                          <Input
                            aria-label={`Rate name ${r.name}`}
                            value={r.name}
                            onChange={(e) => updateRateField(selectedZone.id, r.id, 'name', e.target.value)}
                            className="h-9 text-xs font-medium"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <select
                            aria-label={`Basis for ${r.name}`}
                            value={r.basis}
                            onChange={(e) =>
                              updateRateField(
                                selectedZone.id,
                                r.id,
                                'basis',
                                e.target.value as 'price' | 'weight'
                              )
                            }
                            className="w-full h-9 rounded-[12px] border border-line bg-surface-tint text-ink px-2 text-xs"
                          >
                            <option value="price">Price ($)</option>
                            <option value="weight">Weight (kg)</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-2">
                          <Input
                            type="number"
                            min={0}
                            aria-label={`Minimum value for ${r.name}`}
                            value={r.minVal}
                            onChange={(e) =>
                              updateRateField(selectedZone.id, r.id, 'minVal', Number(e.target.value) || 0)
                            }
                            className="h-9 text-xs text-end tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <Input
                            type="number"
                            min={0}
                            aria-label={`Maximum value for ${r.name}`}
                            value={r.maxVal}
                            onChange={(e) =>
                              updateRateField(selectedZone.id, r.id, 'maxVal', Number(e.target.value) || 0)
                            }
                            className="h-9 text-xs text-end tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <Input
                            type="number"
                            step="0.5"
                            min={0}
                            aria-label={`Fee for ${r.name}`}
                            value={r.fee}
                            onChange={(e) =>
                              updateRateField(selectedZone.id, r.id, 'fee', Number(e.target.value) || 0)
                            }
                            className="h-9 text-xs text-end tabular-nums font-semibold"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <Input
                            aria-label={`ETA for ${r.name}`}
                            value={r.estimatedDays}
                            onChange={(e) =>
                              updateRateField(selectedZone.id, r.id, 'estimatedDays', e.target.value)
                            }
                            className="h-9 text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-end">
                          <button
                            type="button"
                            aria-label={`Delete rate ${r.name}`}
                            onClick={() => handleDeleteRate(selectedZone.id, r.id)}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-full text-muted-text hover:text-error hover:bg-error-soft/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {selectedZone.rates.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-muted-text">
                          No shipping rate rules in this zone yet. Add your first rule below.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Inline Add Rate Footer Row */}
              <div className="p-4 bg-surface-tint border-t border-line space-y-2.5 text-xs">
                <p className="font-semibold text-ink">Add rate to {selectedZone.name}</p>
                <div className="grid grid-cols-2 sm:grid-cols-6 xl:grid-cols-12 gap-2 items-center">
                  <Input
                    placeholder="Rate name (e.g. Priority Air)"
                    value={newRate.name}
                    onChange={(e) => setNewRate({ ...newRate, name: e.target.value })}
                    className="col-span-2 sm:col-span-4 xl:col-span-4 h-10 lg:h-9 text-xs bg-surface"
                  />
                  <select
                    aria-label="New rate basis"
                    value={newRate.basis}
                    onChange={(e) =>
                      setNewRate({ ...newRate, basis: e.target.value as 'price' | 'weight' })
                    }
                    className="col-span-2 sm:col-span-2 xl:col-span-2 h-10 lg:h-9 rounded-[12px] border border-line bg-surface text-ink px-2 text-xs cursor-pointer"
                  >
                    <option value="price">By Price ($)</option>
                    <option value="weight">By Weight (kg)</option>
                  </select>
                  <Input
                    type="number"
                    placeholder="Min"
                    value={newRate.minVal}
                    onChange={(e) => setNewRate({ ...newRate, minVal: e.target.value })}
                    className="col-span-1 sm:col-span-2 xl:col-span-2 h-10 lg:h-9 text-xs bg-surface tabular-nums"
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={newRate.maxVal}
                    onChange={(e) => setNewRate({ ...newRate, maxVal: e.target.value })}
                    className="col-span-1 sm:col-span-2 xl:col-span-2 h-10 lg:h-9 text-xs bg-surface tabular-nums"
                  />
                  <Input
                    type="number"
                    placeholder="Fee ($)"
                    value={newRate.fee}
                    onChange={(e) => setNewRate({ ...newRate, fee: e.target.value })}
                    className="col-span-1 sm:col-span-1 xl:col-span-1 h-10 lg:h-9 text-xs bg-surface tabular-nums"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddRate}
                    className="col-span-1 sm:col-span-1 xl:col-span-1 gap-1 rounded-full h-10 lg:h-9 px-2.5"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="xl:sr-only 2xl:not-sr-only">Add</span>
                  </Button>
                </div>
              </div>
            </DetailCard>
          ) : (
            <DetailCard title="No shipping zones">
              <p className="text-xs text-muted-text">Create a shipping zone on the left to configure regional delivery rates.</p>
            </DetailCard>
          )}
        </div>
      </div>

      {/* Carriers & Pickup Locations */}
      <div className="grid lg:grid-cols-2 gap-5">
        <DetailCard
          title="Supported Carriers &amp; Tracking"
          description="Enable shipping couriers and customize customer tracking URL templates."
          icon={<Package className="h-4 w-4" />}
        >
          <div className="space-y-3 text-xs">
            {draft.carriers.map((car) => (
              <div
                key={car.id}
                className="rounded-[16px] border border-line bg-surface-tint p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{car.name}</span>
                    <SoftPill tone="neutral" className="font-mono">{car.code}</SoftPill>
                  </div>
                  <ToggleSwitch
                    checked={car.enabled}
                    onChange={() =>
                      setDraft({
                        ...draft,
                        carriers: draft.carriers.map((c) =>
                          c.id === car.id ? { ...c, enabled: !c.enabled } : c
                        ),
                      })
                    }
                    label={`Toggle carrier ${car.name}`}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <Input
                    value={car.estimatedWindow}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        carriers: draft.carriers.map((c) =>
                          c.id === car.id ? { ...c, estimatedWindow: e.target.value } : c
                        ),
                      })
                    }
                    placeholder="Delivery ETA"
                    className="h-9 text-xs bg-surface"
                  />
                  <Input
                    value={car.trackingUrlTemplate}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        carriers: draft.carriers.map((c) =>
                          c.id === car.id ? { ...c, trackingUrlTemplate: e.target.value } : c
                        ),
                      })
                    }
                    placeholder="Tracking URL template"
                    className="h-9 text-xs bg-surface"
                  />
                </div>
              </div>
            ))}
          </div>
        </DetailCard>

        <DetailCard
          title="Studio Pickup Locations"
          description="Offer local showroom collection with ready-in-hours estimates."
          icon={<MapPin className="h-4 w-4" />}
        >
          <div className="space-y-3 text-xs">
            {draft.pickupLocations.map((pk) => (
              <div
                key={pk.id}
                className="rounded-[16px] border border-line bg-surface-tint p-3.5 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-ink">{pk.name}</p>
                  <p className="text-[11px] text-muted-text">{pk.address}</p>
                  <p className="text-[11px] text-forest dark:text-sage mt-0.5">
                    {pk.hours} · {pk.prepTime}
                  </p>
                </div>
                <ToggleSwitch
                  checked={pk.enabled}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      pickupLocations: draft.pickupLocations.map((loc) =>
                        loc.id === pk.id ? { ...loc, enabled: !loc.enabled } : loc
                      ),
                    })
                  }
                  label={`Toggle pickup ${pk.name}`}
                />
              </div>
            ))}

            <div className="pt-2 border-t border-line space-y-2">
              <div className="grid sm:grid-cols-2 gap-2">
                <Input
                  placeholder="Showroom name"
                  value={newPickupName}
                  onChange={(e) => setNewPickupName(e.target.value)}
                  className="h-9 text-xs"
                />
                <Input
                  placeholder="Opening hours"
                  value={newPickupHours}
                  onChange={(e) => setNewPickupHours(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <Input
                  placeholder="Street address"
                  value={newPickupAddr}
                  onChange={(e) => setNewPickupAddr(e.target.value)}
                  className="h-9 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddPickup}
                  className="shrink-0 rounded-full"
                >
                  Add Studio
                </Button>
              </div>
            </div>
          </div>
        </DetailCard>
      </div>

      {/* Packing Slip Template & Live Preview */}
      <DetailCard
        title="Packing Slip Template"
        description="Customize printed fulfillment inserts and live barcode / pricing visibility."
      >
        <div className="grid lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-6 space-y-3">
            <div className="space-y-1.5">
              <Label>Header Note</Label>
              <textarea
                rows={2}
                value={draft.packingSlip.headerNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packingSlip: { ...draft.packingSlip, headerNote: e.target.value },
                  })
                }
                className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Footer Return Note</Label>
              <textarea
                rows={2}
                value={draft.packingSlip.footerNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    packingSlip: { ...draft.packingSlip, footerNote: e.target.value },
                  })
                }
                className="w-full rounded-[14px] border border-line bg-surface-tint text-ink p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
              />
            </div>
            <div className="flex flex-wrap gap-5 pt-1 text-ink">
              <label className="flex items-center gap-2 cursor-pointer">
                <ToggleSwitch
                  checked={draft.packingSlip.showSku}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      packingSlip: { ...draft.packingSlip, showSku: !draft.packingSlip.showSku },
                    })
                  }
                  label="Show SKU on packing slip"
                />
                <span>Show SKU</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <ToggleSwitch
                  checked={draft.packingSlip.showBarcode}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      packingSlip: {
                        ...draft.packingSlip,
                        showBarcode: !draft.packingSlip.showBarcode,
                      },
                    })
                  }
                  label="Show barcode on packing slip"
                />
                <span>Show Barcode</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <ToggleSwitch
                  checked={draft.packingSlip.showPrices}
                  onChange={() =>
                    setDraft({
                      ...draft,
                      packingSlip: {
                        ...draft.packingSlip,
                        showPrices: !draft.packingSlip.showPrices,
                      },
                    })
                  }
                  label="Show prices on packing slip"
                />
                <span>Show Prices</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[20px] border-2 border-dashed border-line bg-surface-tint text-ink p-5 space-y-3">
            <div className="flex flex-wrap justify-between items-start gap-2 border-b border-line pb-2.5">
              <div>
                <p className="font-display text-lg font-semibold tracking-wider">
                  {brandName.toUpperCase()}
                </p>
                <p className="text-[11px] text-muted-text">PACKING SLIP · #LUM-2026-8412</p>
              </div>
              {draft.packingSlip.showBarcode && (
                <div className="flex items-stretch gap-[1.5px] h-8">
                  {Array.from({ length: 22 }).map((_, i) => (
                    <span
                      key={i}
                      className="bg-ink"
                      style={{ width: i % 3 === 0 ? '2px' : '1px' }}
                    />
                  ))}
                </div>
              )}
            </div>
            <p className="text-[11px] text-muted-text">{draft.packingSlip.headerNote}</p>
            <div className="border-y border-line py-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between font-semibold">
                <span>
                  1 × Luxe Handbag (Cream){' '}
                  {draft.packingSlip.showSku && (
                    <span className="font-mono font-normal text-muted-text">[LUM-ACC-101]</span>
                  )}
                </span>
                {draft.packingSlip.showPrices && <span className="tabular-nums">$129.00</span>}
              </div>
            </div>
            <p className="text-[10px] text-muted-text">{draft.packingSlip.footerNote}</p>
          </div>
        </div>
      </DetailCard>

      {/* Sticky Bottom Save Bar when Dirty */}
      {isDirty && (
        <div className="sticky bottom-4 z-20 rounded-[22px] sm:rounded-full border border-forest/30 bg-surface/95 backdrop-blur px-5 py-3 shadow-card flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-ink">
            Unsaved changes in shipping configuration
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDraft(initialCfg)}
              className="rounded-full"
            >
              Discard
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="gap-1.5 rounded-full">
              <Check className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Shipping'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Add Zone Modal */}
      <Dialog open={zoneModalOpen} onOpenChange={setZoneModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">Add Shipping Zone</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddZone} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Zone Name</Label>
              <Input
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="e.g. Nordics & Baltic"
              />
            </div>
            <div className="space-y-1">
              <Label>Countries (comma-separated)</Label>
              <Input
                value={newZoneCountries}
                onChange={(e) => setNewZoneCountries(e.target.value)}
                placeholder="Sweden, Norway, Denmark, Finland"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setZoneModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Zone</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </form>
  );
}
