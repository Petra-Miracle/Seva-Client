import { PartnerProvider } from "@/hooks/usePartner";
import { SidebarProvider } from "@/hooks/useSidebar";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <PartnerProvider>
      <SidebarProvider storageKey="seva:chatSidebar">{children}</SidebarProvider>
    </PartnerProvider>
  );
}
