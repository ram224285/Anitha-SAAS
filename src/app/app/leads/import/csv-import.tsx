"use client";
import { useMemo, useState, useTransition } from "react";
import Papa from "papaparse";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { normalizeIndianMobile } from "@/lib/phone";
import { importLeads, type ImportSummary } from "../actions";

const FIELDS = ["name", "phone", "email", "source"] as const;
type Field = (typeof FIELDS)[number];

function guess(field: Field, headers: string[]) {
  const aliases: Record<Field, string[]> = {
    name: ["name", "full name", "customer name", "lead name"],
    phone: ["phone", "mobile", "phone number", "mobile number", "contact", "number"],
    email: ["email", "email id", "e-mail"],
    source: ["source", "lead source", "campaign"],
  };
  return headers.find((h) => aliases[field].includes(h.trim().toLowerCase())) ?? "";
}

export function CsvImport({ projects }: { projects: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [map, setMap] = useState<Record<Field, string>>({ name: "", phone: "", email: "", source: "" });
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [consent, setConsent] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [pending, start] = useTransition();
  const [parseError, setParseError] = useState<string | null>(null);

  function onFile(file: File | undefined) {
    setSummary(null);
    setParseError(null);
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const h = res.meta.fields ?? [];
        if (!h.length) return setParseError("Could not find a header row in this file.");
        setHeaders(h);
        setRows(res.data);
        setMap({ name: guess("name", h), phone: guess("phone", h), email: guess("email", h), source: guess("source", h) });
      },
      error: (err) => setParseError(err.message),
    });
  }

  const mapped = useMemo(
    () =>
      rows.map((r) => {
        const phoneRaw = map.phone ? r[map.phone] ?? "" : "";
        return {
          name: map.name ? r[map.name] : "",
          phone: phoneRaw,
          email: map.email ? r[map.email] : "",
          source: map.source ? r[map.source] : "",
          valid: !!normalizeIndianMobile(phoneRaw),
        };
      }),
    [rows, map],
  );
  const validCount = mapped.filter((m) => m.valid).length;
  const fileDupes = mapped.length - new Set(mapped.filter((m) => m.valid).map((m) => normalizeIndianMobile(m.phone))).size - (mapped.length - validCount);

  function doImport() {
    start(async () => {
      const res = await importLeads(
        projectId,
        mapped.map(({ name, phone, email, source }) => ({ name, phone, email, source, consent })),
        consent,
      );
      setSummary(res);
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="file">CSV file</Label>
          <Input id="file" type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} />
          <a href="/sample-leads.csv" download className="text-xs text-primary hover:underline">Download a sample CSV</a>
          {parseError && <p className="text-sm text-red-600">{parseError}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="project">Project</Label>
          <NativeSelect id="project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </div>
      </div>

      {headers.length > 0 && (
        <div className="space-y-4 rounded-xl border bg-white p-5">
          <h2 className="font-medium">Map columns</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {FIELDS.map((f) => (
              <div key={f} className="space-y-1.5">
                <Label className="capitalize">{f}{f === "phone" && " *"}</Label>
                <NativeSelect value={map[f]} onChange={(e) => setMap({ ...map, [f]: e.target.value })}>
                  <option value="">— not in file —</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </NativeSelect>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <span>{mapped.length} rows</span>
            <span className="text-emerald-700">{validCount} valid mobiles</span>
            <span className="text-rose-700">{mapped.length - validCount} invalid</span>
            {fileDupes > 0 && <span className="text-amber-700">{fileDupes} repeated in file</span>}
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader><TableRow>{FIELDS.map((f) => <TableHead key={f} className="capitalize">{f}</TableHead>)}<TableHead /></TableRow></TableHeader>
              <TableBody>
                {mapped.slice(0, 10).map((m, i) => (
                  <TableRow key={i} className={m.valid ? "" : "bg-rose-50"}>
                    <TableCell>{m.name}</TableCell>
                    <TableCell>{m.phone}</TableCell>
                    <TableCell>{m.email}</TableCell>
                    <TableCell>{m.source}</TableCell>
                    <TableCell className="text-xs">{m.valid ? "✓" : "Invalid mobile"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {mapped.length > 10 && <p className="text-xs text-muted-foreground">Showing the first 10 rows.</p>}

          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            I confirm these people agreed to be contacted by phone, including by an AI assistant.
            Without this, leads are imported but not called.
          </label>
          <Button onClick={doImport} disabled={pending || !map.phone || !validCount || !projectId}>
            {pending ? "Importing…" : `Import ${validCount} leads`}
          </Button>
        </div>
      )}

      {summary && (
        <div className="space-y-2 rounded-xl border bg-white p-5 text-sm">
          <h2 className="font-medium">Import summary</h2>
          {summary.error ? (
            <p className="text-red-600">{summary.error}</p>
          ) : (
            <ul className="space-y-1">
              <li>Rows in file: {summary.total}</li>
              <li className="text-emerald-700">Imported: {summary.created}</li>
              <li>Skipped duplicates (already in your account or repeated): {summary.duplicates}</li>
              <li>Invalid mobiles: {summary.invalid.length}{summary.invalid.length ? ` (${summary.invalid.slice(0, 5).join(", ")}${summary.invalid.length > 5 ? "…" : ""})` : ""}</li>
              <li>On suppression list (will not be called): {summary.suppressed}</li>
            </ul>
          )}
          <Link href="/app/leads" className={buttonVariants({ variant: "outline", size: "sm" })}>Go to leads</Link>
        </div>
      )}
    </div>
  );
}
