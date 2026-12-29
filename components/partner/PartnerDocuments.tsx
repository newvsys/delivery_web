"use client";

import { PARTNER_DOCUMENT_TYPES } from "@/lib/registration";
import DocumentsManager from "../DocumentsManager";
import type { PartnerProfile } from "./types";

export default function PartnerDocuments() {
  return (
    <DocumentsManager<PartnerProfile>
      profileApi="/v1/delivery-partners/me"
      documentsApi="/v1/delivery-partners/me/documents"
      types={PARTNER_DOCUMENT_TYPES}
      pickDocuments={(p) => p.partner.documents}
      intro="Our team reviews every document. Upload a new one if a document was rejected or is about to expire."
    />
  );
}
