import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabaseServer";
import { isOwnerEmail } from "@/lib/limits";
import { ORG_SOURCE, leadStatus, type LeadPayload } from "@/lib/leads";
import SimplePageShell from "@/app/components/SimplePageShell";
import LeadList, { type Lead } from "./LeadList";

export const metadata = { title: "Leads | GhostAI", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const MAX = 500;

// Organisation enquiries, for founder accounts only. Anyone else gets the normal
// "page not found", and no lead is read before that check.
export default async function LeadsPage() {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) notFound();

  const { data, error } = await supabaseServer
    .from("leads")
    .select("id,email,created_at,payload")
    .eq("source", ORG_SOURCE)
    .order("created_at", { ascending: false })
    .limit(MAX);

  const leads: Lead[] = (data || []).map((r) => {
    const d = (r.payload || {}) as LeadPayload;
    return {
      id: r.id,
      email: r.email,
      createdAt: r.created_at,
      name: d.name || "",
      organisation: d.organisation || "",
      orgType: d.orgType || "",
      groupSize: d.groupSize || "",
      interest: d.interest || "",
      message: d.message || "",
      page: d.page || "",
      status: leadStatus(d),
      notes: d.notes || "",
      statusChangedAt: d.statusChangedAt || null,
    };
  });

  return (
    <SimplePageShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-12">
        <h1 className="text-3xl font-extrabold mb-2">Leads</h1>
        <p className="text-slate-400 mb-8">
          Enquiries from universities, coaches and organisations. Only founder accounts can see this page.
        </p>
        {error ? (
          <p role="alert" className="text-red-300">The leads couldn&apos;t be loaded. Refresh to try again.</p>
        ) : (
          <LeadList initial={leads} />
        )}
        {leads.length === MAX && <p className="mt-6 text-sm text-slate-400">Showing the newest {MAX}.</p>}
      </div>
    </SimplePageShell>
  );
}
