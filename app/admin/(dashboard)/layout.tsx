import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import Logo from "@/components/Logo";

const NAV_ITEMS = [
  { href: "/admin", label: "Agendamentos" },
  { href: "/admin/servicos", label: "Serviços" },
  { href: "/admin/adicionais", label: "Adicionais" },
  { href: "/admin/horarios", label: "Horários" },
  { href: "/admin/configuracoes", label: "Configurações" }
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Logo variant="lc" className="h-10 w-auto shrink-0" />
          <nav className="flex gap-4 text-sm">
            {NAV_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} className="text-gold-700 hover:underline">
                {item.label}
              </Link>
            ))}
          </nav>
          <LogoutButton />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </div>
  );
}
