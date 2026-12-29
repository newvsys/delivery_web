"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowUpRightFromSquare, FaUpload } from "react-icons/fa6";
import { apiUpload, api, errorMessage } from "@/lib/api";
import type { AdminDocument } from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { humanize, UPLOAD_LIMITS, type StoredFile } from "@/lib/registration";
import { StatusPill } from "./admin/ui";
import { PageLoader, Spinner } from "./Spinner";

const LIMIT = UPLOAD_LIMITS.REGISTRATION_DOCUMENT;

function UploadForm({ types, documentsApi, onAdded }: { types: readonly string[]; documentsApi: string; onAdded: (doc: AdminDocument) => void }) {
  const [documentType, setDocumentType] = useState<string>(types[0]);
  const [documentNumber, setDocumentNumber] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Choose a file to upload.");
      return;
    }
    if (file.size > LIMIT.maxBytes) {
      toast.error("The file is larger than 10 MB.");
      return;
    }
    if (!LIMIT.accept.split(",").includes(file.type)) {
      toast.error("Use a PDF, JPEG, PNG or WEBP file.");
      return;
    }
    setSaving(true);
    try {
      // 1) upload the file as the signed-in user, 2) attach it as a document of the account.
      const form = new FormData();
      form.append("file", file);
      const stored = await apiUpload<StoredFile>("/v1/uploads", form, { purpose: "REGISTRATION_DOCUMENT" });
      const doc = await api<AdminDocument>(documentsApi, {
        method: "POST",
        body: { documentType, documentNumber: documentNumber.trim() || undefined, expiresOn: expiresOn || undefined, fileId: stored.fileId },
      });
      toast.success("Document uploaded for review");
      onAdded(doc);
      setDocumentNumber("");
      setExpiresOn("");
      setFile(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4">
      <h2 className="font-bold text-gray-900">Upload a document</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          <span className="label">Type</span>
          <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className="input">
            {types.map((t) => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Document number</span>
          <input value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} maxLength={50} className="input" placeholder="Optional" />
        </label>
        <label className="text-sm">
          <span className="label">Valid until</span>
          <input type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} className="input" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="btn-outline h-10 cursor-pointer text-sm">
          <FaUpload /> {file ? "Change file" : "Choose file"}
          <input type="file" accept={LIMIT.accept} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <span className="text-sm text-gray-600">{file ? file.name : "PDF, JPEG, PNG or WEBP, up to 10 MB"}</span>
        <button disabled={saving || !file} className="btn-primary ml-auto h-10 text-sm">
          {saving && <Spinner className="h-4 w-4" />} Upload
        </button>
      </div>
    </form>
  );
}

/** Lists the signed-in account's documents (read from its profile) and uploads new ones for review. */
export default function DocumentsManager<P>({
  profileApi,
  documentsApi,
  types,
  pickDocuments,
  intro,
}: {
  profileApi: string;
  documentsApi: string;
  types: readonly string[];
  pickDocuments: (profile: P) => AdminDocument[] | undefined;
  intro: string;
}) {
  const [docs, setDocs] = useState<AdminDocument[] | null>(null);
  // Callers pass an inline function; keep the first one so the effect runs once.
  const [pick] = useState(() => pickDocuments);

  useEffect(() => {
    api<P>(profileApi)
      .then((p) => setDocs(pick(p) ?? []))
      .catch((e) => {
        toast.error(errorMessage(e));
        setDocs([]);
      });
  }, [profileApi, pick]);

  if (!docs) return <PageLoader />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
      <p className="text-sm text-gray-500">{intro}</p>
      <UploadForm types={types} documentsApi={documentsApi} onAdded={(d) => setDocs((list) => [d, ...(list ?? [])])} />
      <section className="card p-0">
        <h2 className="border-b border-gray-100 px-5 py-4 font-bold text-gray-900">Uploaded ({docs.length})</h2>
        {docs.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-500">No documents yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-gray-900">
                    {humanize(d.documentType)} <StatusPill status={d.status} />
                  </p>
                  <p className="text-xs text-gray-500">
                    {[d.documentNumber, d.expiresOn && `valid until ${d.expiresOn}`, d.createdAt && `uploaded ${formatDateTime(d.createdAt)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {d.rejectionReason && <p className="text-xs text-red-600">Rejected: {d.rejectionReason}</p>}
                </div>
                {d.fileUrl && (
                  <a href={d.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-blue-600 hover:underline">
                    View <FaArrowUpRightFromSquare className="h-3 w-3" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
