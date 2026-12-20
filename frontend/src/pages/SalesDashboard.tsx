import { useEffect, useState } from "react";
import CorbelDashboard, { type CorbelPalette } from "@/components/ui/corbel-sales-dashboard";

const settings: { storeName: string; ownerName: string; palette: string } = {
  storeName: "HerdSense Supply Co.",
  ownerName: "Indranil",
  palette: "mono",
};

/** Opens light (Corbel's default look), then follows the page's `dark` class only when it changes. */
function usePageDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    let last = html.classList.contains("dark");
    const mo = new MutationObserver(() => {
      const now = html.classList.contains("dark");
      if (now !== last) { last = now; setDark(now); }
    });
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

const PALETTES: CorbelPalette[] = ["mono", "pastel", "ocean", "sage"];

export default function SalesDashboard(props: Partial<typeof settings> = {}) {
  const s = { ...settings, ...props };
  const dark = usePageDark();
  const palette = PALETTES.find((p) => p === s.palette) ?? "mono";
  return (
    <div className="-m-4 overflow-hidden rounded-3xl sm:-m-6 lg:-m-8">
      <CorbelDashboard
        className="lg:!h-[calc(100dvh-3rem)]"
        storeName={s.storeName}
        ownerName={s.ownerName}
        palette={palette}
        theme={dark ? "dark" : "light"}
      />
    </div>
  );
}

