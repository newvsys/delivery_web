"use client";

import { MERCHANT_DOCUMENT_TYPES } from "@/lib/registration";
import { STORE_API, type FulfilmentCenterProfile } from "@/lib/store";
import DocumentsManager from "../DocumentsManager";

const TYPES = MERCHANT_DOCUMENT_TYPES.filter((t) => t !== "MENU");

export default function StoreDocuments() {
  return (
    <DocumentsManager<FulfilmentCenterProfile>
      profileApi={STORE_API}
      documentsApi={`${STORE_API}/documents`}
      types={TYPES}
      pickDocuments={(p) => p.center.documents}
      intro="Keep your FSSAI licence, GST certificate, fire NOC and lease agreement current. Our team reviews every document."
    />
  );
}
