"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  FaBriefcase,
  FaBuildingColumns,
  FaCheck,
  FaCircleCheck,
  FaCircleExclamation,
  FaFileLines,
  FaFileSignature,
  FaKey,
  FaLocationCrosshairs,
  FaLocationDot,
  FaMapLocationDot,
  FaMobileScreen,
  FaMotorcycle,
  FaPaperPlane,
  FaStore,
  FaUser,
  FaUtensils,
  FaWarehouse,
  FaPlus,
  FaTrash,
  FaUpload,
  FaXmark,
} from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import {
  BUSINESS_TYPES,
  CUISINE_SUGGESTIONS,
  FOOD_PREFERENCES,
  GENDERS,
  humanize,
  isAdult,
  MERCHANT_DOCUMENT_TYPES,
  NON_MOTORIZED,
  PARTNER_DOCUMENT_TYPES,
  PATTERNS,
  PERSON_DOCUMENT_TYPES,
  REGISTRATION,
  uploadRegistrationFile,
  UPLOAD_LIMITS,
  VEHICLE_TYPES,
  VENDOR_TYPES,
  VENDOR_TYPE_LABEL,
  type DeliveryRegistrationType,
  type OnboardingStatus,
  type StoredFile,
  type UploadPurpose,
} from "@/lib/registration";
import { canUseWebApp, homeFor } from "@/lib/roles";
import {
  cityStateEditable,
  cleanPin,
  pincodeHint,
  usePincodeLookup,
} from "@/lib/pincode";

// Leaflet only runs in the browser; load the map code when the user opens it.
const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-80 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-500">
      Loading map…
    </div>
  ),
});

const REGISTRATION_ROLE: Record<DeliveryRegistrationType, string> = {
  "food-vendor": "FOOD_VENDOR",
  "fulfilment-center": "FULFILMENT_CENTER",
  "delivery-partner": "DELIVERY_PARTNER",
  "delivery-person": "DELIVERY_PERSON",
  "direct-delivery-person": "DELIVERY_PERSON",
};
import type { AuthResponse, PhoneVerification } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { detectCurrentLocation } from "@/store/location";
import PhoneOtp from "./PhoneOtp";
import FreshOnVisit from "./FreshOnVisit";
import { Spinner } from "./Spinner";

type Errors = Record<string, string>;
type ImagePurpose = Exclude<UploadPurpose, "REGISTRATION_DOCUMENT">;

interface DocRow {
  key: number;
  documentType: string;
  documentNumber: string;
  expiresOn: string;
  file: StoredFile | null;
  uploading: boolean;
}

const initialForm = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  businessName: "",
  businessType: "PROPRIETORSHIP",
  gstin: "",
  pan: "",
  dateOfBirth: "",
  gender: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  partnerCode: "",
  addBank: false,
  accountHolderName: "",
  accountNumber: "",
  ifsc: "",
  addVehicle: false,
  vehicleType: "MOTORCYCLE",
  registrationNumber: "",
  make: "",
  model: "",
  color: "",
  insuranceExpiresOn: "",
  outletName: "",
  vendorType: "RESTAURANT",
  foodPreference: "VEG_AND_NON_VEG",
  avgPreparationMinutes: "20",
  minOrderAmount: "",
  packagingCharge: "",
  legalName: "",
  fssaiLicenceNumber: "",
  fssaiLicenceExpiresOn: "",
  latitude: "",
  longitude: "",
  open24h: false,
  centerName: "",
  serviceRadiusKm: "3",
  storageAreaSqFt: "",
  hasChilledStorage: false,
  hasFrozenStorage: false,
  avgDispatchMinutes: "5",
  maxOrdersPerHour: "",
  openingTime: "10:00",
  closingTime: "23:00",
};
type Form = typeof initialForm;

interface Success {
  name: string;
  partnerCode?: string;
  status?: OnboardingStatus | null;
}

const trimmed = (v: string) => v.trim() || undefined;

function Field({
  id,
  label,
  error,
  hint,
  required,
  children,
  className = "",
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
}

type SegmentStatus = "locked" | "todo" | "error" | "done" | "optional";

interface Segment {
  key: string;
  label: string;
  icon: React.ReactNode;
  optional?: boolean;
}

const STATUS_CHIP: Record<
  SegmentStatus,
  { text: string; className: string } | null
> = {
  locked: { text: "Locked", className: "bg-gray-100 text-gray-500" },
  todo: { text: "To complete", className: "bg-amber-50 text-amber-700" },
  error: { text: "Needs attention", className: "bg-red-50 text-red-700" },
  done: { text: "Complete", className: "bg-green-50 text-green-700" },
  optional: { text: "Optional", className: "bg-gray-100 text-gray-600" },
};

function SegmentBadge({
  index,
  status,
  size = "md",
}: {
  index: number;
  status: SegmentStatus;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-6 w-6 text-xs" : "h-9 w-9 text-sm";
  const tone =
    status === "done"
      ? "bg-green-600 text-white"
      : status === "error"
        ? "bg-red-600 text-white"
        : status === "locked"
          ? "bg-gray-200 text-gray-500"
          : "bg-blue-600 text-white";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${dim} ${tone}`}
    >
      {status === "done" ? <FaCheck /> : status === "error" ? "!" : index}
    </span>
  );
}

function Section({
  id,
  index,
  icon,
  status,
  issues = 0,
  title,
  subtitle,
  card = false,
  hidden = false,
  children,
}: {
  id: string;
  index: number;
  icon?: React.ReactNode;
  status: SegmentStatus;
  issues?: number;
  title: string;
  subtitle?: string;
  /** Wizard layout: a plain titled card that is hidden (but stays mounted) when its step is not active */
  card?: boolean;
  hidden?: boolean;
  children: React.ReactNode;
}) {
  const chip = STATUS_CHIP[status];
  if (card) {
    return (
      <section
        id={`seg-${id}`}
        data-segment={id}
        aria-labelledby={`seg-${id}-title`}
        className={`rounded-xl border border-gray-200 bg-white shadow-sm ${hidden ? "hidden" : ""}`}
      >
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 id={`seg-${id}-title`} className="text-base font-semibold text-gray-900">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
        </div>
        <div className="space-y-4 p-5">{children}</div>
      </section>
    );
  }
  return (
    <section
      id={`seg-${id}`}
      data-segment={id}
      aria-labelledby={`seg-${id}-title`}
      className={`scroll-mt-28 space-y-4 py-7 sm:pl-4 ${
        status === "error"
          ? "sm:border-l-4 sm:border-l-red-500"
          : "sm:border-l-4 sm:border-l-transparent"
      }`}
    >
      <div className="flex items-start gap-3">
        <SegmentBadge index={index} status={status} />
        <div className="min-w-0 flex-1">
          <h2
            id={`seg-${id}-title`}
            className="flex items-center gap-2 text-lg font-bold text-gray-900"
          >
            <span className="text-gray-400" aria-hidden>
              {icon}
            </span>
            {title}
          </h2>
          {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
        {chip && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${chip.className}`}
          >
            {status === "error" && issues ? `${issues} to fix` : chip.text}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

const goToSegment = (key: string) =>
  document
    .getElementById(`seg-${key}`)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });

// ---------- food vendor wizard ----------

const VENDOR_STEPS: { key: string; label: string; hint: string; icon: React.ReactNode }[] = [
  { key: "info", label: "Restaurant information", hint: "Name, location and contact number", icon: <FaStore /> },
  { key: "menu", label: "Menu and operational details", hint: "Type, cuisines, timings and charges", icon: <FaUtensils /> },
  { key: "docs", label: "Restaurant documents", hint: "Licence, PAN, bank and photos", icon: <FaFileLines /> },
  { key: "contract", label: "Partner contract", hint: "Review and submit", icon: <FaFileSignature /> },
];

/** Which wizard step a field (error key) lives in. */
function vendorStepOf(key: string): number {
  if (key === "acceptTerms") return 3;
  if (["vendorType", "foodPreference", "cuisines", "avgPreparationMinutes", "minOrderAmount", "packagingCharge", "openingTime"].includes(key))
    return 1;
  if (
    ["legalName", "businessType", "pan", "gstin", "fssaiLicenceNumber", "fssaiLicenceExpiresOn", "images"].includes(key) ||
    key.startsWith("documents") ||
    key.startsWith("bank")
  )
    return 2;
  return 0;
}

/** Which wizard step each form section is shown in. */
const VENDOR_SECTION_STEP: Record<string, number> = {
  phone: 0,
  outletName: 0,
  account: 0,
  address: 0,
  outlet: 1,
  details: 2,
  bank: 2,
  documents: 2,
  submit: 3,
};

function VendorStepper({
  statuses,
  active,
  onSelect,
  onContinue,
}: {
  statuses: SegmentStatus[];
  active: number;
  onSelect: (index: number) => void;
  onContinue: () => void;
}) {
  return (
    <aside className="space-y-3 lg:sticky lg:top-28">
      <nav aria-label="Registration steps" className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <p className="border-b border-gray-100 px-4 py-3 text-sm font-medium text-gray-900">Complete your registration</p>
        <ol className="p-3">
          {VENDOR_STEPS.map((s, i) => {
            const st = statuses[i];
            const current = i === active;
            const locked = st === "locked";
            return (
              <li key={s.key} className={`relative flex gap-3 border-l-2 px-2 py-2.5 ${current ? "border-blue-600" : "border-transparent"}`}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => onSelect(i)}
                  aria-current={current ? "step" : undefined}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm ${
                      st === "done"
                        ? "border-green-600 bg-green-50 text-green-600"
                        : st === "error"
                          ? "border-red-500 bg-red-50 text-red-600"
                          : current
                            ? "border-blue-600 bg-blue-50 text-blue-600"
                            : "border-gray-200 bg-gray-50 text-gray-500"
                    }`}
                  >
                    {st === "done" ? <FaCheck /> : st === "error" ? "!" : s.icon}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm ${current ? "font-semibold text-gray-900" : "text-gray-700"}`}>{s.label}</span>
                    {current && <span className="block text-xs text-gray-500">{s.hint}</span>}
                  </span>
                </button>
                {current && i < VENDOR_STEPS.length - 1 && (
                  <button
                    type="button"
                    onClick={onContinue}
                    className="absolute bottom-2.5 right-2 rounded bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                  >
                    Continue
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <details className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-xs text-blue-700 shadow-sm">
        <summary className="cursor-pointer font-medium">Documents required for registration</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-gray-600">
          <li>FSSAI licence number and expiry date</li>
          <li>PAN of the business or proprietor</li>
          <li>GSTIN (optional)</li>
          <li>Bank account details for payouts (optional)</li>
          <li>Outlet logo, cover photo, menu (optional)</li>
        </ul>
      </details>
    </aside>
  );
}

/** Sticky list of segments with progress; highlights the segment in view and jumps on click. */
function SegmentNav({
  segments,
  statuses,
  completed,
}: {
  segments: Segment[];
  statuses: Record<string, SegmentStatus>;
  completed: number;
}) {
  const [active, setActive] = useState(segments[0]?.key);
  const keys = segments.map((s) => s.key).join("|");
  // While a clicked jump is scrolling, keep the clicked segment highlighted.
  const pinnedUntil = useRef(0);
  const select = (key: string, at: number) => {
    pinnedUntil.current = at + 1200;
    setActive(key);
    goToSegment(key);
  };

  useEffect(() => {
    const list = keys.split("|");
    let frame = 0;
    const update = () => {
      frame = 0;
      if (performance.now() < pinnedUntil.current) return;
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      let current = list[0];
      for (const k of list) {
        const el = document.getElementById(`seg-${k}`);
        // A segment is current once its heading has scrolled under the sticky header.
        if (el && el.getBoundingClientRect().top <= 160) current = k;
      }
      setActive(atBottom ? list[list.length - 1] : current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [keys]);

  const percent = Math.round((completed / segments.length) * 100);

  return (
    <>
      {/* Desktop: sticky side panel */}
      <aside className="hidden rounded-bl-3xl border-r border-gray-100 bg-gray-50/70 lg:block">
        <nav aria-label="Form segments" className="sticky top-28 space-y-3 p-5">
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-semibold text-gray-900">Your progress</span>
              <span className="text-gray-500">
                {completed}/{segments.length}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-green-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          <ol className="space-y-1">
            {segments.map((s, i) => {
              const st = statuses[s.key];
              const current = active === s.key;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={(e) => select(s.key, e.timeStamp)}
                    aria-current={current ? "step" : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition ${
                      current
                        ? "bg-blue-50 font-semibold text-blue-700"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <SegmentBadge index={i + 1} status={st} size="sm" />
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    {st === "optional" && (
                      <span className="text-[10px] uppercase text-gray-400">
                        opt
                      </span>
                    )}
                    {st === "error" && (
                      <span
                        className="h-2 w-2 rounded-full bg-red-500"
                        aria-label="needs attention"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </aside>

      {/* Mobile / tablet: horizontal segment strip */}
      <nav
        aria-label="Form segments"
        className="flex gap-2 overflow-x-auto border-b border-gray-100 bg-gray-50/70 px-4 py-3 lg:hidden"
      >
        {segments.map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={(e) => select(s.key, e.timeStamp)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
              active === s.key
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-gray-200 bg-white text-gray-700"
            }`}
          >
            <SegmentBadge index={i + 1} status={statuses[s.key]} size="sm" />
            {s.label}
          </button>
        ))}
      </nav>
    </>
  );
}

/** Starts fresh on every visit (see FreshOnVisit) - never shows a previous "Registration submitted" screen. */
export default function DeliveryRegistrationForm({
  type,
}: {
  type: DeliveryRegistrationType;
}) {
  return (
    <FreshOnVisit>
      <RegistrationForm type={type} />
    </FreshOnVisit>
  );
}

function RegistrationForm({ type }: { type: DeliveryRegistrationType }) {
  const meta = REGISTRATION[type];
  const isPartner = type === "delivery-partner";
  const isVendor = type === "food-vendor";
  const isCenter = type === "fulfilment-center";
  /** Food vendors and fulfilment centers: licensed premises with a map location and opening hours. */
  const isMerchant = isVendor || isCenter;
  const isDirect = type === "direct-delivery-person";
  /** Partners and merchants register a business; riders register themselves. */
  const isBusiness = isPartner || isMerchant;
  const isRider = !isBusiness;
  const documentTypes = isCenter
    ? MERCHANT_DOCUMENT_TYPES.filter((t) => t !== "MENU")
    : isVendor
      ? MERCHANT_DOCUMENT_TYPES
      : isPartner
        ? PARTNER_DOCUMENT_TYPES
        : PERSON_DOCUMENT_TYPES;

  const { status: authStatus, user, logout, setSession } = useAuth();
  const [verification, setVerification] = useState<PhoneVerification | null>(
    null,
  );
  const [form, setForm] = useState<Form>({
    ...initialForm,
    addBank: isDirect,
    addVehicle: isDirect,
  });
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [images, setImages] = useState<
    Partial<Record<ImagePurpose, StoredFile>>
  >({});
  const [imageUploading, setImageUploading] = useState<ImagePurpose | null>(
    null,
  );
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [cuisineInput, setCuisineInput] = useState("");
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Success | null>(null);
  const pinLookup = usePincodeLookup(form.postalCode, (info) => {
    setForm((f) => ({ ...f, city: info.city, state: info.state }));
    setErrors((e) => {
      const next = { ...e };
      delete next["address.city"];
      delete next["address.state"];
      delete next["address.postalCode"];
      return next;
    });
  });
  const pinHint = pincodeHint(pinLookup);
  const cityStateLocked = !cityStateEditable(pinLookup);
  const [showMap, setShowMap] = useState(isVendor);
  const [step, setStep] = useState(0);
  const pinned =
    form.latitude.trim() &&
    form.longitude.trim() &&
    Number.isFinite(Number(form.latitude)) &&
    Number.isFinite(Number(form.longitude))
      ? { latitude: Number(form.latitude), longitude: Number(form.longitude) }
      : null;

  const set =
    <K extends keyof Form>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = (
        e.target.type === "checkbox"
          ? (e.target as HTMLInputElement).checked
          : e.target.value
      ) as Form[K];
      setForm((f) => ({ ...f, [key]: value }));
    };

  const bankRequired = isDirect;
  const vehicleRequired = isDirect;
  const withBank = bankRequired || form.addBank;
  const withVehicle = isRider && (vehicleRequired || form.addVehicle);
  const motorized = !NON_MOTORIZED.has(form.vehicleType);

  // ---------- uploads ----------

  const uploadDoc = async (key: number, file: File | undefined) => {
    if (!file || !verification) return;
    setDocs((rows) =>
      rows.map((r) => (r.key === key ? { ...r, uploading: true } : r)),
    );
    try {
      const stored = await uploadRegistrationFile(
        file,
        "REGISTRATION_DOCUMENT",
        verification.verificationId,
      );
      setDocs((rows) =>
        rows.map((r) =>
          r.key === key ? { ...r, file: stored, uploading: false } : r,
        ),
      );
    } catch (e) {
      toast.error(errorMessage(e));
      setDocs((rows) =>
        rows.map((r) => (r.key === key ? { ...r, uploading: false } : r)),
      );
    }
  };

  const uploadImage = async (purpose: ImagePurpose, file: File | undefined) => {
    if (!file || !verification) return;
    setImageUploading(purpose);
    try {
      const stored = await uploadRegistrationFile(
        file,
        purpose,
        verification.verificationId,
      );
      setImages((m) => ({ ...m, [purpose]: stored }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setImageUploading(null);
    }
  };

  const addCuisine = (value: string) => {
    const c = value.trim();
    if (!c) return;
    setCuisines((list) =>
      list.length >= 10 || list.some((x) => x.toLowerCase() === c.toLowerCase())
        ? list
        : [...list, c],
    );
    setCuisineInput("");
  };

  const pinLocation = async () => {
    setLocating(true);
    try {
      const p = await detectCurrentLocation();
      setForm((f) => ({
        ...f,
        latitude: String(p.latitude),
        longitude: String(p.longitude),
      }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLocating(false);
    }
  };

  const addDoc = () =>
    setDocs((rows) => [
      ...rows,
      {
        key: Date.now(),
        documentType: documentTypes[0],
        documentNumber: "",
        expiresOn: "",
        file: null,
        uploading: false,
      },
    ]);

  const updateDoc = (key: number, patch: Partial<DocRow>) =>
    setDocs((rows) =>
      rows.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );

  // ---------- validation ----------

  const validate = (): Errors => {
    const e: Errors = {};
    const f = form;
    if (!verification) e.phone = "Verify your mobile number first.";
    if (!f.fullName.trim())
      e.fullName = isBusiness
        ? "Enter the contact person's name."
        : "Enter your full name.";
    if (!PATTERNS.email.test(f.email.trim()))
      e.email = "Enter a valid email address.";
    if (f.password.length < 8 || f.password.length > 64)
      e.password = "8 to 64 characters.";
    else if (!PATTERNS.password.test(f.password))
      e.password = "Needs a letter and a digit, no leading/trailing spaces.";
    if (f.confirmPassword !== f.password)
      e.confirmPassword = "Passwords do not match.";

    if (!f.addressLine1.trim()) e["address.addressLine1"] = "Required.";
    if (!PATTERNS.postalCode.test(f.postalCode.trim()))
      e["address.postalCode"] = "Enter a valid PIN code.";
    else if (cityStateLocked && (!f.city.trim() || !f.state.trim()))
      e["address.postalCode"] =
        pinLookup.status === "loading"
          ? "Wait for the PIN code lookup to finish."
          : "Enter a valid PIN code - city and state are filled from it.";
    else {
      if (!f.city.trim()) e["address.city"] = "Required.";
      if (!f.state.trim()) e["address.state"] = "Required.";
    }

    if (isBusiness) {
      if (isPartner && !f.businessName.trim()) e.businessName = "Required.";
      if (!PATTERNS.pan.test(f.pan.trim())) e.pan = "Format: ABCDE1234F.";
      if (isCenter && !f.gstin.trim())
        e.gstin = "GSTIN is required for fulfilment centers.";
      else if (f.gstin.trim() && !PATTERNS.gstin.test(f.gstin.trim()))
        e.gstin = "Invalid GSTIN, e.g. 29ABCDE1234F1Z5.";
    }
    if (isMerchant) {
      if (!f.legalName.trim()) e.legalName = "Required.";
      if (!PATTERNS.fssai.test(f.fssaiLicenceNumber.trim()))
        e.fssaiLicenceNumber = "14 digits.";
      if (!f.fssaiLicenceExpiresOn) e.fssaiLicenceExpiresOn = "Required.";
      else if (new Date(`${f.fssaiLicenceExpiresOn}T23:59:59`) < new Date())
        e.fssaiLicenceExpiresOn = "The licence has expired.";
      const lat = Number(f.latitude);
      const lng = Number(f.longitude);
      if (
        !f.latitude.trim() ||
        !f.longitude.trim() ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
      )
        e.latitude = `Pin the ${isCenter ? "center" : "outlet"} location - use your current location or locate it on the map.`;
      if (!f.open24h && (!f.openingTime || !f.closingTime))
        e.openingTime =
          "Set opening and closing time, or choose open 24 hours.";
      else if (!f.open24h && f.openingTime === f.closingTime)
        e.openingTime = "Opening and closing time cannot be the same.";
    }
    if (isVendor) {
      if (!f.outletName.trim()) e.outletName = "Required.";
      if (!cuisines.length) e.cuisines = "Add at least one cuisine.";
      const prep = Number(f.avgPreparationMinutes);
      if (!Number.isInteger(prep) || prep < 5 || prep > 120)
        e.avgPreparationMinutes = "Whole minutes between 5 and 120.";
      for (const key of ["minOrderAmount", "packagingCharge"] as const) {
        if (f[key].trim() && !(Number(f[key]) >= 0))
          e[key] = "Enter 0 or more.";
      }
    }
    if (isCenter) {
      if (!f.centerName.trim()) e.centerName = "Required.";
      const radius = Number(f.serviceRadiusKm);
      if (!f.serviceRadiusKm.trim() || !(radius >= 0.5 && radius <= 15))
        e.serviceRadiusKm = "Between 0.5 and 15 km.";
      const area = Number(f.storageAreaSqFt);
      if (!Number.isInteger(area) || area < 100 || area > 500000)
        e.storageAreaSqFt = "Whole number between 100 and 500,000.";
      const dispatch = Number(f.avgDispatchMinutes);
      if (!Number.isInteger(dispatch) || dispatch < 1 || dispatch > 60)
        e.avgDispatchMinutes = "Whole minutes between 1 and 60.";
      if (f.maxOrdersPerHour.trim()) {
        const max = Number(f.maxOrdersPerHour);
        if (!Number.isInteger(max) || max < 1 || max > 100000)
          e.maxOrdersPerHour = "Whole number between 1 and 100,000.";
      }
    }
    if (isRider) {
      if (!f.dateOfBirth) e.dateOfBirth = "Required.";
      else if (!isAdult(f.dateOfBirth))
        e.dateOfBirth = "You must be at least 18 years old.";
      if (
        f.emergencyContactPhone.trim() &&
        !/^\+?[\d ]{8,16}$/.test(f.emergencyContactPhone.trim())
      )
        e.emergencyContactPhone = "Enter a valid phone number.";
      if (
        type === "delivery-person" &&
        f.partnerCode.trim() &&
        !PATTERNS.partnerCode.test(f.partnerCode.trim())
      )
        e.partnerCode = "4 to 12 letters or digits.";
    }

    if (withBank) {
      if (!f.accountHolderName.trim())
        e["bankAccount.accountHolderName"] = "Required.";
      if (!PATTERNS.accountNumber.test(f.accountNumber.trim()))
        e["bankAccount.accountNumber"] = "9 to 18 digits.";
      if (!PATTERNS.ifsc.test(f.ifsc.trim()))
        e["bankAccount.ifsc"] = "Format: HDFC0001234.";
    }
    if (
      withVehicle &&
      motorized &&
      !PATTERNS.vehicleNumber.test(f.registrationNumber.trim())
    )
      e["vehicle.registrationNumber"] =
        "Required for motorised vehicles, e.g. KA 01 AB 1234.";

    docs.forEach((d, i) => {
      if (!d.file)
        e[`documents[${i}].fileId`] = d.uploading
          ? "Wait for the upload to finish."
          : "Upload a file or remove this row.";
    });
    if (imageUploading) e.images = "Wait for the image upload to finish.";
    if (!f.acceptTerms)
      e.acceptTerms = "You must accept the terms and conditions.";
    return e;
  };

  const buildBody = () => {
    const f = form;
    const address = {
      addressLine1: f.addressLine1.trim(),
      addressLine2: trimmed(f.addressLine2),
      city: f.city.trim(),
      state: f.state.trim(),
      postalCode: f.postalCode.trim(),
      countryCode: "IN",
    };
    const bankAccount = withBank
      ? {
          accountHolderName: f.accountHolderName.trim(),
          accountNumber: f.accountNumber.trim(),
          ifsc: f.ifsc.trim().toUpperCase(),
        }
      : undefined;
    const documents = docs.map((d) => ({
      documentType: d.documentType,
      documentNumber: trimmed(d.documentNumber),
      expiresOn: d.expiresOn || undefined,
      fileId: d.file!.fileId,
    }));
    const common = {
      fullName: f.fullName.trim(),
      email: f.email.trim().toLowerCase(),
      phone: verification!.phone,
      phoneVerificationId: verification!.verificationId,
      password: f.password,
      address,
      bankAccount,
      documents: documents.length ? documents : undefined,
      acceptTerms: f.acceptTerms,
    };
    if (isPartner) {
      return {
        ...common,
        businessName: f.businessName.trim(),
        businessType: f.businessType,
        gstin: trimmed(f.gstin.toUpperCase()),
        pan: f.pan.trim().toUpperCase(),
      };
    }
    if (isMerchant) {
      // Shared by food vendors and fulfilment centers; omitting both times means open 24 hours.
      const merchant = {
        ...common,
        legalName: f.legalName.trim(),
        businessType: f.businessType,
        gstin: trimmed(f.gstin.toUpperCase()),
        pan: f.pan.trim().toUpperCase(),
        fssaiLicenceNumber: f.fssaiLicenceNumber.trim(),
        fssaiLicenceExpiresOn: f.fssaiLicenceExpiresOn,
        latitude: Number(f.latitude),
        longitude: Number(f.longitude),
        openingTime: f.open24h ? undefined : f.openingTime,
        closingTime: f.open24h ? undefined : f.closingTime,
      };
      if (isCenter) {
        return {
          ...merchant,
          centerName: f.centerName.trim(),
          serviceRadiusKm: Number(f.serviceRadiusKm),
          storageAreaSqFt: Number(f.storageAreaSqFt),
          hasChilledStorage: f.hasChilledStorage,
          hasFrozenStorage: f.hasFrozenStorage,
          avgDispatchMinutes: Number(f.avgDispatchMinutes),
          maxOrdersPerHour: f.maxOrdersPerHour.trim()
            ? Number(f.maxOrdersPerHour)
            : undefined,
          imageFileId: images.BUSINESS_IMAGE?.fileId,
        };
      }
      return {
        ...merchant,
        outletName: f.outletName.trim(),
        vendorType: f.vendorType,
        foodPreference: f.foodPreference,
        cuisines,
        avgPreparationMinutes: Number(f.avgPreparationMinutes),
        minOrderAmount: f.minOrderAmount.trim()
          ? Number(f.minOrderAmount)
          : undefined,
        packagingCharge: f.packagingCharge.trim()
          ? Number(f.packagingCharge)
          : undefined,
        logoFileId: images.BUSINESS_LOGO?.fileId,
        coverImageFileId: images.BUSINESS_IMAGE?.fileId,
      };
    }
    return {
      ...common,
      dateOfBirth: f.dateOfBirth,
      gender: f.gender || undefined,
      emergencyContactName: trimmed(f.emergencyContactName),
      emergencyContactPhone: trimmed(f.emergencyContactPhone),
      vehicle: withVehicle
        ? {
            vehicleType: f.vehicleType,
            registrationNumber: motorized
              ? f.registrationNumber.trim().toUpperCase()
              : trimmed(f.registrationNumber),
            make: trimmed(f.make),
            model: trimmed(f.model),
            color: trimmed(f.color),
            insuranceExpiresOn: f.insuranceExpiresOn || undefined,
          }
        : undefined,
      profilePhotoFileId: images.PROFILE_PHOTO?.fileId,
      partnerCode:
        type === "delivery-person"
          ? trimmed(f.partnerCode.toUpperCase())
          : undefined,
    };
  };

  // ---------- submit ----------

  const scrollToField = (key: string) =>
    // Wait a tick so a field in a newly shown wizard step is visible before scrolling to it.
    window.setTimeout(
      () =>
        document
          .getElementById(key)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      50,
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    const keys = Object.keys(found);
    if (keys.length) {
      setFormError("Please fix the highlighted fields.");
      const first = isVendor
        ? [...keys].sort((a, b) => vendorStepOf(a) - vendorStepOf(b))[0]
        : keys[0];
      if (isVendor) setStep(vendorStepOf(first));
      scrollToField(first);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api<
        AuthResponse & { partner?: { partnerCode?: string } }
      >(meta.endpoint, {
        method: "POST",
        body: buildBody(),
        auth: false,
      });

      const status = await fetch("/api/v1/me/onboarding-status", {
        headers: {
          Authorization: `Bearer ${res.accessToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
      })
        .then((r) => (r.ok ? (r.json() as Promise<OnboardingStatus>) : null))
        .catch(() => null);

      // Roles with a web area (delivery partners) stay signed in; other new accounts use the partner apps,
      // so end the session this registration opened in the browser.
      if (canUseWebApp(res.user?.role)) setSession(res);
      else
        await api("/v1/auth/logout", { method: "POST", auth: false }).catch(
          () => undefined,
        );

      setSuccess({
        name: res.user?.fullName ?? form.fullName,
        partnerCode: res.partner?.partnerCode,
        status,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.length) {
          const mapped: Errors = {};
          err.fieldErrors.forEach((fe) => (mapped[fe.field] = fe.message));
          setErrors(mapped);
          setFormError("The server rejected some fields - see below.");
          if (isVendor && err.fieldErrors.length)
            setStep(Math.min(...err.fieldErrors.map((fe) => vendorStepOf(fe.field))));
        } else {
          setFormError(errorMessage(err));
          if (isVendor) {
            // Send the user to the step that holds the rejected field.
            if (err.code === "GSTIN_ALREADY_REGISTERED" || err.code === "FSSAI_LICENCE_ALREADY_REGISTERED") setStep(2);
            else if (
              err.code === "PHONE_VERIFICATION_REQUIRED" ||
              err.code === "PHONE_VERIFICATION_EXPIRED" ||
              err.code === "EMAIL_ALREADY_REGISTERED"
            )
              setStep(0);
          }
          if (
            err.code === "PHONE_VERIFICATION_REQUIRED" ||
            err.code === "PHONE_VERIFICATION_EXPIRED"
          )
            setVerification(null);
          if (err.code === "INVALID_PARTNER_CODE")
            setErrors({ partnerCode: err.message });
          if (err.code === "EMAIL_ALREADY_REGISTERED")
            setErrors({ email: err.message });
          if (err.code === "GSTIN_ALREADY_REGISTERED")
            setErrors({ gstin: err.message });
          if (err.code === "FSSAI_LICENCE_ALREADY_REGISTERED")
            setErrors({ fssaiLicenceNumber: err.message });
          if (err.code === "VEHICLE_ALREADY_REGISTERED")
            setErrors({ "vehicle.registrationNumber": err.message });
        }
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- render ----------

  if (success) {
    return (
      <div className="mx-auto mt-6 max-w-xl">
        <div className="card space-y-4 p-8 text-center">
          <FaCircleCheck className="mx-auto h-14 w-14 text-green-500" />
          <h1 className="text-2xl font-bold text-gray-900">
            Registration submitted
          </h1>
          <p className="text-gray-600">
            Thanks, {success.name}! Your {meta.title.toLowerCase()} account is{" "}
            <span className="font-semibold">
              {(success.status?.status ?? "PENDING").toLowerCase()}
            </span>
            .
          </p>
          {success.status?.message && (
            <p className="text-sm text-gray-500">{success.status.message}</p>
          )}
          {success.partnerCode && (
            <div className="rounded-xl bg-blue-50 p-4">
              <p className="text-sm text-gray-600">
                Your partner code - share it with riders who want to join your
                fleet:
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-blue-700">
                {success.partnerCode}
              </p>
            </div>
          )}
          {/* Every registration type now has a web portal and stays signed in. */}
          <p className="text-sm text-gray-500">
            Our team will review your details and documents.{" "}
            {isVendor
              ? "Meanwhile you can set up your menu and outlet in your restaurant dashboard."
              : isCenter
                ? "Meanwhile you can add your categories, products and stock in your store dashboard."
                : `Meanwhile you can check your status and upload more documents in your ${isPartner ? "partner" : "rider"} dashboard.`}
          </p>
          <Link
            href={
              isPartner
                ? "/partner"
                : isVendor
                  ? "/vendor/menu"
                  : isCenter
                    ? "/store/categories"
                    : "/rider"
            }
            className="btn-primary"
          >
            {isVendor
              ? "Set up your menu"
              : isCenter
                ? "Set up your catalogue"
                : `Open ${isPartner ? "partner" : "rider"} dashboard`}
          </Link>
        </div>
      </div>
    );
  }

  if (authStatus === "authenticated" && user) {
    const sameKind = REGISTRATION_ROLE[type] === user.role;
    return (
      <div className="card mx-auto mt-6 max-w-xl space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">
          {sameKind
            ? `Register another ${isVendor ? "hotel / restaurant" : isCenter ? "fulfilment center" : "account"}`
            : `Register as ${meta.title.toLowerCase()}`}
        </h1>
        <p className="text-gray-600">
          You are signed in as{" "}
          <span className="font-semibold">{user.fullName}</span>.{" "}
          {sameKind
            ? `Each ${isVendor ? "outlet" : isCenter ? "center" : "account"} is registered as a separate account with its own e-mail address and mobile number - sign out to register a new one.`
            : `A ${isMerchant ? "business" : "delivery"} account is a separate account - sign out first to register one.`}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={() => logout()} className="btn-primary">
            Sign out and register {sameKind ? "another" : ""}
          </button>
          {sameKind && (
            <Link href={homeFor(user.role, "/")} className="btn-outline">
              Back to my dashboard
            </Link>
          )}
        </div>
      </div>
    );
  }

  const err = (key: string) => errors[key];
  const unmatched = Object.entries(errors).filter(
    ([key]) =>
      !key.startsWith("documents[") &&
      typeof document !== "undefined" &&
      !document.getElementById(key),
  );
  // ---------- segments (sticky navigator + per-section status) ----------
  const segments: Segment[] = (
    [
      { key: "phone", label: "Mobile verification", icon: <FaMobileScreen /> },
      {
        key: "details",
        label: isBusiness ? "Business details" : "Personal details",
        icon: isBusiness ? <FaBriefcase /> : <FaUser />,
      },
      {
        key: "account",
        label: isBusiness ? "Owner & sign-in" : "Sign-in",
        icon: <FaKey />,
      },
      isVendor && {
        key: "outlet",
        label: "Hotel / outlet",
        icon: <FaUtensils />,
      },
      isCenter && {
        key: "center",
        label: "Fulfilment center",
        icon: <FaWarehouse />,
      },
      {
        key: "address",
        label: isMerchant ? "Address & location" : "Address",
        icon: <FaLocationDot />,
      },
      isRider && {
        key: "vehicle",
        label: "Vehicle",
        icon: <FaMotorcycle />,
        optional: !vehicleRequired,
      },
      {
        key: "bank",
        label: "Bank account",
        icon: <FaBuildingColumns />,
        optional: !bankRequired,
      },
      {
        key: "documents",
        label: isMerchant ? "Images & documents" : "Documents",
        icon: <FaFileLines />,
        optional: true,
      },
      { key: "submit", label: "Review & submit", icon: <FaPaperPlane /> },
    ] as (Segment | false)[]
  ).filter((s): s is Segment => Boolean(s));

  const OUTLET_KEYS = [
    "outletName",
    "vendorType",
    "foodPreference",
    "cuisines",
    "avgPreparationMinutes",
    "minOrderAmount",
    "packagingCharge",
  ];
  const CENTER_KEYS = [
    "centerName",
    "serviceRadiusKm",
    "storageAreaSqFt",
    "avgDispatchMinutes",
    "maxOrdersPerHour",
  ];
  /** Which segment an error / field key belongs to. */
  const segmentOf = (key: string): string => {
    if (key === "phone") return "phone";
    if (["email", "password", "confirmPassword"].includes(key))
      return "account";
    if (key === "fullName") return isBusiness ? "account" : "details";
    if (key.startsWith("address.") || key === "latitude" || key === "longitude")
      return "address";
    if (key.startsWith("vehicle")) return "vehicle";
    if (key.startsWith("bankAccount") || key.startsWith("bank")) return "bank";
    if (key.startsWith("documents") || key === "images") return "documents";
    if (key === "acceptTerms") return "submit";
    if (OUTLET_KEYS.includes(key) || (isVendor && key === "openingTime"))
      return "outlet";
    if (CENTER_KEYS.includes(key) || (isCenter && key === "openingTime"))
      return "center";
    return "details";
  };

  // Live check of every field (pure) - drives the "complete" ticks while typing.
  const pending = validate();
  const countBy = (map: Errors) => {
    const out: Record<string, number> = {};
    for (const k of Object.keys(map)) {
      const s = segmentOf(k);
      out[s] = (out[s] ?? 0) + 1;
    }
    return out;
  };
  const pendingBy = countBy(pending);
  const shownBy = countBy(errors);
  const hasContent: Record<string, boolean> = {
    vehicle: withVehicle,
    bank: withBank,
    documents: docs.length > 0 || Object.values(images).some(Boolean),
  };
  const statusOf = (s: Segment): SegmentStatus => {
    if (s.key !== "phone" && !verification) return "locked";
    if (shownBy[s.key]) return "error";
    if (pendingBy[s.key]) return "todo";
    if (s.optional && !hasContent[s.key]) return "optional";
    return "done";
  };
  const statuses = Object.fromEntries(
    segments.map((s) => [s.key, statusOf(s)]),
  );
  const completed = segments.filter((s) =>
    ["done", "optional"].includes(statuses[s.key]),
  ).length;
  const segmentProps = (key: string) => {
    if (isVendor)
      return {
        id: key,
        index: 0,
        status: "done" as SegmentStatus,
        card: true,
        hidden: VENDOR_SECTION_STEP[key] !== step,
      };
    const index = segments.findIndex((s) => s.key === key);
    return {
      id: key,
      index: index + 1,
      icon: segments[index]?.icon,
      status: statuses[key] as SegmentStatus,
      issues: shownBy[key] ?? 0,
    };
  };

  // ---------- food vendor wizard ----------
  const vendorStatuses: SegmentStatus[] = VENDOR_STEPS.map((_, i) => {
    if (i > 0 && !verification) return "locked";
    if (Object.keys(errors).some((k) => vendorStepOf(k) === i)) return "error";
    return Object.keys(pending).some((k) => vendorStepOf(k) === i)
      ? "todo"
      : "done";
  });

  const goStep = (i: number) => {
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /** Validates only the current step; moves on when it is clean. */
  const continueStep = () => {
    const here = Object.fromEntries(
      Object.entries(validate()).filter(([k]) => vendorStepOf(k) === step),
    );
    if (Object.keys(here).length) {
      setErrors((prev) => ({ ...prev, ...here }));
      scrollToField(Object.keys(here)[0]);
      return;
    }
    goStep(Math.min(step + 1, VENDOR_STEPS.length - 1));
  };

  const reviewRows: {
    key: string;
    label: string;
    st: SegmentStatus;
    go: () => void;
  }[] = isVendor
    ? VENDOR_STEPS.slice(0, -1).map((s, i) => ({
        key: s.key,
        label: s.label,
        st: vendorStatuses[i],
        go: () => goStep(i),
      }))
    : segments
        .filter((s) => s.key !== "submit")
        .map((s) => ({
          key: s.key,
          label: s.label,
          st: statuses[s.key],
          go: () => goToSegment(s.key),
        }));

  const hoursField = (
    <div id="openingTime" className="space-y-2 sm:col-span-2">
      <span className="label">Opening hours</span>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.open24h}
          onChange={set("open24h")}
          className="h-4 w-4 accent-blue-600"
        />
        Open 24 hours
      </label>
      {!form.open24h && (
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="time"
            value={form.openingTime}
            onChange={set("openingTime")}
            className="input w-36"
            aria-label="Opening time"
          />
          <span className="text-sm text-gray-500">to</span>
          <input
            type="time"
            value={form.closingTime}
            onChange={set("closingTime")}
            className="input w-36"
            aria-label="Closing time"
          />
          <span className="text-xs text-gray-500">
            Closing earlier than opening means open past midnight.
          </span>
        </div>
      )}
      {err("openingTime") && (
        <p className="text-xs text-red-600">{err("openingTime")}</p>
      )}
    </div>
  );

  const imageUpload = (purpose: ImagePurpose, label: string, hint: string) => {
    const stored = images[purpose];
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        {stored ? (
          <span className="flex items-center gap-2 text-sm text-green-700">
            <FaCircleCheck /> {stored.originalFilename}
            <button
              type="button"
              onClick={() => setImages((m) => ({ ...m, [purpose]: undefined }))}
              className="text-red-600 hover:underline"
            >
              Remove
            </button>
          </span>
        ) : (
          <label className="btn-outline h-9 cursor-pointer text-sm">
            {imageUploading === purpose ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <FaUpload />
            )}{" "}
            Upload
            <input
              type="file"
              accept={UPLOAD_LIMITS[purpose].accept}
              className="sr-only"
              aria-label={`Upload ${label.toLowerCase()}`}
              onChange={(e) => {
                void uploadImage(purpose, e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        <span className="text-xs text-gray-500">{hint}</span>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <Link href="/join" className="text-sm text-blue-600 hover:underline">
        ← All partner options
      </Link>
      <div
        className={
          isVendor
            ? "grid items-start gap-6 rounded-2xl bg-slate-50 p-4 sm:p-6 lg:grid-cols-[270px_minmax(0,1fr)]"
            : "rounded-3xl border border-gray-100 bg-white shadow-sm"
        }
      >
        {!isVendor && (
          <div className="rounded-t-3xl border-b border-gray-100 bg-gradient-to-r from-blue-50 via-white to-orange-50 px-5 py-6 sm:px-8">
            <h1 className="flex items-center gap-3 text-2xl font-bold text-gray-900">
              <span aria-hidden>{meta.icon}</span> Register as{" "}
              {meta.title.toLowerCase()}
            </h1>
            <p className="text-gray-600">{meta.description}</p>
            <p className="mt-1 text-sm text-gray-500">
              One form in {segments.length} parts - verify your mobile first,
              then fill the rest in any order; your progress is shown{" "}
              <span className="hidden lg:inline">on the left</span>
              <span className="lg:hidden">below</span>.
            </p>
          </div>
        )}

        <div className={isVendor ? "contents" : "grid lg:grid-cols-[250px_minmax(0,1fr)]"}>
          {isVendor ? (
            <VendorStepper
              statuses={vendorStatuses}
              active={step}
              onSelect={goStep}
              onContinue={continueStep}
            />
          ) : (
            <SegmentNav
              segments={segments}
              statuses={statuses}
              completed={completed}
            />
          )}

          <form
            onSubmit={submit}
            noValidate
            className={
              isVendor
                ? "min-w-0 space-y-4"
                : "min-w-0 divide-y divide-gray-100 px-5 sm:px-8"
            }
          >
            {isVendor && (
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {VENDOR_STEPS[step].label}
                </h1>
                {step === 0 && (
                  <p className="text-sm text-gray-600">{meta.description}</p>
                )}
                {formError && step < VENDOR_STEPS.length - 1 && (
                  <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {formError}
                  </p>
                )}
              </div>
            )}
            <Section
              {...segmentProps("phone")}
              title={`Verify mobile number`}
              subtitle="Your mobile number is your sign-in ID. Uploads unlock after verification."
            >
              <div id="phone">
                <PhoneOtp
                  verified={verification}
                  onVerified={setVerification}
                  onReset={() => {
                    setVerification(null);
                    setDocs([]);
                    setImages({});
                  }}
                />
              </div>
              {err("phone") && (
                <p className="text-xs text-red-600">{err("phone")}</p>
              )}
            </Section>

            <fieldset
              disabled={!verification || submitting}
              className={`disabled:opacity-60 ${isVendor ? "space-y-4" : "divide-y divide-gray-100"}`}
            >
              <Section
                {...segmentProps("details")}
                title={
                  isVendor
                    ? "Business and licence details"
                    : `${isBusiness ? "Business details" : "Personal details"}`
                }
                subtitle={
                  isVendor
                    ? "Registered business name, PAN, GSTIN and FSSAI licence"
                    : undefined
                }
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {isBusiness && (
                    <>
                      {isPartner ? (
                        <Field
                          id="businessName"
                          label="Business name"
                          required
                          error={err("businessName")}
                          className="sm:col-span-2"
                        >
                          <input
                            id="businessName"
                            value={form.businessName}
                            onChange={set("businessName")}
                            className="input"
                            maxLength={150}
                          />
                        </Field>
                      ) : (
                        <Field
                          id="legalName"
                          label="Legal business name"
                          required
                          error={err("legalName")}
                          className="sm:col-span-2"
                        >
                          <input
                            id="legalName"
                            value={form.legalName}
                            onChange={set("legalName")}
                            className="input"
                            maxLength={150}
                            placeholder={
                              isCenter
                                ? "QuickMart Retail Pvt Ltd"
                                : "Spice Garden Foods Pvt Ltd"
                            }
                          />
                        </Field>
                      )}
                      <Field
                        id="businessType"
                        label="Business type"
                        required
                        error={err("businessType")}
                      >
                        <select
                          id="businessType"
                          value={form.businessType}
                          onChange={set("businessType")}
                          className="input"
                        >
                          {BUSINESS_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {humanize(t)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        id="pan"
                        label="PAN"
                        required
                        error={err("pan")}
                        hint="PAN of the business or proprietor"
                      >
                        <input
                          id="pan"
                          value={form.pan}
                          onChange={set("pan")}
                          className="input uppercase"
                          maxLength={10}
                          placeholder="ABCDE1234F"
                        />
                      </Field>
                      <Field
                        id="gstin"
                        label="GSTIN"
                        required={isCenter}
                        error={err("gstin")}
                        hint={isCenter ? undefined : "Optional"}
                      >
                        <input
                          id="gstin"
                          value={form.gstin}
                          onChange={set("gstin")}
                          className="input uppercase"
                          maxLength={15}
                          placeholder="29ABCDE1234F1Z5"
                        />
                      </Field>
                      {isMerchant && (
                        <>
                          <Field
                            id="fssaiLicenceNumber"
                            label="FSSAI licence number"
                            required
                            error={err("fssaiLicenceNumber")}
                            hint={
                              isCenter
                                ? "14 digits, food storage / retail licence of this center"
                                : "14 digits, for this outlet"
                            }
                          >
                            <input
                              id="fssaiLicenceNumber"
                              value={form.fssaiLicenceNumber}
                              onChange={set("fssaiLicenceNumber")}
                              className="input"
                              inputMode="numeric"
                              maxLength={14}
                              placeholder="11223344556677"
                            />
                          </Field>
                          <Field
                            id="fssaiLicenceExpiresOn"
                            label="FSSAI licence valid until"
                            required
                            error={err("fssaiLicenceExpiresOn")}
                          >
                            <input
                              id="fssaiLicenceExpiresOn"
                              type="date"
                              value={form.fssaiLicenceExpiresOn}
                              onChange={set("fssaiLicenceExpiresOn")}
                              className="input"
                            />
                          </Field>
                        </>
                      )}
                    </>
                  )}
                  {isRider && (
                    <Field
                      id="fullName"
                      label="Full name"
                      required
                      error={err("fullName")}
                    >
                      <input
                        id="fullName"
                        value={form.fullName}
                        onChange={set("fullName")}
                        className="input"
                        maxLength={100}
                        autoComplete="name"
                      />
                    </Field>
                  )}
                  {isRider && (
                    <>
                      <Field
                        id="dateOfBirth"
                        label="Date of birth"
                        required
                        error={err("dateOfBirth")}
                        hint="You must be 18 or older"
                      >
                        <input
                          id="dateOfBirth"
                          type="date"
                          value={form.dateOfBirth}
                          onChange={set("dateOfBirth")}
                          className="input"
                        />
                      </Field>
                      <Field id="gender" label="Gender" error={err("gender")}>
                        <select
                          id="gender"
                          value={form.gender}
                          onChange={set("gender")}
                          className="input"
                        >
                          <option value="">Prefer to skip</option>
                          {GENDERS.map((g) => (
                            <option key={g} value={g}>
                              {humanize(g)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        id="emergencyContactName"
                        label="Emergency contact name"
                        error={err("emergencyContactName")}
                      >
                        <input
                          id="emergencyContactName"
                          value={form.emergencyContactName}
                          onChange={set("emergencyContactName")}
                          className="input"
                          maxLength={100}
                        />
                      </Field>
                      <Field
                        id="emergencyContactPhone"
                        label="Emergency contact phone"
                        error={err("emergencyContactPhone")}
                      >
                        <input
                          id="emergencyContactPhone"
                          type="tel"
                          value={form.emergencyContactPhone}
                          onChange={set("emergencyContactPhone")}
                          className="input"
                        />
                      </Field>
                    </>
                  )}
                  {type === "delivery-person" && (
                    <Field
                      id="partnerCode"
                      label="Partner code"
                      error={err("partnerCode")}
                      hint="Optional - code of the delivery partner you want to join. You can also join later."
                      className="sm:col-span-2"
                    >
                      <input
                        id="partnerCode"
                        value={form.partnerCode}
                        onChange={set("partnerCode")}
                        className="input uppercase"
                        maxLength={12}
                        placeholder="DPX7K2M9"
                      />
                    </Field>
                  )}
                </div>
              </Section>

              {isVendor && (
                <Section
                  {...segmentProps("outletName")}
                  title="Restaurant name"
                  subtitle="Customers will see this name on Insta Food"
                >
                  <Field
                    id="outletName"
                    label="Hotel / outlet name"
                    required
                    error={err("outletName")}
                  >
                    <input
                      id="outletName"
                      value={form.outletName}
                      onChange={set("outletName")}
                      className="input"
                      maxLength={150}
                      placeholder="Hotel Saravana Bhavan - HSR Layout"
                    />
                  </Field>
                </Section>
              )}

              <Section
                title={
                  isVendor
                    ? "Owner details"
                    : isBusiness
                      ? "Owner & sign-in"
                      : "Sign-in"
                }
                subtitle={`Sign in with your verified mobile number or this e-mail.${isBusiness ? " We contact this person about the registration." : ""}`}
                {...segmentProps("account")}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {isBusiness && (
                    <Field
                      id="fullName"
                      label={
                        isCenter
                          ? "Center manager / contact person"
                          : isVendor
                            ? "Owner / contact person"
                            : "Contact person"
                      }
                      required
                      error={err("fullName")}
                    >
                      <input
                        id="fullName"
                        value={form.fullName}
                        onChange={set("fullName")}
                        className="input"
                        maxLength={100}
                        autoComplete="name"
                      />
                    </Field>
                  )}
                  <Field id="email" label="Email" required error={err("email")}>
                    <input
                      id="email"
                      type="email"
                      value={form.email}
                      onChange={set("email")}
                      className="input"
                      maxLength={254}
                      autoComplete="email"
                    />
                  </Field>
                  <Field
                    id="password"
                    label="Password"
                    required
                    error={err("password")}
                    hint="8-64 characters with a letter and a digit"
                  >
                    <input
                      id="password"
                      type="password"
                      value={form.password}
                      onChange={set("password")}
                      className="input"
                      maxLength={64}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field
                    id="confirmPassword"
                    label="Confirm password"
                    required
                    error={err("confirmPassword")}
                  >
                    <input
                      id="confirmPassword"
                      type="password"
                      value={form.confirmPassword}
                      onChange={set("confirmPassword")}
                      className="input"
                      maxLength={64}
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
              </Section>

              {isVendor && (
                <Section
                  {...segmentProps("outlet")}
                  title={isVendor ? "Operational details" : `Hotel / outlet`}
                  subtitle="Outlet type, cuisines, timings and charges shown to customers on Insta Food"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      id="vendorType"
                      label="Outlet type"
                      required
                      error={err("vendorType")}
                    >
                      <select
                        id="vendorType"
                        value={form.vendorType}
                        onChange={set("vendorType")}
                        className="input"
                      >
                        {VENDOR_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {VENDOR_TYPE_LABEL[t] ?? humanize(t)}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      id="foodPreference"
                      label="Food served"
                      required
                      error={err("foodPreference")}
                    >
                      <select
                        id="foodPreference"
                        value={form.foodPreference}
                        onChange={set("foodPreference")}
                        className="input"
                      >
                        {FOOD_PREFERENCES.map((t) => (
                          <option key={t} value={t}>
                            {humanize(t).replace("And", "and")}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      id="cuisines"
                      label="Cuisines"
                      required
                      error={err("cuisines")}
                      hint="Up to 10 - press Enter to add"
                      className="sm:col-span-2"
                    >
                      <div className="space-y-2">
                        {cuisines.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {cuisines.map((c) => (
                              <span
                                key={c}
                                className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-sm text-orange-800"
                              >
                                {c}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCuisines((l) => l.filter((x) => x !== c))
                                  }
                                  aria-label={`Remove ${c}`}
                                >
                                  <FaXmark className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <input
                          id="cuisines"
                          value={cuisineInput}
                          onChange={(e) => setCuisineInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === ",") {
                              e.preventDefault();
                              addCuisine(cuisineInput);
                            }
                          }}
                          onBlur={() => addCuisine(cuisineInput)}
                          className="input"
                          maxLength={50}
                          placeholder="e.g. North Indian"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {CUISINE_SUGGESTIONS.filter(
                            (s) => !cuisines.includes(s),
                          ).map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => addCuisine(s)}
                              className="rounded-full border border-gray-200 px-2.5 py-0.5 text-xs text-gray-600 hover:border-orange-400"
                            >
                              + {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    </Field>
                    <Field
                      id="avgPreparationMinutes"
                      label="Average preparation time (minutes)"
                      required
                      error={err("avgPreparationMinutes")}
                    >
                      <input
                        id="avgPreparationMinutes"
                        type="number"
                        min={5}
                        max={120}
                        value={form.avgPreparationMinutes}
                        onChange={set("avgPreparationMinutes")}
                        className="input"
                      />
                    </Field>
                    <Field
                      id="minOrderAmount"
                      label="Minimum order (₹)"
                      error={err("minOrderAmount")}
                      hint="Optional"
                    >
                      <input
                        id="minOrderAmount"
                        type="number"
                        min={0}
                        step="0.01"
                        value={form.minOrderAmount}
                        onChange={set("minOrderAmount")}
                        className="input"
                      />
                    </Field>
                    <Field
                      id="packagingCharge"
                      label="Packaging charge per order (₹)"
                      error={err("packagingCharge")}
                      hint="Optional"
                    >
                      <input
                        id="packagingCharge"
                        type="number"
                        min={0}
                        step="0.01"
                        value={form.packagingCharge}
                        onChange={set("packagingCharge")}
                        className="input"
                      />
                    </Field>
                    {hoursField}
                  </div>
                </Section>
              )}

              {isCenter && (
                <Section
                  {...segmentProps("center")}
                  title={`Fulfilment center`}
                  subtitle="Capacity and delivery area of your dark store"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      id="centerName"
                      label="Center name"
                      required
                      error={err("centerName")}
                      className="sm:col-span-2"
                    >
                      <input
                        id="centerName"
                        value={form.centerName}
                        onChange={set("centerName")}
                        className="input"
                        maxLength={150}
                        placeholder="QuickMart HSR Layout"
                      />
                    </Field>
                    <Field
                      id="serviceRadiusKm"
                      label="Delivery radius (km)"
                      required
                      error={err("serviceRadiusKm")}
                      hint="0.5 to 15 km"
                    >
                      <input
                        id="serviceRadiusKm"
                        type="number"
                        min={0.5}
                        max={15}
                        step="0.5"
                        value={form.serviceRadiusKm}
                        onChange={set("serviceRadiusKm")}
                        className="input"
                      />
                    </Field>
                    <Field
                      id="storageAreaSqFt"
                      label="Storage area (sq ft)"
                      required
                      error={err("storageAreaSqFt")}
                      hint="100 to 500,000"
                    >
                      <input
                        id="storageAreaSqFt"
                        type="number"
                        min={100}
                        max={500000}
                        value={form.storageAreaSqFt}
                        onChange={set("storageAreaSqFt")}
                        className="input"
                        placeholder="3500"
                      />
                    </Field>
                    <Field
                      id="avgDispatchMinutes"
                      label="Average dispatch time (minutes)"
                      required
                      error={err("avgDispatchMinutes")}
                      hint="Order to dispatch: picking + packing, 1 to 60"
                    >
                      <input
                        id="avgDispatchMinutes"
                        type="number"
                        min={1}
                        max={60}
                        value={form.avgDispatchMinutes}
                        onChange={set("avgDispatchMinutes")}
                        className="input"
                      />
                    </Field>
                    <Field
                      id="maxOrdersPerHour"
                      label="Max orders per hour"
                      error={err("maxOrdersPerHour")}
                      hint="Optional"
                    >
                      <input
                        id="maxOrdersPerHour"
                        type="number"
                        min={1}
                        max={100000}
                        value={form.maxOrdersPerHour}
                        onChange={set("maxOrdersPerHour")}
                        className="input"
                        placeholder="250"
                      />
                    </Field>
                    <div className="space-y-2 sm:col-span-2">
                      <span className="label">Cold storage</span>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.hasChilledStorage}
                          onChange={set("hasChilledStorage")}
                          className="h-4 w-4 accent-blue-600"
                        />
                        Chilled storage (dairy, fresh produce)
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.hasFrozenStorage}
                          onChange={set("hasFrozenStorage")}
                          className="h-4 w-4 accent-blue-600"
                        />
                        Frozen storage (ice cream, frozen food)
                      </label>
                    </div>
                    {hoursField}
                  </div>
                </Section>
              )}

              <Section
                {...segmentProps("address")}
                title={isVendor ? "Restaurant location and address" : `Address`}
                subtitle={
                  isCenter
                    ? "Center address"
                    : isVendor
                      ? "Outlet address"
                      : isPartner
                        ? "Registered business address"
                        : "Your current address"
                }
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id="address.addressLine1"
                    label="Address line 1"
                    required
                    error={err("address.addressLine1")}
                    className="sm:col-span-2"
                  >
                    <input
                      id="address.addressLine1"
                      value={form.addressLine1}
                      onChange={set("addressLine1")}
                      className="input"
                      maxLength={200}
                    />
                  </Field>
                  <Field
                    id="address.addressLine2"
                    label="Address line 2"
                    error={err("address.addressLine2")}
                    className="sm:col-span-2"
                  >
                    <input
                      id="address.addressLine2"
                      value={form.addressLine2}
                      onChange={set("addressLine2")}
                      className="input"
                      maxLength={200}
                    />
                  </Field>
                  <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
                    <Field
                      id="address.postalCode"
                      label="PIN code"
                      required
                      error={err("address.postalCode")}
                    >
                      <input
                        id="address.postalCode"
                        value={form.postalCode}
                        onChange={(e) => {
                          const pin = cleanPin(e.target.value);
                          // City and state belong to the PIN; clear them until the new one is looked up.
                          setForm((f) =>
                            pin === f.postalCode
                              ? f
                              : { ...f, postalCode: pin, city: "", state: "" },
                          );
                        }}
                        className="input"
                        maxLength={6}
                        inputMode="numeric"
                        autoComplete="postal-code"
                        placeholder="6-digit PIN"
                      />
                      {pinHint && !err("address.postalCode") && (
                        <p
                          className={`mt-1 flex items-center gap-1 text-xs ${pinHint.tone === "ok" ? "text-green-700" : pinHint.tone === "warn" ? "text-amber-700" : "text-gray-500"}`}
                        >
                          {pinLookup.status === "loading" && (
                            <Spinner className="h-3 w-3" />
                          )}
                          {pinHint.text}
                        </p>
                      )}
                    </Field>
                    <Field
                      id="address.city"
                      label="City"
                      required
                      error={err("address.city")}
                    >
                      <input
                        id="address.city"
                        value={form.city}
                        onChange={set("city")}
                        readOnly={cityStateLocked}
                        tabIndex={cityStateLocked ? -1 : undefined}
                        placeholder={
                          cityStateLocked ? "Filled from PIN code" : undefined
                        }
                        className={`input ${cityStateLocked ? "cursor-not-allowed bg-gray-100 text-gray-700" : ""}`}
                        maxLength={100}
                      />
                    </Field>
                    <Field
                      id="address.state"
                      label="State"
                      required
                      error={err("address.state")}
                    >
                      <input
                        id="address.state"
                        value={form.state}
                        onChange={set("state")}
                        readOnly={cityStateLocked}
                        tabIndex={cityStateLocked ? -1 : undefined}
                        placeholder={
                          cityStateLocked ? "Filled from PIN code" : undefined
                        }
                        className={`input ${cityStateLocked ? "cursor-not-allowed bg-gray-100 text-gray-700" : ""}`}
                        maxLength={100}
                      />
                    </Field>
                  </div>
                  {isMerchant && (
                    <>
                      <Field
                        id="latitude"
                        label="Latitude"
                        required
                        error={err("latitude")}
                        hint="Set with your current location or the map below"
                      >
                        <input
                          id="latitude"
                          value={form.latitude}
                          readOnly
                          tabIndex={-1}
                          className="input cursor-not-allowed bg-gray-100 text-gray-700"
                          placeholder="Not pinned yet"
                        />
                      </Field>
                      <Field
                        id="longitude"
                        label="Longitude"
                        required
                        error={err("longitude")}
                      >
                        <input
                          id="longitude"
                          value={form.longitude}
                          readOnly
                          tabIndex={-1}
                          className="input cursor-not-allowed bg-gray-100 text-gray-700"
                          placeholder="Not pinned yet"
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={pinLocation}
                          disabled={locating}
                          className="btn-outline h-10 text-sm"
                        >
                          {locating ? (
                            <Spinner className="h-4 w-4" />
                          ) : (
                            <FaLocationCrosshairs />
                          )}{" "}
                          Use my current location (stand at the{" "}
                          {isCenter ? "center" : "outlet"})
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowMap((s) => !s)}
                          aria-expanded={showMap}
                          className={`btn-outline h-10 text-sm ${showMap ? "border-blue-600 text-blue-700" : ""}`}
                        >
                          <FaMapLocationDot />{" "}
                          {showMap ? "Hide map" : "Locate on map"}
                        </button>
                      </div>
                      {showMap && (!isVendor || step === 0) && (
                        <div className="sm:col-span-2">
                          <MapPicker
                            value={pinned}
                            placeLabel={isCenter ? "center" : "outlet"}
                            initialQuery={
                              [
                                form.addressLine2,
                                form.postalCode,
                                form.city,
                                form.state,
                              ]
                                .filter((x) => x?.trim())
                                .join(", ") || undefined
                            }
                            onChange={(p) => {
                              setForm((f) => ({
                                ...f,
                                latitude: String(p.latitude),
                                longitude: String(p.longitude),
                              }));
                              setErrors((e) => {
                                const next = { ...e };
                                delete next.latitude;
                                delete next.longitude;
                                return next;
                              });
                            }}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </Section>

              {isRider && (
                <Section
                  {...segmentProps("vehicle")}
                  title={`Vehicle`}
                  subtitle={
                    vehicleRequired
                      ? "Required for direct riders"
                      : "Optional - you can add it later"
                  }
                >
                  {!vehicleRequired && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.addVehicle}
                        onChange={set("addVehicle")}
                        className="h-4 w-4 accent-blue-600"
                      />
                      Add my vehicle now
                    </label>
                  )}
                  {withVehicle && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        id="vehicle.vehicleType"
                        label="Vehicle type"
                        required
                        error={err("vehicle.vehicleType")}
                      >
                        <select
                          id="vehicle.vehicleType"
                          value={form.vehicleType}
                          onChange={set("vehicleType")}
                          className="input"
                        >
                          {VEHICLE_TYPES.map((v) => (
                            <option key={v} value={v}>
                              {humanize(v)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        id="vehicle.registrationNumber"
                        label="Registration number"
                        required={motorized}
                        error={err("vehicle.registrationNumber")}
                        hint={motorized ? undefined : "Not needed for bicycles"}
                      >
                        <input
                          id="vehicle.registrationNumber"
                          value={form.registrationNumber}
                          onChange={set("registrationNumber")}
                          className="input uppercase"
                          maxLength={20}
                          placeholder="KA 01 AB 1234"
                        />
                      </Field>
                      <Field
                        id="vehicle.make"
                        label="Make"
                        error={err("vehicle.make")}
                      >
                        <input
                          id="vehicle.make"
                          value={form.make}
                          onChange={set("make")}
                          className="input"
                          maxLength={50}
                          placeholder="Honda"
                        />
                      </Field>
                      <Field
                        id="vehicle.model"
                        label="Model"
                        error={err("vehicle.model")}
                      >
                        <input
                          id="vehicle.model"
                          value={form.model}
                          onChange={set("model")}
                          className="input"
                          maxLength={50}
                          placeholder="Activa 6G"
                        />
                      </Field>
                      <Field
                        id="vehicle.color"
                        label="Colour"
                        error={err("vehicle.color")}
                      >
                        <input
                          id="vehicle.color"
                          value={form.color}
                          onChange={set("color")}
                          className="input"
                          maxLength={30}
                        />
                      </Field>
                      <Field
                        id="vehicle.insuranceExpiresOn"
                        label="Insurance valid until"
                        error={err("vehicle.insuranceExpiresOn")}
                      >
                        <input
                          id="vehicle.insuranceExpiresOn"
                          type="date"
                          value={form.insuranceExpiresOn}
                          onChange={set("insuranceExpiresOn")}
                          className="input"
                        />
                      </Field>
                    </div>
                  )}
                </Section>
              )}

              <Section
                {...segmentProps("bank")}
                title={`Bank account for payouts`}
                subtitle={
                  bankRequired
                    ? "Required for direct riders"
                    : "Optional - you can add it later"
                }
              >
                {!bankRequired && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.addBank}
                      onChange={set("addBank")}
                      className="h-4 w-4 accent-blue-600"
                    />
                    Add bank account now
                  </label>
                )}
                {withBank && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field
                      id="bankAccount.accountHolderName"
                      label="Account holder"
                      required
                      error={err("bankAccount.accountHolderName")}
                    >
                      <input
                        id="bankAccount.accountHolderName"
                        value={form.accountHolderName}
                        onChange={set("accountHolderName")}
                        className="input"
                        maxLength={100}
                      />
                    </Field>
                    <Field
                      id="bankAccount.accountNumber"
                      label="Account number"
                      required
                      error={err("bankAccount.accountNumber")}
                    >
                      <input
                        id="bankAccount.accountNumber"
                        value={form.accountNumber}
                        onChange={set("accountNumber")}
                        className="input"
                        inputMode="numeric"
                        maxLength={18}
                      />
                    </Field>
                    <Field
                      id="bankAccount.ifsc"
                      label="IFSC"
                      required
                      error={err("bankAccount.ifsc")}
                    >
                      <input
                        id="bankAccount.ifsc"
                        value={form.ifsc}
                        onChange={set("ifsc")}
                        className="input uppercase"
                        maxLength={11}
                        placeholder="HDFC0001234"
                      />
                    </Field>
                  </div>
                )}
              </Section>

              <Section
                {...segmentProps("documents")}
                title={`${isMerchant ? "Images & documents" : "Documents"}`}
                subtitle={`Optional, up to 10 documents (PDF, JPEG, PNG or WEBP, max 10 MB). ${
                  isCenter
                    ? "E.g. FSSAI licence, GST certificate, fire NOC, lease agreement."
                    : isVendor
                      ? "E.g. FSSAI licence, menu, shop licence."
                      : isPartner
                        ? "E.g. GST certificate, PAN card."
                        : "E.g. Aadhaar, driving licence, vehicle RC."
                } More can be added after sign-in.`}
              >
                <div id="images" className="space-y-2">
                  {isRider &&
                    imageUpload(
                      "PROFILE_PHOTO",
                      "Profile photo",
                      "JPEG, PNG or WEBP, max 5 MB",
                    )}
                  {isVendor &&
                    imageUpload(
                      "BUSINESS_LOGO",
                      "Outlet logo",
                      "Square image, max 5 MB",
                    )}
                  {isVendor &&
                    imageUpload(
                      "BUSINESS_IMAGE",
                      "Cover photo",
                      "Wide photo of your food or outlet, max 5 MB",
                    )}
                  {isCenter &&
                    imageUpload(
                      "BUSINESS_IMAGE",
                      "Center photo",
                      "Photo of the store front or racks, max 5 MB",
                    )}
                  {err("images") && (
                    <p className="text-xs text-red-600">{err("images")}</p>
                  )}
                </div>

                {docs.map((d, i) => (
                  <div
                    key={d.key}
                    id={`documents[${i}].fileId`}
                    className="grid gap-3 rounded-xl border border-gray-200 p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
                  >
                    <select
                      value={d.documentType}
                      onChange={(e) =>
                        updateDoc(d.key, { documentType: e.target.value })
                      }
                      className="input"
                      aria-label="Document type"
                    >
                      {documentTypes.map((t) => (
                        <option key={t} value={t}>
                          {humanize(t)}
                        </option>
                      ))}
                    </select>
                    <input
                      value={d.documentNumber}
                      onChange={(e) =>
                        updateDoc(d.key, { documentNumber: e.target.value })
                      }
                      className="input"
                      placeholder="Document number (optional)"
                      maxLength={50}
                      aria-label="Document number"
                    />
                    <input
                      type="date"
                      value={d.expiresOn}
                      onChange={(e) =>
                        updateDoc(d.key, { expiresOn: e.target.value })
                      }
                      className="input"
                      aria-label="Expires on (optional)"
                      title="Expires on (optional)"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDocs((rows) => rows.filter((r) => r.key !== d.key))
                      }
                      aria-label="Remove document"
                      className="flex h-11 items-center justify-center px-2 text-gray-400 hover:text-red-600"
                    >
                      <FaTrash />
                    </button>
                    <div className="sm:col-span-4">
                      {d.file ? (
                        <span className="flex items-center gap-2 text-sm text-green-700">
                          <FaCircleCheck /> {d.file.originalFilename}
                        </span>
                      ) : (
                        <label className="btn-outline h-9 cursor-pointer text-sm">
                          {d.uploading ? (
                            <Spinner className="h-4 w-4" />
                          ) : (
                            <FaUpload />
                          )}{" "}
                          Choose file
                          <input
                            type="file"
                            accept={UPLOAD_LIMITS.REGISTRATION_DOCUMENT.accept}
                            className="sr-only"
                            onChange={(e) => {
                              void uploadDoc(d.key, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      {(err(`documents[${i}].fileId`) ||
                        err(`documents[${i}].documentNumber`)) && (
                        <p className="mt-1 text-xs text-red-600">
                          {err(`documents[${i}].fileId`) ??
                            err(`documents[${i}].documentNumber`)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {docs.length < 10 && (
                  <button
                    type="button"
                    onClick={addDoc}
                    className="btn-outline h-9 text-sm"
                  >
                    <FaPlus /> Add document
                  </button>
                )}
              </Section>

              <Section
                {...segmentProps("submit")}
                title={isVendor ? "Partner contract" : "Review & submit"}
                subtitle="Check every part is complete, accept the terms and submit."
              >
                <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
                  {reviewRows.map((s) => {
                    const st = s.st;
                    const ok = st === "done" || st === "optional";
                    return (
                      <li key={s.key}>
                        <button
                          type="button"
                          onClick={s.go}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-gray-50"
                        >
                          <span
                            className={
                              ok
                                ? "text-green-600"
                                : st === "error"
                                  ? "text-red-600"
                                  : "text-amber-500"
                            }
                          >
                            {ok ? <FaCircleCheck /> : <FaCircleExclamation />}
                          </span>
                          <span className="flex-1 text-gray-800">{s.label}</span>
                          <span className="text-xs text-gray-500">
                            {st === "optional"
                              ? "Skipped (optional)"
                              : ok
                                ? "Complete"
                                : st === "error"
                                  ? "Fix errors"
                                  : st === "locked"
                                    ? "Verify mobile first"
                                    : "Incomplete"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <label
                  id="acceptTerms"
                  className="flex items-start gap-2 text-sm text-gray-700"
                >
                  <input
                    type="checkbox"
                    checked={form.acceptTerms}
                    onChange={set("acceptTerms")}
                    className="mt-0.5 h-4 w-4 accent-blue-600"
                  />
                  I confirm the details are correct and accept the terms and
                  conditions
                </label>
                {err("acceptTerms") && (
                  <p className="text-xs text-red-600">{err("acceptTerms")}</p>
                )}
                {formError && (
                  <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    <p>{formError}</p>
                    {unmatched.length > 0 && (
                      <ul className="mt-1 list-disc pl-5">
                        {unmatched.map(([k, m]) => (
                          <li key={k}>
                            {k}: {m}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                <button type="submit" className="btn-primary w-full">
                  {submitting && <Spinner className="h-4 w-4" />} Submit
                  registration
                </button>
                {!verification && (
                  <p className="text-center text-xs text-gray-500">
                    Verify your mobile number to fill in the form.
                  </p>
                )}
              </Section>
            </fieldset>
            {isVendor && step < VENDOR_STEPS.length - 1 && (
              <div className="flex items-center justify-between">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={() => goStep(step - 1)}
                    className="btn-outline"
                  >
                    Back
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={continueStep}
                  className="btn-primary"
                >
                  Continue
                </button>
              </div>
            )}
            {isVendor && step === VENDOR_STEPS.length - 1 && (
              <button
                type="button"
                onClick={() => goStep(step - 1)}
                className="btn-outline"
              >
                Back
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
