import { supabaseAdmin } from "@/lib/supabase/server";
import BookingWizard from "@/components/BookingWizard";

export const revalidate = 0;

export default async function HomePage() {
  const db = supabaseAdmin();
  const { data: settings } = await db.from("settings").select("business_name").eq("id", 1).single();

  return <BookingWizard businessName={settings?.business_name ?? "Agendamento online"} />;
}
