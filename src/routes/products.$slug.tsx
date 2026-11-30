import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  fetchProduct,
  fetchProducts,
  type Product,
  type ProductVariant,
  type ProductColorVariant,
} from "@/lib/products";
import { useCart } from "@/lib/cart";
import { isProductInStock } from "@/lib/catalog-options";
import { ProductCard } from "@/components/site/ProductCard";
import { galleryFor, penColorImages } from "@/lib/productImages";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getProductSeoContent } from "@/lib/productSeo";
import { JsonLd, Seo } from "@/lib/seo";
import {
  absoluteUrl,
  breadcrumbSchema,
  faqSchema,
  merchantReturnPolicySchema,
} from "@/lib/seoData";

export const Route = createFileRoute("/products/$slug")({ component: ProductDetail });

const COLOR_SWATCHES: Record<string, string> = {
  blue: "#4a90d9",
  black: "#1a1a1a",
  gold: "#c9a84c",
  gray: "#888",
  pink: "#f4a7b9",
  purple: "#7e22ce",
  red: "#c0392b",
  green: "#14843b",
  bronze: "#b87333",
  silver: "#bdc3c7",
};

const RELATED_PRODUCT_SLUGS: Record<string, string[]> = {
  pen: ["cartridge", "needles", "syringe"],
  cartridge: ["pen", "needles", "syringe"],
  needles: ["pen", "cartridge", "syringe"],
  syringe: ["pen", "cartridge", "needles"],
  creatine: ["hydration", "body-balm"],
  hydration: ["creatine", "body-balm"],
  "body-balm": ["creatine", "hydration"],
};

const COMPLETE_SETUP_SLUGS = ["pen", "cartridge", "needles"];

function formatStartingPrice(product: Product) {
  const prices = [
    product.price,
    ...(product.variants ?? []).map((variant) => variant.price),
    ...(product.colorVariants ?? []).map((variant) => variant.price),
  ].filter((price) => Number.isFinite(price));
  const minimum = Math.min(...prices);
  return `${new Set(prices).size > 1 ? "From " : ""}$${minimum.toFixed(2)}`;
}

function ProductDetail() {
  const { slug } = useParams({ from: "/products/$slug" });
  const nav = useNavigate();
  const add = useCart((s) => s.add);
  const fallbackProduct = null;
  const [product, setProduct] = useState<Product | null>(fallbackProduct);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [selectedColor, setSelectedColor] = useState<ProductColorVariant | null>(null);
  const [loading, setLoading] = useState(!fallbackProduct);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const nextFallback = null;
    setLoadError(false);
    setProduct(nextFallback);
    setLoading(!nextFallback);
    fetchProduct(slug)
      .then((p) => {
        if (!p) {
          nav({ to: "/products" });
          return;
        }
        setProduct(p);
        setSelectedVariant(p.variants?.find((v) => v.inStock !== false) ?? p.variants?.[0] ?? null);
        setSelectedColor(
          p.colorVariants?.find((v) => v.inStock !== false) ?? p.colorVariants?.[0] ?? null,
        );
        setLoading(false);
      })
      .catch(() => {
        setLoadError(true);
        setLoading(false);
      });
  }, [slug, nav]);

  useEffect(() => {
    if (!product) return;
    fetchProducts()
      .then((all) => {
        const priorities = RELATED_PRODUCT_SLUGS[product.slug] ?? [];
        const candidates = all.filter((candidate) => candidate.slug !== product.slug);
        const prioritized = priorities
          .map((relatedSlug) => candidates.find((candidate) => candidate.slug === relatedSlug))
          .filter((candidate): candidate is Product => Boolean(candidate));
        const remaining = candidates.filter(
          (candidate) => !prioritized.some((item) => item.slug === candidate.slug),
        );
        setRelated([...prioritized, ...remaining].slice(0, 3));
      })
      .catch(console.error);
  }, [product]);

  if (loadError)
    return (
      <div className="py-32 text-center">
        Unable to load this product. Please refresh to try again.
      </div>
    );
  if (loading || !product) {
    return <div className="py-32 text-center text-muted-foreground">Loading…</div>;
  }

  // For pen: gallery driven by selected color
  const productGallery = Array.isArray(product.gallery) ? product.gallery : [];
  const baseGallery = productGallery.length ? productGallery : galleryFor(product.slug);
  const gallery =
    product.slug === "pen" && selectedColor
      ? [
          selectedColor.image ?? penColorImages[selectedColor.value] ?? baseGallery[0],
          ...baseGallery.slice(1),
        ]
      : baseGallery;
  const colorVariants = Array.isArray(product.colorVariants) ? product.colorVariants : [];
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const benefits = Array.isArray(product.benefits) ? product.benefits : [];
  const ingredients = Array.isArray(product.ingredients) ? product.ingredients : [];
  const selectedColorImage = selectedColor
    ? (selectedColor.image ?? penColorImages[selectedColor.value] ?? gallery[0])
    : undefined;
  const selectedColorInStock =
    isProductInStock(product) &&
    selectedColor?.inStock !== false &&
    selectedVariant?.inStock !== false;
  const prefersContainedImage = product.slug === "pen";
  const seoContent = getProductSeoContent(product);

  const displayPrice = selectedColor
    ? selectedColor.price
    : selectedVariant
      ? selectedVariant.price
      : product.price;

  const cartName = selectedColor
    ? `${product.name} - ${selectedColor.label}`
    : selectedVariant
      ? `${product.name} - ${selectedVariant.label}`
      : product.name;
  const productPath = `/products/${product.slug}`;
  const primaryImage = selectedColorImage ?? gallery[activeImg] ?? gallery[0] ?? product.image;
  const completeSetupProducts = COMPLETE_SETUP_SLUGS.includes(product.slug)
    ? COMPLETE_SETUP_SLUGS.map((setupSlug) =>
        setupSlug === product.slug
          ? product
          : related.find((candidate) => candidate.slug === setupSlug),
      ).filter((candidate): candidate is Product => Boolean(candidate))
    : [];
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: [absoluteUrl(primaryImage)],
    description: seoContent.metaDescription,
    sku: product.slug,
    brand: {
      "@type": "Brand",
      name: "GXZ Health and Wellness",
    },
    category: product.category,
    offers: {
      "@type": "Offer",
      url: absoluteUrl(productPath),
      priceCurrency: "USD",
      price: displayPrice.toFixed(2),
      availability: selectedColorInStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      hasMerchantReturnPolicy: merchantReturnPolicySchema,
    },
  };

  return (
    <>
      <Seo
        title={product.name}
        description={seoContent.metaDescription}
        path={productPath}
        image={primaryImage}
        type="product"
      />
      <JsonLd
        data={[
          productSchema,
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Products", path: "/products" },
            { name: product.name, path: productPath },
          ]),
          faqSchema(seoContent.faqs),
        ]}
      />

      <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16 md:py-24">
        <Link
          to="/products"
          className="text-xs uppercase tracking-luxury text-muted-foreground hover:text-gold transition-colors"
        >
          ← All Products
        </Link>

        <div className="mt-10 grid lg:grid-cols-2 gap-16">
          {/* Gallery */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4"
          >
            <div className="relative aspect-[4/5] bg-surface-2 border border-gold/15 overflow-hidden">
              <img
                key={gallery[activeImg]}
                src={gallery[activeImg]}
                alt={product.name}
                className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
                  prefersContainedImage ? "object-contain p-6" : "object-cover"
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian/30 to-transparent" />
              {gallery.length > 1 && (
                <>
                  <button
                    onClick={() => setActiveImg((i) => (i - 1 + gallery.length) % gallery.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-obsidian/60 border border-gold/30 text-gold hover:bg-obsidian transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setActiveImg((i) => (i + 1) % gallery.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-obsidian/60 border border-gold/30 text-gold hover:bg-obsidian transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-3 flex-wrap">
                {gallery.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`relative h-20 w-20 border overflow-hidden transition-colors ${
                      activeImg === i ? "border-gold" : "border-gold/20 hover:border-gold/50"
                    }`}
                  >
                    <img
                      src={img}
                      alt=""
                      className={`h-full w-full ${prefersContainedImage ? "object-contain p-1" : "object-cover"}`}
                    />
                  </button>
                ))}
              </div>
            )}
            <p className="border-l border-gold/40 pl-4 text-xs leading-relaxed text-muted-foreground">
              Brand transition: some product photography may show our previous mark while GXZ Health
              and Wellness packaging is introduced. Product specifications are unchanged.
            </p>
          </motion.div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex flex-col"
          >
            <div className="text-xs uppercase tracking-luxury text-gold mb-4">
              {product.category}
            </div>
            <h1 className="font-display text-4xl md:text-5xl leading-[1.05]">{product.name}</h1>
            <p className="mt-3 text-lg text-foreground/70 italic font-display">{product.tagline}</p>
            <div className="mt-6 font-display text-4xl text-gold">${displayPrice.toFixed(2)}</div>
            <div className="mt-8 hairline" />
            <p className="mt-8 text-base leading-relaxed">{product.description}</p>

            <div className="mt-6 space-y-4 text-sm leading-7 text-foreground/75">
              {seoContent.overview.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            {/* Color picker — pen */}
            {colorVariants.length > 0 && (
              <div className="mt-8">
                <div className="text-xs uppercase tracking-luxury text-gold mb-3">
                  Color — <span className="text-foreground">{selectedColor?.label}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {colorVariants.map((c) => {
                    const optionImage = c.image ?? penColorImages[c.value] ?? product.image;
                    const disabled = c.inStock === false;
                    const selected = selectedColor?.value === c.value;

                    return (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        disabled={disabled}
                        onClick={() => {
                          setSelectedColor(c);
                          setActiveImg(0);
                        }}
                        className={`flex items-center gap-3 border p-2 text-left transition-all ${
                          selected
                            ? "border-gold bg-gold/10"
                            : "border-gold/20 hover:border-gold/60"
                        } ${disabled ? "cursor-not-allowed opacity-45" : ""}`}
                      >
                        <span
                          className="flex h-14 w-14 shrink-0 items-center justify-center border border-gold/15 bg-black"
                          style={{ backgroundColor: COLOR_SWATCHES[c.value] ?? undefined }}
                        >
                          <img
                            src={optionImage}
                            alt={c.label}
                            className="h-full w-full object-contain p-1"
                            loading="lazy"
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{c.label}</span>
                          <span className="mt-0.5 block text-xs text-gold">
                            ${Number(c.price).toFixed(2)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Option picker — syringe / needles / body-balm */}
            {variants.length > 0 && (
              <div className="mt-8">
                <div className="text-sm font-medium text-gold mb-3">Choose option</div>
                <div className="flex flex-wrap gap-3">
                  {variants.map((v) => (
                    <button
                      key={v.label}
                      disabled={v.inStock === false}
                      onClick={() => setSelectedVariant(v)}
                      className={`px-4 py-3 text-sm font-medium border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        selectedVariant?.label === v.label
                          ? "bg-gold text-obsidian border-gold"
                          : "border-gold/30 text-foreground/80 hover:border-gold hover:text-gold"
                      }`}
                    >
                      {v.label}
                      {v.inStock === false && <span className="block text-xs">Out of Stock</span>}
                      <span className="block text-xs font-normal mt-0.5 opacity-80">
                        ${v.price.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8">
              <div className="text-xs uppercase tracking-luxury text-gold mb-3">
                Product Highlights
              </div>
              <ul className="space-y-2">
                {benefits.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm">
                    <span className="text-gold">✓</span> {b}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <div className="text-xs uppercase tracking-luxury text-gold mb-3">Details</div>
              <div className="flex flex-wrap gap-2">
                {ingredients.map((b) => (
                  <span
                    key={b}
                    className="text-xs uppercase tracking-luxury border border-gold/30 px-3 py-1 text-foreground/80"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-10 hairline" />
            <div className="mt-8">
              <button
                onClick={() =>
                  selectedColorInStock &&
                  add({
                    ...product,
                    image: selectedColorImage ?? gallery[0] ?? product.image,
                    price: displayPrice,
                    name: cartName,
                    selectedOptionLabel: selectedColor?.label ?? selectedVariant?.label,
                  })
                }
                disabled={!selectedColorInStock}
                className="w-full py-4 bg-gold text-obsidian text-xs uppercase tracking-luxury font-semibold hover:bg-gold-light transition-all glow-gold-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedColorInStock ? "Add to Cart →" : "Out of Stock"}
              </button>
              <div className="mt-4 space-y-2 text-xs leading-5 text-muted-foreground">
                <p>
                  Eligible unused items in original packaging may be returned within 30 days.{" "}
                  <Link to="/returns" className="text-gold hover:underline">
                    Review the return policy
                  </Link>
                  .
                </p>
                {product.slug === "pen" && (
                  <>
                    <p className="text-gold">Order 5 or more reusable pens and get free shipping.</p>
                    <p>
                      Choosing a pen?{" "}
                      <Link to="/reusable-pen-difference" className="text-gold hover:underline">
                        Compare the reusable pen system
                      </Link>
                      .
                    </p>
                  </>
                )}
                {COMPLETE_SETUP_SLUGS.includes(product.slug) && (
                  <p>
                    Need the full accessory system?{" "}
                    <a href="#complete-setup" className="text-gold hover:underline">
                      Build your complete setup
                    </a>
                    .
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {completeSetupProducts.length === COMPLETE_SETUP_SLUGS.length && (
          <section
            id="complete-setup"
            className="mt-20 border border-gold/20 bg-charcoal p-6 md:p-10"
            aria-labelledby="complete-setup-title"
          >
            <div className="text-xs uppercase tracking-luxury text-gold">Complete setup</div>
            <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
              <div>
                <h2 id="complete-setup-title" className="font-display text-3xl md:text-4xl">
                  Build the full reusable pen setup
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
                  A complete setup uses a reusable pen, compatible 3mL cartridges, and single-use
                  pen needles. Choose each item separately so you can select the right pen color and
                  needle size before checkout.
                </p>
              </div>
              <Link
                to="/how-to-use"
                className="inline-flex min-h-11 items-center justify-center border border-gold/30 px-5 py-3 text-sm text-gold transition-colors hover:bg-gold hover:text-obsidian"
              >
                Review the setup guide
              </Link>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {completeSetupProducts.map((setupProduct, index) => (
                <Link
                  key={setupProduct.slug}
                  to="/products/$slug"
                  params={{ slug: setupProduct.slug }}
                  className="group flex items-center gap-4 border border-gold/15 bg-obsidian/55 p-4 transition-colors hover:border-gold/50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-gold/30 text-xs text-gold">
                    {index + 1}
                  </span>
                  <img
                    src={setupProduct.image}
                    alt=""
                    className="h-20 w-16 shrink-0 bg-surface-2 object-contain p-1"
                    loading="lazy"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm leading-5 text-foreground transition-colors group-hover:text-gold">
                      {setupProduct.name}
                    </span>
                    <span className="mt-1 block text-xs text-gold">
                      {formatStartingPrice(setupProduct)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-muted-foreground">
              Items are sold separately. Review each product page for current availability,
              compatible options, and pricing.
            </p>
          </section>
        )}

        {product.featuredVideo && (
          <section className="mt-20 border-t border-gold/10 pt-16">
            <div className="mb-6 text-xs uppercase tracking-luxury text-gold">Featured Video</div>
            <div className="aspect-video overflow-hidden border border-gold/15 bg-black">
              <video
                src={product.featuredVideo}
                autoPlay
                muted
                loop
                controls
                playsInline
                className="h-full w-full object-cover"
              />
            </div>
          </section>
        )}

        <section className="mt-20 grid gap-10 border-t border-gold/10 pt-16 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-4 text-xs uppercase tracking-luxury text-gold">
              Product Questions
            </div>
            <h2 className="font-display text-3xl md:text-4xl">
              Frequently asked <span className="text-gradient-gold italic">questions</span>
            </h2>
            <div className="mt-8 space-y-4">
              {seoContent.faqs.map((faq) => (
                <article key={faq.question} className="border border-gold/15 bg-charcoal p-5">
                  <h3 className="text-base font-medium text-foreground">{faq.question}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
                </article>
              ))}
            </div>
          </div>

          <aside className="border border-gold/15 bg-obsidian/60 p-5 md:p-6">
            <div className="text-xs uppercase tracking-luxury text-gold">Helpful next steps</div>
            <div className="mt-5 space-y-4">
              {seoContent.internalLinks.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  className="block border border-gold/10 bg-charcoal p-4 transition-colors hover:border-gold/50"
                >
                  <span className="block text-sm font-medium text-gold">{link.label}</span>
                  <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                    {link.description}
                  </span>
                </a>
              ))}
            </div>
          </aside>
        </section>

        {related.length > 0 && (
          <div className="mt-32 border-t border-gold/10 pt-16">
            <div className="text-xs uppercase tracking-luxury text-gold mb-8">
              You may also like
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {related.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
