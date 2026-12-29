import { DesignerHeader } from "@/components/layout/DesignerHeader";
import { PuzzleDesignerShell } from "@/components/PuzzleDesignerShell";
import { PRODUCT_TEMPLATES } from "@/config/products";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DesignerHeader />
      <main className="flex flex-1 flex-col">
        <PuzzleDesignerShell products={PRODUCT_TEMPLATES} />
      </main>
    </div>
  );
}
