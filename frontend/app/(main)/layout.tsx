import { Navbar } from "@/components/navbar/Navbar";
import { RightSidebar } from "@/components/sidebar/RightSidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full">
      <Navbar />
      <div className="hidden xl:block xl:flex-1 xl:ml-[275px]" />
      <main className="flex-1 xl:flex-none xl:w-[600px] md:ml-[88px] xl:ml-0 mb-14 md:mb-0 min-h-screen border-r xl:border-l border-border">
        {children}
      </main>
      <div className="hidden xl:block xl:flex-1" />
      <RightSidebar />
    </div>
  );
}
