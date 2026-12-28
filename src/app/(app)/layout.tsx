import { ConsoleShell } from "@/components/layout/AppSidebar";
import { PartnerProvider } from "@/hooks/usePartner";
import { SidebarProvider } from "@/hooks/useSidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PartnerProvider>
      <SidebarProvider storageKey="seva:consoleSidebar">
        <ConsoleShell>{children}</ConsoleShell>
      </SidebarProvider>
    </PartnerProvider>
  );
}
