"use client";

import { PERSON_DOCUMENT_TYPES } from "@/lib/registration";
import type { RiderProfile } from "@/lib/rider";
import DocumentsManager from "../DocumentsManager";

export default function RiderDocuments() {
  return (
    <DocumentsManager<RiderProfile>
      profileApi="/v1/delivery-persons/me"
      documentsApi="/v1/delivery-persons/me/documents"
      types={PERSON_DOCUMENT_TYPES}
      pickDocuments={(p) => p.deliveryPerson.documents}
      intro="Keep your ID, driving licence, vehicle RC and insurance up to date. Our team reviews every document."
    />
  );
}
