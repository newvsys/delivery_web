"use client";

import { MERCHANT_DOCUMENT_TYPES } from "@/lib/registration";
import { VENDOR_API, type FoodVendorProfile } from "@/lib/vendor";
import DocumentsManager from "../DocumentsManager";

export default function VendorDocuments() {
  return (
    <DocumentsManager<FoodVendorProfile>
      profileApi={VENDOR_API}
      documentsApi={`${VENDOR_API}/documents`}
      types={MERCHANT_DOCUMENT_TYPES}
      pickDocuments={(p) => p.vendor.documents}
      intro="Keep your FSSAI licence and other licences current. Upload a new copy before one expires or if a document was rejected."
    />
  );
}
