import { requireRole } from "@/lib/auth";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectForm } from "../project-form";
import { createProject } from "../actions";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireRole(["owner", "manager", "super_admin"]);
  return (
    <>
      <PageHeader title="New project" />
      <Card><CardContent><ProjectForm action={createProject} defaultAgentId={env.defaultAgentId()} /></CardContent></Card>
    </>
  );
}
