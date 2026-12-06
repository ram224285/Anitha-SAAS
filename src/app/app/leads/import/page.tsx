import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CsvImport } from "./csv-import";

export const metadata = { title: "Import leads" };

export default async function ImportPage() {
  const s = await requireRole(["owner", "manager", "super_admin"]);
  const supabase = await createClient();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("org_id", s.org.id).order("name");
  return (
    <>
      <PageHeader title="Import leads from CSV" description="Columns: name, phone, email, source. Indian mobiles only; duplicates (by phone) are skipped." />
      {projects?.length ? <CsvImport projects={projects} /> : <p className="text-muted-foreground">Create a project first.</p>}
    </>
  );
}
