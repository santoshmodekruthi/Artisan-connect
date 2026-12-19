import Link from "next/link";
import CraftLogo from "@/components/CraftLogo";

export default function SiteFooter() {
  return (
    <footer className="border-t border-[#E4D5C3] bg-[#2A1A10] text-[#FFF8F0]">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <CraftLogo size="sm" showText={false} />
            <span className="font-display text-xl font-bold text-white">Artisan Connect</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#E4D5C3]">
            Empowering traditional Indian artisans with ARTI — our multilingual voice-first AI marketplace supporting
            English, Telugu, and Hindi.
          </p>
          <p className="mt-3 inline-block rounded-full border border-[#F5A524]/40 bg-[#F5A524]/10 px-3 py-1 text-[11px] font-semibold text-[#F5A524]">
            Note: Pre-loaded artisan profiles and reviews are clearly labeled sample demonstration data.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#F5A524]">Marketplace</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#E4D5C3]">
            <li><Link href="/marketplace" className="hover:text-white">Explore All Products</Link></li>
            <li><Link href="/marketplace?category=handmade-bags" className="hover:text-white">Handmade Bags</Link></li>
            <li><Link href="/marketplace?category=handmade-pottery" className="hover:text-white">Handmade Pottery</Link></li>
            <li><Link href="/marketplace?category=traditional-toys" className="hover:text-white">Traditional Toys</Link></li>
            <li><Link href="/artisans" className="hover:text-white">Find Artisans Near You</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#F5A524]">Portals</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#E4D5C3]">
            <li><Link href="/register?role=customer" className="hover:text-white">Customer Registration</Link></li>
            <li><Link href="/register?role=vendor" className="hover:text-white">Become an Artisan</Link></li>
            <li><Link href="/login?role=vendor" className="hover:text-white">Vendor Login</Link></li>
            <li><Link href="/login?role=admin" className="hover:text-white">Admin Login</Link></li>
            <li><Link href="/cart" className="hover:text-white">Cart & Checkout</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-[#E4D5C3]/75">
        © {new Date().getFullYear()} Artisan Connect · Built for inclusive, voice-powered handmade commerce.
      </div>
    </footer>
  );
}
