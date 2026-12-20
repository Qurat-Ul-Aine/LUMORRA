import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Gift,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { getSavedAddresses } from '@/src/api/authApi';
import { CheckoutOrderError, createOrder } from '@/src/api/ordersApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { GIFT_WRAP_FEE, useCart } from '@/src/context/CartContext';
import { useLocale } from '@/src/context/LocaleContext';
import { GLOBAL_COUNTRIES } from '@/src/i18n/translations';
import { cn } from '@/src/lib/utils';
import { PaymentMethod, ShippingAddress } from '@/src/types';
import {
  getLiveFullSettings,
  getLiveShippingSettings,
  useStoreSync,
} from '@/src/api/sharedStore';

type CheckoutStep = 1 | 2 | 3;
type DeliveryMethod = 'standard' | 'express' | 'pickup';

const DRAFT_KEY = 'lumora_checkout_draft_v1';

const STEPS: { id: CheckoutStep; label: string }[] = [
  { id: 1, label: 'Contact' },
  { id: 2, label: 'Shipping' },
  { id: 3, label: 'Payment' },
];

const PAYMENT_OPTIONS: {
  id: Exclude<PaymentMethod, 'gift-card'>;
  title: string;
  subtitle: string;
  icon: typeof CreditCard;
}[] = [
  {
    id: 'card',
    title: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, or Amex',
    icon: CreditCard,
  },
  {
    id: 'paypal',
    title: 'PayPal',
    subtitle: 'Pay with PayPal balance or linked bank',
    icon: ShieldCheck,
  },
  {
    id: 'apple-pay',
    title: 'Apple Pay',
    subtitle: 'One-tap express checkout',
    icon: Smartphone,
  },
  {
    id: 'cod',
    title: 'Cash on Delivery',
    subtitle: 'Pay upon tracked parcel handover',
    icon: Banknote,
  },
];

const STUDIO_PICKUP_LOCATIONS = [
  'Lumora SoHo Atelier — 112 Mercer St, New York, NY 10012',
  'Lumora Shoreditch Studio — 48 Redchurch St, London E2 7DP',
];

const ADDRESS_SUGGESTIONS: {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}[] = [
  {
    street: '480 Rhode Island St, Apt 4B',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94107',
    country: 'United States',
  },
  {
    street: '210 Mercer Street, Suite 3A',
    city: 'New York',
    state: 'NY',
    postalCode: '10012',
    country: 'United States',
  },
  {
    street: '74 Kensington High Street',
    city: 'London',
    state: 'Greater London',
    postalCode: 'W8 4SG',
    country: 'United Kingdom',
  },
  {
    street: '142 Queen Street West',
    city: 'Toronto',
    state: 'ON',
    postalCode: 'M5H 2N2',
    country: 'Canada',
  },
  {
    street: '14 Rue de Turenne',
    city: 'Paris',
    state: 'Île-de-France',
    postalCode: '75004',
    country: 'France',
  },
  {
    street: '88 George Street, Fitzroy',
    city: 'Melbourne',
    state: 'VIC',
    postalCode: '3065',
    country: 'Australia',
  },
];

const GIFT_CARDS: Record<string, number> = {
  'LUMORA-GIFT-25': 25,
  'LUMORA-CREDIT-50': 50,
  'GIFT50': 50,
};

function addBusinessDaysLabel(minDays: number, maxDays: number): string {
  const addDays = (days: number) => {
    const d = new Date();
    let remaining = days;
    while (remaining > 0) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) remaining -= 1;
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  return `${addDays(minDays)} – ${addDays(maxDays)}`;
}

function detectCardBrand(digits: string): 'Visa' | 'Mastercard' | 'Amex' | 'Discover' | 'Card' {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^6(?:011|5)/.test(digits)) return 'Discover';
  return 'Card';
}

function isValidLuhn(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  const brand = detectCardBrand(digits);
  if (brand === 'Amex') {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function validatePostalForCountry(postal: string, countryName: string): string | null {
  const trimmed = postal.trim();
  if (!trimmed) return 'Postal or ZIP code is required.';
  if (countryName === 'United States' && !/^\d{5}(-\d{4})?$/.test(trimmed)) {
    return 'Enter a valid 5-digit US ZIP code (e.g. 94107).';
  }
  if (
    countryName === 'United Kingdom' &&
    !/^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/.test(trimmed)
  ) {
    return 'Enter a valid UK postcode (e.g. W8 4SG).';
  }
  if (countryName === 'Canada' && !/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(trimmed)) {
    return 'Enter a valid Canadian postal code (e.g. M5H 2N2).';
  }
  if (trimmed.length < 3) {
    return 'Postal code must be at least 3 characters.';
  }
  return null;
}

function validatePhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!phone.trim()) return 'Phone number is required for delivery updates.';
  if (digits.length < 8 || digits.length > 15) {
    return 'Enter a valid phone number (8 to 15 digits).';
  }
  return null;
}

function validateExpiry(exp: string): string | null {
  const match = exp.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return 'Enter expiry as MM/YY.';
  const month = parseInt(match[1], 10);
  const year = 2000 + parseInt(match[2], 10);
  if (month < 1 || month > 12) return 'Enter a valid month (01–12).';
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return 'This card is expired.';
  }
  return null;
}

interface DraftState {
  step: CheckoutStep;
  email: string;
  phone: string;
  newsletterOptIn: boolean;
  fullName: string;
  country: string;
  fullAddress: string;
  city: string;
  state: string;
  postalCode: string;
  billingSameAsShipping: boolean;
  billingName: string;
  billingCountry: string;
  billingAddress: string;
  billingCity: string;
  billingState: string;
  billingPostalCode: string;
  deliveryMethod: DeliveryMethod;
  pickupLocation: string;
  paymentMethod: Exclude<PaymentMethod, 'gift-card'>;
  cardHolderName: string;
  giftCardCode: string;
}

function loadDraft(): Partial<DraftState> {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function CheckoutPage() {
  const {
    items,
    subtotal,
    discount,
    shippingFee,
    giftWrap,
    giftWrapFee,
    orderNote,
    couponCode,
    updateQuantity,
    removeItem,
    toggleGiftWrap,
    applyCoupon,
    removeCoupon,
    clearCart,
  } = useCart();
  const { formatMoney } = useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();

  const initialDraft = useMemo(() => loadDraft(), []);
  useStoreSync(['settings', 'products', 'coupons']);
  const fullCfg = getLiveFullSettings();
  const shipCfg = getLiveShippingSettings();

  const freeThreshold =
    shipCfg.freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const expressFee =
    shipCfg.expressShippingFee ?? STORE_CONFIG.expressShippingFee;
  const taxRatePct = fullCfg.taxRatePercent ?? 8;
  const enableCod = fullCfg.enableCod !== false;
  const enableGiftWrap = fullCfg.enableGiftWrap !== false;
  const giftWrapRate = fullCfg.giftWrapFee ?? GIFT_WRAP_FEE;
  const guestAllowed = fullCfg.guestCheckoutEnabled !== false;
  const reqPhone = fullCfg.requiredCheckoutFields?.phone !== false;
  const reqCompany = Boolean(fullCfg.requiredCheckoutFields?.company);
  const pickupList =
    shipCfg.pickupLocations && shipCfg.pickupLocations.some((p) => p.enabled)
      ? shipCfg.pickupLocations
          .filter((p) => p.enabled)
          .map((p) => `${p.name} — ${p.address}`)
      : STUDIO_PICKUP_LOCATIONS;

  const [step, setStep] = useState<CheckoutStep>(initialDraft.step || 1);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // Step 1: Contact
  const [email, setEmail] = useState(initialDraft.email || user?.email || '');
  const [phone, setPhone] = useState(initialDraft.phone || user?.phone || '');
  const [company, setCompany] = useState('');
  const [newsletterOptIn, setNewsletterOptIn] = useState<boolean>(
    Boolean(initialDraft.newsletterOptIn) // default false
  );

  // Step 2: Shipping & Billing
  const [savedAddresses, setSavedAddresses] = useState<ShippingAddress[]>([]);
  const [fullName, setFullName] = useState(initialDraft.fullName || user?.name || '');
  const [country, setCountry] = useState(initialDraft.country || 'United States');
  const [fullAddress, setFullAddress] = useState(initialDraft.fullAddress || '');
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [city, setCity] = useState(initialDraft.city || '');
  const [state, setState] = useState(initialDraft.state || '');
  const [postalCode, setPostalCode] = useState(initialDraft.postalCode || '');

  const [billingSameAsShipping, setBillingSameAsShipping] = useState<boolean>(
    initialDraft.billingSameAsShipping !== false
  );
  const [billingName, setBillingName] = useState(initialDraft.billingName || '');
  const [billingCountry, setBillingCountry] = useState(
    initialDraft.billingCountry || 'United States'
  );
  const [billingAddress, setBillingAddress] = useState(initialDraft.billingAddress || '');
  const [billingCity, setBillingCity] = useState(initialDraft.billingCity || '');
  const [billingState, setBillingState] = useState(initialDraft.billingState || '');
  const [billingPostalCode, setBillingPostalCode] = useState(initialDraft.billingPostalCode || '');

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    initialDraft.deliveryMethod || 'standard'
  );
  const [pickupLocation, setPickupLocation] = useState(
    initialDraft.pickupLocation || pickupList[0]
  );

  // Step 3: Payment
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, 'gift-card'>>(
    !enableCod && initialDraft.paymentMethod === 'cod'
      ? 'card'
      : initialDraft.paymentMethod || 'card'
  );
  const [cardHolderName, setCardHolderName] = useState(
    initialDraft.cardHolderName || initialDraft.fullName || user?.name || ''
  );
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const [giftCardInput, setGiftCardInput] = useState('');
  const [giftCardCode, setGiftCardCode] = useState(initialDraft.giftCardCode || '');
  const [giftCardError, setGiftCardError] = useState<string | null>(null);

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  // Validation & Submission State
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submittedErrors, setSubmittedErrors] = useState<{ field: string; label: string; message: string }[]>([]);
  const [orderFailure, setOrderFailure] = useState<{
    code: 'payment_declined' | 'out_of_stock' | 'network_error';
    message: string;
    outOfStockItemId?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  // Load saved addresses if signed in
  useEffect(() => {
    getSavedAddresses().then((list) => {
      setSavedAddresses(list);
      if (!initialDraft.fullAddress) {
        const def = list.find((a) => a.isDefault) || list[0];
        if (def && user) {
          setFullName((prev) => prev || def.fullName);
          setPhone((prev) => prev || def.phone);
          setCountry(def.country);
          setState((prev) => prev || def.state);
          setCity((prev) => prev || def.city);
          setPostalCode((prev) => prev || def.postalCode);
          setFullAddress((prev) => prev || def.fullAddress);
        }
      }
    });
  }, [user, initialDraft.fullAddress]);

  // Save draft to localStorage continuously (except raw card number/CVC for security)
  useEffect(() => {
    try {
      const draft: DraftState = {
        step,
        email,
        phone,
        newsletterOptIn,
        fullName,
        country,
        fullAddress,
        city,
        state,
        postalCode,
        billingSameAsShipping,
        billingName,
        billingCountry,
        billingAddress,
        billingCity,
        billingState,
        billingPostalCode,
        deliveryMethod,
        pickupLocation,
        paymentMethod,
        cardHolderName,
        giftCardCode,
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [
    step,
    email,
    phone,
    newsletterOptIn,
    fullName,
    country,
    fullAddress,
    city,
    state,
    postalCode,
    billingSameAsShipping,
    billingName,
    billingCountry,
    billingAddress,
    billingCity,
    billingState,
    billingPostalCode,
    deliveryMethod,
    pickupLocation,
    paymentMethod,
    cardHolderName,
    giftCardCode,
  ]);

  const cardDigits = cardNumber.replace(/\D/g, '');
  const cardBrand = detectCardBrand(cardDigits);

  const effectiveShippingFee = useMemo(() => {
    if (deliveryMethod === 'pickup') return 0;
    if (deliveryMethod === 'express') return expressFee;
    return shippingFee;
  }, [deliveryMethod, shippingFee, expressFee]);

  const effectiveGiftWrapFee = enableGiftWrap ? giftWrapFee : 0;

  const estimatedTax = useMemo(() => {
    const taxable = Math.max(0, subtotal - discount + effectiveGiftWrapFee);
    return Number((taxable * (taxRatePct / 100)).toFixed(2));
  }, [subtotal, discount, effectiveGiftWrapFee, taxRatePct]);

  const giftCardApplied = giftCardCode ? GIFT_CARDS[giftCardCode] || 0 : 0;
  const totalBeforeGiftCard = Number(
    (Math.max(0, subtotal - discount) + effectiveGiftWrapFee + effectiveShippingFee + estimatedTax).toFixed(2)
  );
  const actualGiftCardDeduction = Math.min(totalBeforeGiftCard, giftCardApplied);
  const finalTotal = Math.max(
    0,
    Number((totalBeforeGiftCard - actualGiftCardDeduction).toFixed(2))
  );

  const filteredSuggestions = useMemo(() => {
    const q = fullAddress.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return ADDRESS_SUGGESTIONS.filter(
      (a) =>
        a.street.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.postalCode.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [fullAddress]);

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string> = {};

    // Step 1: Contact
    if (!email.trim()) errors.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address (e.g. name@domain.com).';
    }
    if (reqPhone || phone.trim()) {
      const phoneErr = validatePhone(phone);
      if (phoneErr) errors.phone = phoneErr;
    }
    if (reqCompany && !company.trim()) {
      errors.company = 'Company name is required for business billing.';
    }

    // Step 2: Shipping & Billing
    if (deliveryMethod !== 'pickup') {
      if (!fullName.trim()) errors.fullName = 'Recipient full name is required.';
      if (!fullAddress.trim()) errors.fullAddress = 'Street address is required.';
      if (!city.trim()) errors.city = 'City is required.';
      const postalErr = validatePostalForCountry(postalCode, country);
      if (postalErr) errors.postalCode = postalErr;
    } else if (!fullName.trim()) {
      errors.fullName = 'Pickup contact full name is required.';
    }

    if (!billingSameAsShipping) {
      if (!billingName.trim()) errors.billingName = 'Billing name is required.';
      if (!billingAddress.trim()) errors.billingAddress = 'Billing street address is required.';
      if (!billingCity.trim()) errors.billingCity = 'Billing city is required.';
      const bPostalErr = validatePostalForCountry(billingPostalCode, billingCountry);
      if (bPostalErr) errors.billingPostalCode = bPostalErr;
    }

    // Step 3: Payment
    if (paymentMethod === 'card' && finalTotal > 0) {
      if (!cardHolderName.trim()) errors.cardHolderName = 'Name on card is required.';
      if (!cardDigits) errors.cardNumber = 'Card number is required.';
      else if (!isValidLuhn(cardDigits)) {
        errors.cardNumber = 'Card number appears invalid — check the digits and try again.';
      }
      const expErr = validateExpiry(cardExpiry);
      if (expErr) errors.cardExpiry = expErr;
      const expectedCvcLen = cardBrand === 'Amex' ? 4 : 3;
      if (cardCvc.replace(/\D/g, '').length !== expectedCvcLen) {
        errors.cardCvc = `Enter ${expectedCvcLen} digits for security code.`;
      }
    }

    return errors;
  }, [
    email,
    phone,
    deliveryMethod,
    fullName,
    fullAddress,
    city,
    postalCode,
    country,
    billingSameAsShipping,
    billingName,
    billingAddress,
    billingCity,
    billingPostalCode,
    billingCountry,
    paymentMethod,
    finalTotal,
    cardHolderName,
    cardDigits,
    cardExpiry,
    cardCvc,
    cardBrand,
  ]);

  const markTouched = (field: string) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const showErrorFor = (field: string) =>
    (touched[field] || submittedErrors.some((e) => e.field === field)) ? fieldErrors[field] : undefined;

  const focusField = (fieldId: string) => {
    const el = document.getElementById(`checkout-${fieldId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  const collectErrorsForFields = (
    keys: { field: string; label: string }[]
  ): { field: string; label: string; message: string }[] => {
    const list: { field: string; label: string; message: string }[] = [];
    for (const k of keys) {
      if (fieldErrors[k.field]) {
        list.push({ field: k.field, label: k.label, message: fieldErrors[k.field] });
      }
    }
    return list;
  };

  const handleStep1Next = () => {
    if (!guestAllowed && !user) {
      toast.error('Please sign in to your account before continuing checkout.');
      navigate('/auth?redirect=/checkout');
      return;
    }
    const stepFields = [
      { field: 'email', label: 'Email address' },
      ...(reqPhone ? [{ field: 'phone', label: 'Phone number' }] : []),
      ...(reqCompany ? [{ field: 'company', label: 'Company name' }] : []),
    ];
    const errs = collectErrorsForFields(stepFields);
    if (errs.length > 0) {
      const nextTouched: Record<string, boolean> = {};
      stepFields.forEach((f) => {
        nextTouched[f.field] = true;
      });
      setTouched((prev) => ({ ...prev, ...nextTouched }));
      setSubmittedErrors(errs);
      setTimeout(() => focusField(errs[0].field), 40);
      return;
    }
    setSubmittedErrors([]);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStep2Next = () => {
    const stepFields: { field: string; label: string }[] =
      deliveryMethod === 'pickup'
        ? [{ field: 'fullName', label: 'Full name' }]
        : [
            { field: 'fullName', label: 'Full name' },
            { field: 'fullAddress', label: 'Street address' },
            { field: 'city', label: 'City' },
            { field: 'postalCode', label: 'Postal / ZIP code' },
          ];

    if (!billingSameAsShipping) {
      stepFields.push(
        { field: 'billingName', label: 'Billing name' },
        { field: 'billingAddress', label: 'Billing street address' },
        { field: 'billingCity', label: 'Billing city' },
        { field: 'billingPostalCode', label: 'Billing postal / ZIP code' }
      );
    }

    const errs = collectErrorsForFields(stepFields);
    if (errs.length > 0) {
      const nextTouched: Record<string, boolean> = {};
      stepFields.forEach((f) => {
        nextTouched[f.field] = true;
      });
      setTouched((prev) => ({ ...prev, ...nextTouched }));
      setSubmittedErrors(errs);
      setTimeout(() => focusField(errs[0].field), 40);
      return;
    }
    setSubmittedErrors([]);
    if (!cardHolderName.trim() && fullName.trim()) {
      setCardHolderName(fullName.trim());
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) {
      setPromoError('Enter a promo code first.');
      return;
    }
    const res = applyCoupon(promoInput);
    if (res.ok) {
      setPromoError(null);
      toast.success(res.message);
      setPromoInput('');
    } else {
      setPromoError(res.message);
    }
  };

  const handleApplyGiftCard = (e: React.FormEvent) => {
    e.preventDefault();
    const code = giftCardInput.trim().toUpperCase();
    if (!code) {
      setGiftCardError('Enter a gift card code.');
      return;
    }
    if (!GIFT_CARDS[code]) {
      setGiftCardError('Gift card code not recognized. Try LUMORA-GIFT-25 or LUMORA-CREDIT-50.');
      return;
    }
    setGiftCardError(null);
    setGiftCardCode(code);
    setGiftCardInput('');
    toast.success(`Gift card ${code} applied (${formatMoney(GIFT_CARDS[code])} credit).`);
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0 || submitLockRef.current) return;

    const allStepFields: { field: string; label: string }[] = [
      { field: 'email', label: 'Email address' },
      ...(reqPhone ? [{ field: 'phone', label: 'Phone number' }] : []),
      ...(reqCompany ? [{ field: 'company', label: 'Company name' }] : []),
      { field: 'fullName', label: 'Full name' },
      ...(deliveryMethod === 'pickup'
        ? []
        : [
            { field: 'fullAddress', label: 'Street address' },
            { field: 'city', label: 'City' },
            { field: 'postalCode', label: 'Postal / ZIP code' },
          ]),
      ...(billingSameAsShipping
        ? []
        : [
            { field: 'billingName', label: 'Billing name' },
            { field: 'billingAddress', label: 'Billing street address' },
            { field: 'billingCity', label: 'Billing city' },
            { field: 'billingPostalCode', label: 'Billing postal / ZIP code' },
          ]),
      ...(paymentMethod === 'card' && finalTotal > 0
        ? [
            { field: 'cardHolderName', label: 'Cardholder name' },
            { field: 'cardNumber', label: 'Card number' },
            { field: 'cardExpiry', label: 'Card expiry' },
            { field: 'cardCvc', label: 'Security code' },
          ]
        : []),
    ];

    const errs = collectErrorsForFields(allStepFields);
    if (errs.length > 0) {
      const nextTouched: Record<string, boolean> = {};
      allStepFields.forEach((f) => {
        nextTouched[f.field] = true;
      });
      setTouched((prev) => ({ ...prev, ...nextTouched }));
      setSubmittedErrors(errs);
      setTimeout(() => focusField(errs[0].field), 40);
      return;
    }

    setSubmittedErrors([]);
    setOrderFailure(null);
    submitLockRef.current = true;
    setSubmitting(true);

    // Card ending in 0002 simulates a bank decline cleanly
    const simulateFailure =
      paymentMethod === 'card' && cardDigits.endsWith('0002') ? 'payment_declined' : undefined;

    const shippingPayload: ShippingAddress =
      deliveryMethod === 'pickup'
        ? {
            fullName: fullName.trim(),
            phone: phone.trim(),
            country: pickupLocation.includes('London') ? 'United Kingdom' : 'United States',
            state: pickupLocation.includes('London') ? 'Greater London' : 'NY',
            city: pickupLocation.includes('London') ? 'London' : 'New York',
            postalCode: pickupLocation.includes('London') ? 'E2 7DP' : '10012',
            fullAddress: pickupLocation,
          }
        : {
            fullName: fullName.trim(),
            phone: phone.trim(),
            country,
            state: state.trim(),
            city: city.trim(),
            postalCode: postalCode.trim(),
            fullAddress: fullAddress.trim(),
          };

    const billingPayload: ShippingAddress | undefined = billingSameAsShipping
      ? undefined
      : {
          fullName: billingName.trim(),
          phone: phone.trim(),
          country: billingCountry,
          state: billingState.trim(),
          city: billingCity.trim(),
          postalCode: billingPostalCode.trim(),
          fullAddress: billingAddress.trim(),
        };

    const deliveryDateLabel =
      deliveryMethod === 'pickup'
        ? 'Ready for pickup within 24 hours'
        : deliveryMethod === 'express'
          ? `Estimated ${addBusinessDaysLabel(1, 2)}`
          : `Estimated ${addBusinessDaysLabel(3, 5)}`;

    const courierLabel =
      deliveryMethod === 'pickup'
        ? 'Studio Pickup'
        : deliveryMethod === 'express'
          ? 'DHL Express Priority'
          : 'DHL Tracked Standard';

    try {
      const order = await createOrder({
        items,
        subtotal,
        discount,
        tax: estimatedTax,
        shippingFee: effectiveShippingFee,
        giftWrap: enableGiftWrap && giftWrap,
        giftWrapFee: effectiveGiftWrapFee,
        giftCardApplied: actualGiftCardDeduction || undefined,
        orderNote: orderNote || undefined,
        total: finalTotal,
        couponCode: couponCode || undefined,
        paymentMethod: finalTotal === 0 && actualGiftCardDeduction > 0 ? 'gift-card' : paymentMethod,
        shippingAddress: shippingPayload,
        billingSameAsShipping,
        billingAddress: billingPayload,
        deliveryMethod,
        email: email.trim(),
        courier: courierLabel,
        estimatedDelivery: deliveryDateLabel,
        simulateFailure,
      });

      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      clearCart();
      navigate(`/order-success/${order.id}`, { state: { order } });
    } catch (err) {
      if (err instanceof CheckoutOrderError) {
        setOrderFailure({
          code: err.code,
          message: err.message,
          outOfStockItemId: err.outOfStockItemId,
        });
      } else {
        setOrderFailure({
          code: 'network_error',
          message:
            'We lost connection before your order was confirmed. You have not been charged.',
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <SeoHead title="Checkout" canonicalPath="/checkout" noindex />
        <Breadcrumbs items={[{ label: 'Shopping Bag', to: '/cart' }, { label: 'Checkout' }]} />
        <h1 className="type-h2 text-ink">No items in checkout</h1>
        <p className="type-small text-muted-text">Your bag is empty—add a piece to begin checkout.</p>
        <Button asChild>
          <Link to="/shop">Browse catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container-lumora py-6 sm:py-10 space-y-6">
      <SeoHead title="Checkout" canonicalPath="/checkout" noindex />
      <Breadcrumbs items={[{ label: 'Shopping Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="type-h1 text-ink">Checkout</h1>
          <p className="type-small text-muted-text mt-1">
            Encrypted payment · Free standard shipping over {formatMoney(freeThreshold)}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-medium text-forest bg-surface border border-line px-3.5 py-2 rounded-full">
          <Lock className="h-3.5 w-3.5" />
          <span>256-bit TLS Encrypted</span>
        </div>
      </div>

      {/* Collapsible Order Summary on Mobile */}
      <div className="lg:hidden rounded-[24px] border border-line bg-surface overflow-hidden shadow-card">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((o) => !o)}
          className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between gap-2 text-sm font-semibold text-ink cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-forest min-w-0">
            <span className="truncate">{mobileSummaryOpen ? 'Hide' : 'Show'} order summary</span>
            <span className="text-xs font-normal text-muted-text shrink-0">
              ({items.reduce((s, i) => s + i.quantity, 0)})
            </span>
            {mobileSummaryOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </span>
          <span className="font-bold text-forest tabular-nums shrink-0">{formatMoney(finalTotal)}</span>
        </button>
        {mobileSummaryOpen && (
          <div className="p-4 pt-2 border-t border-line space-y-4">
            <div className="divide-y divide-line">
              {items.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center gap-3">
                  <div className="w-12 h-14 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                    <FashionImage
                      src={item.product.images[0]?.url}
                      alt={item.product.title}
                      width={96}
                      height={112}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink truncate">
                      {item.product.title}
                    </p>
                    <p className="text-[11px] text-muted-text">
                      {item.size}{item.color ? ` · ${item.color.name}` : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="inline-flex items-center rounded-full border border-line bg-cream">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="w-11 h-11 lg:w-7 lg:h-7 rounded-s-full flex items-center justify-center hover:bg-surface cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="w-11 h-11 lg:w-7 lg:h-7 rounded-e-full flex items-center justify-center hover:bg-surface cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-ink">
                    {formatMoney(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 text-xs tabular-nums border-t border-line pt-3">
              <div className="flex justify-between text-muted-text">
                <span>Subtotal</span>
                <span>{formatMoney(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-forest">
                  <span>Discount</span>
                  <span>-{formatMoney(discount)}</span>
                </div>
              )}
              {giftWrapFee > 0 && (
                <div className="flex justify-between text-muted-text">
                  <span>Gift wrap</span>
                  <span>{formatMoney(giftWrapFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-text">
                <span>Delivery</span>
                <span>{effectiveShippingFee === 0 ? 'Free' : formatMoney(effectiveShippingFee)}</span>
              </div>
              <div className="flex justify-between text-muted-text">
                <span>Tax (8%)</span>
                <span>{formatMoney(estimatedTax)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3-Step Progress Bar */}
      <div className="rounded-[24px] border border-line bg-surface p-4 shadow-card">
        <div className="grid grid-cols-3 gap-2">
          {STEPS.map((s) => {
            const done = step > s.id;
            const current = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) {
                    setSubmittedErrors([]);
                    setStep(s.id);
                  }
                }}
                disabled={s.id > step}
                className="flex items-center justify-center sm:justify-start gap-2 text-start cursor-pointer disabled:cursor-default min-h-[44px]"
              >
                <span
                  className={cn(
                    'w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums',
                    done || current
                      ? 'bg-forest text-white'
                      : 'bg-cream text-muted-text border border-line'
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : s.id}
                </span>
                <span
                  className={cn(
                    'text-xs font-semibold',
                    current ? 'text-forest' : done ? 'text-ink' : 'text-muted-text'
                  )}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Order Failure Recovery Banner */}
      {orderFailure && (
        <div
          role="alert"
          className="rounded-[24px] border border-error-border bg-error-soft p-4 sm:p-5 space-y-3 text-sm text-error"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-error shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {orderFailure.code === 'payment_declined'
                  ? 'Payment could not be authorized'
                  : orderFailure.code === 'out_of_stock'
                    ? 'An item in your bag just sold out'
                    : 'Connection interrupted'}
              </p>
              <p className="text-xs leading-relaxed text-ink">{orderFailure.message}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 ps-7">
            {orderFailure.code === 'payment_declined' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOrderFailure(null);
                    setPaymentMethod('card');
                    focusField('cardNumber');
                  }}
                  className="border-error text-error"
                >
                  Update card details
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOrderFailure(null);
                    setPaymentMethod('paypal');
                  }}
                >
                  Switch to PayPal
                </Button>
              </>
            )}
            {orderFailure.code === 'out_of_stock' && orderFailure.outOfStockItemId && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => {
                  removeItem(orderFailure.outOfStockItemId!);
                  setOrderFailure(null);
                }}
              >
                Remove unavailable item from bag
              </Button>
            )}
            {orderFailure.code === 'network_error' && (
              <Button type="button" size="sm" onClick={handlePlaceOrder}>
                Retry order
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Validation Error Summary */}
      {submittedErrors.length > 0 && (
        <div
          ref={errorSummaryRef}
          role="alert"
          className="rounded-[24px] border border-error-border bg-error-soft p-4 space-y-2 text-xs text-error"
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertCircle className="h-4 w-4 text-error" />
            <span>Please review {submittedErrors.length} highlighted detail(s):</span>
          </div>
          <ul className="list-disc ps-6 space-y-1">
            {submittedErrors.map((err) => (
              <li key={err.field}>
                <button
                  type="button"
                  onClick={() => focusField(err.field)}
                  className="underline font-medium hover:opacity-80 cursor-pointer text-start"
                >
                  {err.label}: {err.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* STEP 1: CONTACT */}
          {step === 1 && (
            <section className="rounded-[24px] border border-line bg-surface p-5 sm:p-7 space-y-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="type-h3 text-ink">1. Contact Information</h2>
                {user ? (
                  <span className="text-xs text-forest font-medium">
                    Signed in as {user.name}
                  </span>
                ) : (
                  <Link
                    to="/auth?redirect=/checkout"
                    className="inline-flex items-center min-h-[44px] lg:min-h-0 text-xs font-semibold text-forest underline hover:no-underline"
                  >
                    Already have an account? Log in
                  </Link>
                )}
              </div>

              {!guestAllowed && !user && (
                <div className="rounded-[14px] border border-forest/30 bg-cream p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-ink font-medium">
                    Account sign-in is required before placing an order.
                  </span>
                  <Button asChild size="sm">
                    <Link to="/auth?redirect=/checkout">Sign in or Create Account</Link>
                  </Button>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  id="checkout-email"
                  label="Email Address"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => markTouched('email')}
                  error={showErrorFor('email')}
                  placeholder="you@example.com"
                />

                <Input
                  id="checkout-phone"
                  label={reqPhone ? 'Phone Number' : 'Phone Number (optional)'}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required={reqPhone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => markTouched('phone')}
                  error={showErrorFor('phone')}
                  placeholder="+1 (415) 555-0194"
                />
              </div>

              {reqCompany && (
                <Input
                  id="checkout-company"
                  label="Company Name"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  onBlur={() => markTouched('company')}
                  error={showErrorFor('company')}
                  placeholder="Atelier or Studio LLC"
                />
              )}

              <label className="flex items-start gap-2.5 min-h-[44px] text-xs text-muted-text cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newsletterOptIn}
                  onChange={(e) => setNewsletterOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--token-forest)] cursor-pointer shrink-0"
                />
                <span>
                  Email me seasonal lookbooks and early access to studio drops (optional, you can unsubscribe anytime).
                </span>
              </label>

              <div className="pt-2 flex justify-end">
                <Button type="button" size="lg" onClick={handleStep1Next} className="w-full sm:w-auto">
                  <span>Continue to Shipping</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </section>
          )}

          {/* STEP 2: SHIPPING & DELIVERY */}
          {step === 2 && (
            <section className="rounded-[24px] border border-line bg-surface p-5 sm:p-7 space-y-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="type-h3 text-ink">2. Shipping &amp; Delivery</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[44px] lg:min-h-0 px-1 text-xs text-forest underline cursor-pointer break-all text-start"
                >
                  Edit contact ({email})
                </button>
              </div>

              {/* Delivery Method Picker */}
              <div className="space-y-3">
                <p className="eyebrow">Delivery Method</p>
                <div className="space-y-2.5">
                  {[
                    {
                      id: 'standard' as DeliveryMethod,
                      title: 'Standard Tracked Courier',
                      eta: `Estimated ${addBusinessDaysLabel(3, 5)} · Carbon neutral`,
                      cost: shippingFee === 0 ? 'Free' : formatMoney(shippingFee),
                      icon: Truck,
                    },
                    {
                      id: 'express' as DeliveryMethod,
                      title: 'DHL Express Priority Air',
                      eta: `Estimated ${addBusinessDaysLabel(1, 2)} · Insured doorstep delivery`,
                      cost: formatMoney(expressFee),
                      icon: Truck,
                    },
                    {
                      id: 'pickup' as DeliveryMethod,
                      title: 'Studio Pickup (SoHo NY / Shoreditch London)',
                      eta: 'Ready within 24 hours · Bring photo ID',
                      cost: 'Free',
                      icon: Store,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = deliveryMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeliveryMethod(opt.id)}
                        className={cn(
                          'w-full flex items-center justify-between gap-4 p-4 rounded-[14px] border text-start cursor-pointer transition-all',
                          active
                            ? 'border-forest bg-cream ring-1 ring-forest'
                            : 'border-line bg-surface hover:border-forest'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="h-5 w-5 text-forest shrink-0" />
                          <div>
                            <p className="text-sm font-semibold text-ink">{opt.title}</p>
                            <p className="text-xs text-muted-text mt-0.5">{opt.eta}</p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-forest tabular-nums shrink-0">
                          {opt.cost}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {deliveryMethod === 'pickup' ? (
                <div className="space-y-3 rounded-[14px] bg-cream border border-line p-4">
                  <Input
                    id="checkout-fullName"
                    label="Pickup Contact Full Name"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    onBlur={() => markTouched('fullName')}
                    error={showErrorFor('fullName')}
                    placeholder="Claire Bennett"
                  />
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-ink">
                      Select Studio Location
                    </label>
                    <div className="space-y-2">
                      {pickupList.map((loc) => (
                        <label
                          key={loc}
                          className="flex items-center gap-2.5 p-3 min-h-[44px] rounded-[14px] bg-surface border border-line text-xs cursor-pointer"
                        >
                          <input
                            type="radio"
                            name="pickupLocation"
                            checked={pickupLocation === loc}
                            onChange={() => setPickupLocation(loc)}
                            className="accent-[var(--token-forest)]"
                          />
                          <MapPin className="h-4 w-4 text-forest shrink-0" />
                          <span className="text-ink font-medium">{loc}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Saved addresses quick selector */}
                  {user && savedAddresses.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-muted-text">
                        Saved Addresses
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id || addr.fullAddress}
                            type="button"
                            onClick={() => {
                              setFullName(addr.fullName);
                              setPhone(addr.phone);
                              setCountry(addr.country);
                              setFullAddress(addr.fullAddress);
                              setCity(addr.city);
                              setState(addr.state);
                              setPostalCode(addr.postalCode);
                            }}
                            className="px-3.5 py-2 min-h-[44px] lg:min-h-0 rounded-full border border-line bg-cream hover:border-forest text-xs font-medium text-ink text-start cursor-pointer"
                          >
                            {addr.label || addr.city}: {addr.fullAddress}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    <Input
                      id="checkout-fullName"
                      label="Full Name"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => markTouched('fullName')}
                      error={showErrorFor('fullName')}
                      placeholder="Claire Bennett"
                    />

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-ink">
                        Country / Region *
                      </label>
                      <Select value={country} onValueChange={setCountry}>
                        <SelectTrigger aria-label="Country or Region" className="h-13">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {GLOBAL_COUNTRIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Street Address with Mock Autocomplete */}
                  <div className="relative">
                    <Input
                      id="checkout-fullAddress"
                      label="Street Address & Apartment"
                      autoComplete="street-address"
                      required
                      value={fullAddress}
                      onFocus={() => setShowAddressDropdown(true)}
                      onBlur={() => {
                        markTouched('fullAddress');
                        setTimeout(() => setShowAddressDropdown(false), 180);
                      }}
                      onChange={(e) => {
                        setFullAddress(e.target.value);
                        setShowAddressDropdown(true);
                      }}
                      error={showErrorFor('fullAddress')}
                      placeholder="Start typing address (e.g. 480 Rhode Island or 210 Mercer)"
                    />
                    {showAddressDropdown && filteredSuggestions.length > 0 && (
                      <div className="absolute z-20 left-0 right-0 top-full mt-1 rounded-[24px] border border-line bg-surface shadow-floating overflow-hidden">
                        {filteredSuggestions.map((s) => (
                          <button
                            key={s.street}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setFullAddress(s.street);
                              setCity(s.city);
                              setState(s.state);
                              setPostalCode(s.postalCode);
                              setCountry(s.country);
                              setShowAddressDropdown(false);
                            }}
                            className="w-full px-4 py-2.5 text-start text-xs hover:bg-cream flex items-center gap-2 cursor-pointer"
                          >
                            <MapPin className="h-3.5 w-3.5 text-forest shrink-0" />
                            <span>
                              <strong>{s.street}</strong> — {s.city}, {s.state} {s.postalCode} ({s.country})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <Input
                      id="checkout-city"
                      label="City"
                      autoComplete="address-level2"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      onBlur={() => markTouched('city')}
                      error={showErrorFor('city')}
                      placeholder="San Francisco"
                    />

                    <Input
                      id="checkout-state"
                      label="State / Region"
                      autoComplete="address-level1"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="CA"
                    />

                    <Input
                      id="checkout-postalCode"
                      label="Postal / ZIP Code"
                      autoComplete="postal-code"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      onBlur={() => markTouched('postalCode')}
                      error={showErrorFor('postalCode')}
                      placeholder="94107"
                    />
                  </div>
                </div>
              )}

              {/* Billing Address Toggle */}
              <div className="pt-2 border-t border-line space-y-4">
                <label className="flex items-center gap-2.5 min-h-[44px] text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={billingSameAsShipping}
                    onChange={(e) => setBillingSameAsShipping(e.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--token-forest)] cursor-pointer shrink-0"
                  />
                  <span>Billing address is the same as shipping address</span>
                </label>

                {!billingSameAsShipping && (
                  <div className="rounded-[24px] bg-cream/70 border border-line p-4 space-y-4">
                    <p className="eyebrow">Billing Address</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        id="checkout-billingName"
                        label="Billing Full Name"
                        required
                        value={billingName}
                        onChange={(e) => setBillingName(e.target.value)}
                        onBlur={() => markTouched('billingName')}
                        error={showErrorFor('billingName')}
                      />
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-ink">
                          Billing Country *
                        </label>
                        <Select value={billingCountry} onValueChange={setBillingCountry}>
                          <SelectTrigger className="h-13">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {GLOBAL_COUNTRIES.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <Input
                      id="checkout-billingAddress"
                      label="Billing Street Address"
                      required
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      onBlur={() => markTouched('billingAddress')}
                      error={showErrorFor('billingAddress')}
                    />

                    <div className="grid sm:grid-cols-3 gap-3">
                      <Input
                        id="checkout-billingCity"
                        label="City"
                        required
                        value={billingCity}
                        onChange={(e) => setBillingCity(e.target.value)}
                        onBlur={() => markTouched('billingCity')}
                        error={showErrorFor('billingCity')}
                      />
                      <Input
                        label="State / Region"
                        value={billingState}
                        onChange={(e) => setBillingState(e.target.value)}
                      />
                      <Input
                        id="checkout-billingPostalCode"
                        label="Postal Code"
                        required
                        value={billingPostalCode}
                        onChange={(e) => setBillingPostalCode(e.target.value)}
                        onBlur={() => markTouched('billingPostalCode')}
                        error={showErrorFor('billingPostalCode')}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setStep(1)} className="w-full sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </Button>
                <Button type="button" size="lg" onClick={handleStep2Next} className="w-full sm:w-auto">
                  <span>Continue to Payment</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </section>
          )}

          {/* STEP 3: PAYMENT & PLACE ORDER */}
          {step === 3 && (
            <section className="rounded-[24px] border border-line bg-surface p-5 sm:p-7 space-y-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="type-h3 text-ink">3. Payment &amp; Review</h2>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[44px] lg:min-h-0 px-1 text-xs text-forest underline cursor-pointer"
                >
                  Edit delivery
                </button>
              </div>

              {/* Compact Summary of Contact + Shipping */}
              <div className="rounded-[14px] bg-cream/80 border border-line p-4 grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="eyebrow">Contact</p>
                  <p className="font-medium text-ink mt-0.5">{email}</p>
                  <p className="text-muted-text">{phone}</p>
                </div>
                <div>
                  <p className="eyebrow">
                    {deliveryMethod === 'pickup' ? 'Pickup Location' : 'Ship To'}
                  </p>
                  <p className="font-medium text-ink mt-0.5">{fullName}</p>
                  <p className="text-muted-text">
                    {deliveryMethod === 'pickup'
                      ? pickupLocation
                      : `${fullAddress}, ${city}, ${state} ${postalCode}`}
                  </p>
                </div>
              </div>

              {/* Payment Options */}
              <div className="grid sm:grid-cols-2 gap-3">
                {PAYMENT_OPTIONS.filter((o) => enableCod || o.id !== 'cod').map((opt) => {
                  const Icon = opt.icon;
                  const selected = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={cn(
                        'flex items-start gap-3 p-4 rounded-[14px] border text-start transition-all cursor-pointer',
                        selected
                          ? 'border-forest bg-cream ring-1 ring-forest'
                          : 'border-line bg-surface hover:border-forest'
                      )}
                    >
                      <div
                        className={cn(
                          'w-9 h-9 rounded-full flex items-center justify-center shrink-0',
                          selected ? 'bg-forest text-white' : 'bg-surface-subtle text-ink'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{opt.title}</p>
                        <p className="text-xs text-muted-text mt-0.5 leading-snug">{opt.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'card' && finalTotal > 0 && (
                <div className="rounded-[24px] bg-cream border border-line p-4 sm:p-5 space-y-4">
                  <Input
                    id="checkout-cardHolderName"
                    label="Cardholder Name"
                    autoComplete="cc-name"
                    required
                    value={cardHolderName}
                    onChange={(e) => setCardHolderName(e.target.value)}
                    onBlur={() => markTouched('cardHolderName')}
                    error={showErrorFor('cardHolderName')}
                    placeholder="Claire Bennett"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3">
                    <div className="col-span-2 sm:col-span-6 relative">
                      <Input
                        id="checkout-cardNumber"
                        label="Card Number"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        required
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        onBlur={() => markTouched('cardNumber')}
                        error={showErrorFor('cardNumber')}
                        placeholder="4242 4242 4242 4242"
                        className="tabular-nums pe-20"
                      />
                      {cardDigits.length > 0 && (
                        <span className="absolute end-3 top-4 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface text-forest border border-line">
                          {cardBrand}
                        </span>
                      )}
                    </div>

                    <div className="col-span-1 sm:col-span-3">
                      <Input
                        id="checkout-cardExpiry"
                        label="Expiry"
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        required
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                        onBlur={() => markTouched('cardExpiry')}
                        error={showErrorFor('cardExpiry')}
                        placeholder="MM/YY"
                        className="tabular-nums"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-3">
                      <Input
                        id="checkout-cardCvc"
                        label="CVC"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        required
                        maxLength={cardBrand === 'Amex' ? 4 : 3}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                        onBlur={() => markTouched('cardCvc')}
                        error={showErrorFor('cardCvc')}
                        placeholder={cardBrand === 'Amex' ? '4 digits' : '842'}
                        className="tabular-nums"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-text">
                    Test card: <span className="font-medium">4242 4242 4242 4242</span> (approves) or{' '}
                    <span className="font-medium">4000 0000 0000 0002</span> (simulates decline).
                  </p>
                </div>
              )}

              {/* Gift Card / Store Credit */}
              <div className="rounded-[24px] border border-line p-4 space-y-2.5">
                <p className="text-xs font-semibold text-ink">
                  Gift Card or Store Credit
                </p>
                <form onSubmit={handleApplyGiftCard} className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      aria-label="Gift card code"
                      placeholder="Enter gift card (e.g. LUMORA-GIFT-25)"
                      value={giftCardInput}
                      onChange={(e) => {
                        setGiftCardInput(e.target.value);
                        if (giftCardError) setGiftCardError(null);
                      }}
                      error={giftCardError || undefined}
                    />
                  </div>
                  <Button type="submit" variant="secondary" className="shrink-0 h-11 lg:h-10">
                    Apply
                  </Button>
                </form>
                {giftCardCode && (
                  <div className="flex items-center justify-between text-xs text-forest bg-surface-subtle px-3 py-1 rounded-full">
                    <span>
                      Gift card <strong>{giftCardCode}</strong> (-{formatMoney(actualGiftCardDeduction)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setGiftCardCode('')}
                      className="min-h-[44px] lg:min-h-0 px-2 underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Security Notice */}
              <div className="flex items-center gap-2 text-xs text-muted-text">
                <Lock className="h-4 w-4 text-forest shrink-0" />
                <span>
                  Your payment details are encrypted in transit and never stored in plain text.
                </span>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={() => setStep(2)} className="w-full sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={handlePlaceOrder}
                  loading={submitting}
                  className="w-full sm:w-auto px-8"
                >
                  {submitting ? 'Placing order...' : `Place order · ${formatMoney(finalTotal)}`}
                </Button>
              </div>
            </section>
          )}
        </div>

        {/* Summary Sidebar (Desktop Always Visible, Mobile Hidden unless expanded above) */}
        <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
          <div className="rounded-[24px] border border-line bg-surface p-6 space-y-5 shadow-card">
            <h2 className="type-h3 text-ink">Order Summary</h2>

            <div className="divide-y divide-line max-h-72 overflow-y-auto pe-1">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex items-start gap-3">
                  <div className="w-14 h-16 rounded-[14px] overflow-hidden bg-surface-subtle shrink-0">
                    <FashionImage
                      src={item.product.images[0]?.url}
                      alt={item.product.title}
                      width={112}
                      height={128}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">
                      {item.product.title}
                    </p>
                    <p className="text-xs text-muted-text">
                      {item.size}{item.color ? ` · ${item.color.name}` : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="inline-flex items-center rounded-full border border-line bg-cream">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity for ${item.product.title}`}
                          className="w-8 h-8 flex items-center justify-center hover:bg-surface rounded-s-full cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={item.quantity >= (item.product.stock || 99)}
                          aria-label={`Increase quantity for ${item.product.title}`}
                          className="w-8 h-8 flex items-center justify-center hover:bg-surface rounded-e-full cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.product.title}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-text hover:text-error cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-ink shrink-0">
                    {formatMoney(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Gift wrap toggle inside checkout */}
            {enableGiftWrap && (
              <label className="flex items-center justify-between gap-3 p-3 rounded-[14px] border border-line bg-cream/60 cursor-pointer">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => toggleGiftWrap(e.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--token-forest)] cursor-pointer"
                  />
                  <Gift className="h-3.5 w-3.5 text-forest" />
                  <span>Linen gift wrap</span>
                </div>
                <span className="text-xs font-semibold text-forest tabular-nums">
                  +{formatMoney(giftWrapRate)}
                </span>
              </label>
            )}

            <form onSubmit={handleApplyPromo} className="space-y-2 pt-2 border-t border-line">
                <div className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      aria-label="Promo code"
                      placeholder="Promo code (e.g. WELCOME10)"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        if (promoError) setPromoError(null);
                      }}
                      error={promoError || undefined}
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="sm" className="h-11 px-4 shrink-0">
                    Apply
                  </Button>
                </div>
                {couponCode && (
                  <div className="flex items-center justify-between text-xs text-forest bg-surface-subtle px-3 py-1.5 rounded-full">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      Code <strong>{couponCode}</strong> applied
                    </span>
                    <button type="button" onClick={removeCoupon} className="min-h-[44px] lg:min-h-0 px-2 underline cursor-pointer">
                      Remove
                    </button>
                  </div>
                )}
            </form>

            <div className="space-y-2 pt-3 border-t border-line text-sm tabular-nums">
              <div className="flex justify-between text-muted-text">
                <span>Subtotal</span>
                <span className="text-ink">{formatMoney(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-forest">
                  <span>Promo ({couponCode})</span>
                  <span>-{formatMoney(discount)}</span>
                </div>
              )}
              {effectiveGiftWrapFee > 0 && (
                <div className="flex justify-between text-muted-text">
                  <span>Linen Gift Wrap</span>
                  <span className="text-ink">{formatMoney(effectiveGiftWrapFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-text">
                <span>Delivery</span>
                <span className="text-ink">
                  {effectiveShippingFee === 0 ? 'Free' : formatMoney(effectiveShippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-muted-text">
                <span>Estimated Tax ({taxRatePct}%)</span>
                <span className="text-ink">{formatMoney(estimatedTax)}</span>
              </div>
              {actualGiftCardDeduction > 0 && (
                <div className="flex justify-between text-forest">
                  <span>Gift Card ({giftCardCode})</span>
                  <span>-{formatMoney(actualGiftCardDeduction)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-ink pt-3 border-t border-line">
                <span>Total</span>
                <span className="text-forest">{formatMoney(finalTotal)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-text justify-center">
              <ShieldCheck className="h-4 w-4 text-forest" />
              <span>Encrypted Checkout · 30-Day Return Guarantee</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
