import { useEffect, useMemo, useState } from "react";

import logoUrl from "@/assets/logo.png";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Link } from "@/components/AppLink";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CONTACT, SITE_TAGLINE } from "@/data/site";
import { AdminPage } from "@/routes/admin";
import { AboutPage } from "@/routes/about";
import { ClientsPage } from "@/routes/clients";
import { BlogsPage } from "@/routes/blogs";
import { ContactPage } from "@/routes/contact";
import { GalleryPage } from "@/routes/gallery";
import { HomePage } from "@/routes/index";
import { IndustriesPage } from "@/routes/industries";
import { LogoDesignPage } from "@/routes/logo-design";
import { ProductDetailPage } from "@/routes/products.$productSlug";
import { CategoryProductsPage, ServiceDetail } from "@/routes/services.$slug";
import { ServicesPage } from "@/routes/services.index";

const SHOW_COMING_SOON = true;
const COMING_SOON_TITLE = "Coming Soon - Shivrudra Graphics Pvt Ltd";
const COMING_SOON_DESCRIPTION = "Our website will be back soon.";

const STATIC_TITLES: Record<string, string> = {
  "/": "Shivrudra Graphics Pvt Ltd - Printing, Branding & LED Signage in Pune",
  "/about": "About Us - Shivrudra Graphics Pvt Ltd",
  "/services": "Our Services - Shivrudra Graphics Pvt Ltd",
  "/industries": "Industries We Serve - Shivrudra Graphics",
  "/gallery": "Gallery - Shivrudra Graphics",
  "/clients": "Our Clients - Shivrudra Graphics",
  "/blogs": "Blogs - Shivrudra Graphics",
  "/contact": "Contact Us - Shivrudra Graphics",
  "/logo-design": "Logo Design Types - Shivrudra Graphics",
};

function usePathname() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const updatePathname = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", updatePathname);
    return () => window.removeEventListener("popstate", updatePathname);
  }, []);

  return pathname.replace(/\/$/, "") || "/";
}

function setMeta(nameOrProperty: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${nameOrProperty}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(nameOrProperty, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function usePageMeta(pathname: string, showComingSoon: boolean) {
  useEffect(() => {
    if (pathname === "/shivrudra_graphics-myadmin" || pathname.startsWith("/shivrudra_graphics-myadmin/")) return;

    const title = showComingSoon
      ? COMING_SOON_TITLE
      : (STATIC_TITLES[pathname] ?? "Shivrudra Graphics Pvt Ltd");
    let description = SITE_TAGLINE;
    if (showComingSoon) description = COMING_SOON_DESCRIPTION;
    else if (pathname === "/") description = `ISO 9001:2015 Certified. ${SITE_TAGLINE} in Pune.`;

    document.title = title;
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", showComingSoon ? COMING_SOON_DESCRIPTION : SITE_TAGLINE);
    setMeta("property", "og:image", logoUrl);
    setMeta("name", "twitter:image", logoUrl);
  }, [pathname, showComingSoon]);
}

function ComingSoonPage() {
  return (
    <main className="grid min-h-svh place-items-center bg-brand-light px-5 py-12">
      <section className="w-full max-w-xl rounded-3xl border bg-white px-6 py-12 text-center shadow-soft sm:px-12 sm:py-16">
        <img src={logoUrl} alt="" className="mx-auto h-16 w-auto object-contain sm:h-20" />
        <p className="mt-5 font-display text-base font-bold text-brand-dark">
          Shivrudra Graphics Pvt Ltd
        </p>
        <h1 className="mt-6 text-gradient-brand text-5xl leading-tight font-black sm:text-7xl">
          Coming Soon
        </h1>
        <p className="mt-4 text-muted-foreground">{COMING_SOON_DESCRIPTION}</p>
        <a
          href={`mailto:${CONTACT.email}`}
          className="mt-8 inline-flex rounded-full bg-brand-maroon px-5 py-3 text-sm font-bold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-maroon"
        >
          {CONTACT.email}
        </a>
      </section>
    </main>
  );
}

function NotFoundPage() {
  return (
    <div className="container-page py-24 text-center">
      <h1 className="font-display text-7xl font-black text-brand-dark">404</h1>
      <h2 className="mt-4 font-display text-2xl font-bold">Page not found</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center rounded-full gradient-brand px-6 py-3 font-bold text-white shadow-brand"
      >
        Go home
      </Link>
    </div>
  );
}

function CurrentPage({ pathname }: { pathname: string }) {
  const segments = useMemo(() => pathname.split("/").filter(Boolean), [pathname]);

  if (pathname === "/") return <HomePage />;
  if (pathname === "/about") return <AboutPage />;
  if (pathname === "/services") return <ServicesPage />;
  if (pathname === "/industries") return <IndustriesPage />;
  if (pathname === "/gallery") return <GalleryPage />;
  if (pathname === "/clients") return <ClientsPage />;
  if (pathname === "/blogs") return <BlogsPage />;
  if (segments[0] === "blogs" && segments.length === 2) return <BlogsPage slug={decodeURIComponent(segments[1])} />;
  if (pathname === "/contact") return <ContactPage />;
  if (pathname === "/logo-design") return <LogoDesignPage />;
  if (segments[0] === "services" && segments[1] && segments[2])
    return <CategoryProductsPage serviceSlug={segments[1]} categorySlug={segments[2]} />;
  if (segments[0] === "services" && segments[1]) return <ServiceDetail slug={segments[1]} />;
  if (segments[0] === "products" && segments[1])
    return <ProductDetailPage productSlug={segments[1]} comboId={segments[2] === "combos" ? Number(segments[3]) : undefined} />;

  return <NotFoundPage />;
}

export function App() {
  const pathname = usePathname();
  const showComingSoon = SHOW_COMING_SOON && pathname === "/";
  usePageMeta(pathname, showComingSoon);

  if (showComingSoon) return <ComingSoonPage />;

  const navigate = (path: string) => {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  if (pathname === "/shivrudra_graphics-myadmin" || pathname.startsWith("/shivrudra_graphics-myadmin/")) {
    return <AdminPage pathname={pathname} navigate={navigate} />;
  }

  return (
    <>
      <Header />
      <main className="min-h-[60vh]">
        <CurrentPage pathname={pathname} />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
