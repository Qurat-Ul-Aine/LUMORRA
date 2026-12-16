import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';

interface SizeGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SizeGuideModal({ open, onOpenChange }: SizeGuideModalProps) {
  const [fitGroup, setFitGroup] = useState<'women' | 'men' | 'shoes'>('women');
  const [heightCm, setHeightCm] = useState('168');
  const [weightKg, setWeightKg] = useState('62');
  const [footCm, setFootCm] = useState('25.0');
  const [fitPreference, setFitPreference] = useState<'tailored' | 'standard' | 'relaxed'>('standard');

  const recommendedSize = useMemo(() => {
    if (fitGroup === 'shoes') {
      const f = Number(footCm) || 25;
      if (f < 23.8) return 'EU 37 (US W 6.5 / M 5)';
      if (f < 24.5) return 'EU 38 (US W 7.5 / M 6)';
      if (f < 25.2) return 'EU 39 (US W 8.5 / M 6.5)';
      if (f < 25.9) return 'EU 40 (US W 9 / M 7)';
      if (f < 26.6) return 'EU 41 (US W 10 / M 8)';
      if (f < 27.3) return 'EU 42 (US W 11 / M 9)';
      if (f < 28.0) return 'EU 43 (US W 12 / M 10)';
      return 'EU 44 (US W 13 / M 11)';
    }

    const h = Number(heightCm) || 168;
    const w = Number(weightKg) || 62;
    const score = (w - 45) * 1.15 + (h - 155) * 0.45 + (fitPreference === 'relaxed' ? 6 : fitPreference === 'tailored' ? -4 : 0);

    if (fitGroup === 'women') {
      if (score < 14) return 'XS';
      if (score < 26) return 'S';
      if (score < 40) return 'M';
      if (score < 54) return 'L';
      return 'XL';
    }

    if (score < 24) return 'S';
    if (score < 38) return 'M';
    if (score < 54) return 'L';
    return 'XL';
  }, [fitGroup, heightCm, weightKg, footCm, fitPreference]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pe-10">
          <DialogTitle className="font-display text-2xl">International Size Guide</DialogTitle>
          <DialogDescription>
            Measurements are body measurements in inches. If you are between sizes, we recommend sizing up for relaxed linen styles.
          </DialogDescription>
        </DialogHeader>

        {/* Find My Size Mini Calculator */}
        <div className="rounded-[24px] border border-line bg-cream p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Find my size</h3>
            <span className="text-xs font-semibold text-forest bg-surface px-3 py-1 rounded-full border border-line">
              Suggested: {recommendedSize}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-muted-text mb-1">Department</label>
              <select
                value={fitGroup}
                onChange={(e) => setFitGroup(e.target.value as 'women' | 'men' | 'shoes')}
                className="w-full h-11 lg:h-9 rounded-[14px] border border-line bg-surface px-2.5 text-sm lg:text-xs text-ink"
              >
                <option value="women">Women&apos;s Apparel</option>
                <option value="men">Men&apos;s Apparel</option>
                <option value="shoes">Footwear</option>
              </select>
            </div>

            {fitGroup === 'shoes' ? (
              <div>
                <label className="block text-muted-text mb-1">Foot Length (cm)</label>
                <Input
                  type="number"
                  step="0.1"
                  min={21}
                  max={31}
                  value={footCm}
                  onChange={(e) => setFootCm(e.target.value)}
                  className="h-11 lg:h-9 text-sm lg:text-xs tabular-nums"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-muted-text mb-1">Height (cm)</label>
                  <Input
                    type="number"
                    min={140}
                    max={210}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="h-11 lg:h-9 text-sm lg:text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-muted-text mb-1">Weight (kg)</label>
                  <Input
                    type="number"
                    min={40}
                    max={140}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="h-11 lg:h-9 text-sm lg:text-xs tabular-nums"
                  />
                </div>
              </>
            )}

            {fitGroup !== 'shoes' && (
              <div className="col-span-2 sm:col-span-3 flex flex-wrap items-center gap-2 pt-1">
                <span className="text-muted-text">Preferred fit:</span>
                {(['tailored', 'standard', 'relaxed'] as const).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setFitPreference(pref)}
                    className={`px-3 py-1.5 min-h-[44px] lg:min-h-0 rounded-full border capitalize cursor-pointer transition-colors ${
                      fitPreference === pref
                        ? 'bg-forest text-white border-forest'
                        : 'bg-surface text-ink border-line hover:border-forest'
                    }`}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <Tabs defaultValue="women" className="mt-2">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="women">Women&apos;s Apparel</TabsTrigger>
            <TabsTrigger value="men">Men&apos;s Apparel</TabsTrigger>
            <TabsTrigger value="shoes">Footwear (EU/US)</TabsTrigger>
          </TabsList>

          <TabsContent value="women">
            <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
              <table className="w-full text-sm text-start tabular-nums">
                <thead className="bg-surface-subtle text-xs text-muted-text">
                  <tr>
                    <th className="py-2.5 px-3 text-start">Size</th>
                    <th className="py-2.5 px-3 text-start">US</th>
                    <th className="py-2.5 px-3 text-start">EU</th>
                    <th className="py-2.5 px-3 text-start">Bust</th>
                    <th className="py-2.5 px-3 text-start">Waist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ['XS', '0–2', '32–34', '32"', '25"'],
                    ['S', '4–6', '36', '34"', '27"'],
                    ['M', '8–10', '38–40', '36"', '29"'],
                    ['L', '12–14', '42', '39"', '32"'],
                    ['XL', '16', '44', '42"', '35"'],
                  ].map((row) => (
                    <tr key={row[0]}>
                      <td className="py-2.5 px-3 font-semibold">{row[0]}</td>
                      <td className="py-2.5 px-3">{row[1]}</td>
                      <td className="py-2.5 px-3">{row[2]}</td>
                      <td className="py-2.5 px-3">{row[3]}</td>
                      <td className="py-2.5 px-3">{row[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="men">
            <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
              <table className="w-full text-sm text-start tabular-nums">
                <thead className="bg-surface-subtle text-xs text-muted-text">
                  <tr>
                    <th className="py-2.5 px-3 text-start">Size</th>
                    <th className="py-2.5 px-3 text-start">Chest</th>
                    <th className="py-2.5 px-3 text-start">Shoulder</th>
                    <th className="py-2.5 px-3 text-start">Sleeve</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ['S', '36–38"', '17.2"', '24.5"'],
                    ['M', '39–41"', '18.0"', '25.2"'],
                    ['L', '42–44"', '18.8"', '26.0"'],
                    ['XL', '45–47"', '19.5"', '26.5"'],
                  ].map((row) => (
                    <tr key={row[0]}>
                      <td className="py-2.5 px-3 font-semibold">{row[0]}</td>
                      <td className="py-2.5 px-3">{row[1]}</td>
                      <td className="py-2.5 px-3">{row[2]}</td>
                      <td className="py-2.5 px-3">{row[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="shoes">
            <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
              <table className="w-full text-sm text-start tabular-nums">
                <thead className="bg-surface-subtle text-xs text-muted-text">
                  <tr>
                    <th className="py-2.5 px-3 text-start">EU</th>
                    <th className="py-2.5 px-3 text-start">US Men</th>
                    <th className="py-2.5 px-3 text-start">US Women</th>
                    <th className="py-2.5 px-3 text-start">Foot (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ['37', '5', '6.5', '23.5 cm'],
                    ['38', '6', '7.5', '24.2 cm'],
                    ['39', '6.5', '8.5', '24.9 cm'],
                    ['40', '7', '9', '25.5 cm'],
                    ['41', '8', '10', '26.2 cm'],
                    ['42', '9', '11', '26.9 cm'],
                    ['43', '10', '12', '27.6 cm'],
                    ['44', '11', '13', '28.3 cm'],
                  ].map((row) => (
                    <tr key={row[0]}>
                      <td className="py-2.5 px-3 font-semibold">{row[0]}</td>
                      <td className="py-2.5 px-3">{row[1]}</td>
                      <td className="py-2.5 px-3">{row[2]}</td>
                      <td className="py-2.5 px-3">{row[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
