# DESIGN.md --- Premium Editorial E-commerce Design System

> **Document purpose:** Primary visual and UX blueprint for an
> e-commerce website inspired by the supplied Page & Pine Bookshop
> screenshot.\
> **Reference category:** Books / bookstore (the screenshot itself
> visibly depicts a bookstore, regardless of the uploaded filename).\
> **Status:** Design specification derived from a single static desktop
> screenshot.\
> **Important:** This document is a design blueprint, not a claim that
> the original site's hidden interactions or responsive layouts have
> been inspected.

------------------------------------------------------------------------

## 0. Evidence, assumptions, and adaptation rules

This specification separates what is visible from what is estimated or
recommended.

-   **\[VISIBLE\]** Directly observable in the supplied 736 × 1104 px
    screenshot.
-   **\[ESTIMATED\]** Approximate values inferred visually from the
    screenshot. Treat these as starting tokens, not measured source
    values.
-   **\[INFERRED / RECOMMENDED\]** Behavior or implementation guidance
    proposed for the new website; it cannot be verified from a static
    screenshot.

The reference is a warm, premium bookstore storefront. Its visible
content includes a slim dark-green announcement strip, a light
navigation header, a split editorial hero, a service-benefit strip,
image-led category cards, a bestselling-books grid, a newsletter banner,
a second trust-benefit row, and a dark-green multi-column footer.

**Adaptation rule:** Preserve the reference's visual character---warm
editorial photography, forest-green brand anchors, ivory surfaces, serif
display typography, disciplined grids and restrained commerce
UI---without copying its brand name, exact copy, book covers, imagery,
or proprietary assets. Replace all bookstore-specific content with the
actual products, brand story and customer needs of the new store.

If the eventual product category is not books, retain the system's
layout principles but replace the literary content cues, photography,
category labels and product-specific metadata. The screenshot does not
establish the user's final brand or product category.

------------------------------------------------------------------------

# 1. Design philosophy and visual direction

## 1.1 Design concept

**Direction:** Warm editorial commerce.

The experience should feel like a carefully curated independent retail
brand rather than a generic marketplace. It combines:

1.  **Editorial storytelling:** Large serif headlines, curated imagery
    and confident section titles.
2.  **Warm minimalism:** Soft ivory backgrounds, restrained borders and
    generous whitespace.
3.  **Natural premium identity:** Deep forest green, muted warm neutrals
    and authentic lifestyle photography.
4.  **Practical commerce:** Clear category navigation, recognizable
    product cards, visible prices and accessible purchase actions.
5.  **Trust and reassurance:** Shipping, returns, secure payments and
    customer support presented in compact service strips.

## 1.2 Brand personality

The reference communicates a brand that is:

-   Thoughtful and curated.
-   Warm, calm and welcoming.
-   Knowledgeable and trustworthy.
-   Premium without feeling inaccessible.
-   Product-focused without looking crowded.

Avoid a cold enterprise aesthetic, excessive neon colors, overly rounded
app-like cards, aggressive sale banners, or decorative animation that
competes with product discovery.

## 1.3 Design principles

-   Make the product and its story the visual focus.
-   Use typography and photography to establish character.
-   Keep navigation predictable and shopping actions obvious.
-   Use green consistently for brand identity and primary actions.
-   Use warm neutrals for the main canvas.
-   Reserve dark surfaces for strong structural anchors such as the
    announcement bar and footer.
-   Maintain enough whitespace to make product information easy to scan.
-   Make the desktop composition elegant while ensuring mobile shopping
    remains efficient.

------------------------------------------------------------------------

# 2. Color system

All values below are **estimated palette recommendations** sampled
visually from the screenshot's overall appearance. They are not verified
source design tokens.

## 2.1 Core palette

  -----------------------------------------------------------------------
  Token                   Suggested HEX           Usage
  ----------------------- ----------------------- -----------------------
  `brand-forest`          `#24382D`               Announcement bar,
                                                  footer, primary buttons

  `brand-forest-deep`     `#18291F`               Deep footer details,
                                                  hover state

  `brand-sage`            `#78836B`               Secondary accents,
                                                  subtle labels

  `brand-olive`           `#A18C61`               Muted gold details,
                                                  small highlights

  `surface-ivory`         `#F7F4EE`               Main page background

  `surface-warm`          `#EFE8DE`               Alternate sections and
                                                  warm panels

  `surface-white`         `#FFFFFF`               Cards, forms and
                                                  service strip

  `surface-sand`          `#E5D9C9`               Soft image-adjacent
                                                  backgrounds

  `text-primary`          `#20251F`               Main headings and body
                                                  copy

  `text-secondary`        `#66645C`               Supporting descriptions

  `text-muted`            `#89857B`               Metadata and subtle
                                                  labels

  `border-soft`           `#E5E0D7`               Dividers, card outlines
                                                  and input borders

  `accent-gold`           `#B79A62`               Small decorative
                                                  accents and selected
                                                  highlights

  `status-success`        `#426A4E`               Success feedback

  `status-error`          `#A7473E`               Error feedback
  -----------------------------------------------------------------------

## 2.2 Color proportions

**\[ESTIMATED / RECOMMENDED\]**

-   55--65% warm ivory and light neutral surfaces.
-   15--20% product and lifestyle photography.
-   10--15% forest-green structural surfaces and buttons.
-   5--10% text, borders and small accent details.

The proportions are visual guidance, not strict pixel measurements.

## 2.3 Color usage rules

-   Use `brand-forest` for the top announcement strip, footer and
    primary CTA.
-   Use `surface-ivory` as the default page canvas.
-   Use `surface-white` for service-benefit strips and product surfaces
    where separation is needed.
-   Use `text-primary` for headings and high-priority information.
-   Use `text-secondary` for descriptions and supporting labels.
-   Use `accent-gold` sparingly; it should not become a second dominant
    brand color.
-   Do not place small low-contrast text over busy photography without a
    sufficiently dark or light overlay.
-   Do not use color alone to communicate errors, success, availability
    or selected states.

## 2.4 Contrast and accessibility

Validate final text/background pairs against WCAG 2.2 AA: generally
4.5:1 for normal text and 3:1 for large text. The estimated palette must
be contrast-tested before release. Adjust foreground colors when
necessary without changing the overall warm-green identity.

------------------------------------------------------------------------

# 3. Typography system

## 3.1 Typography direction

**\[VISIBLE\]** The reference uses a high-contrast editorial serif for
major headlines and a compact sans-serif style for navigation, utility
labels, descriptions and product metadata.

**\[INFERRED\]** The exact fonts cannot be identified reliably from this
screenshot.

## 3.2 Recommended font pairing

Preferred starting pair:

-   **Display / headings:** `Cormorant Garamond` or `Playfair Display`.
-   **Body / interface:** `DM Sans` or `Inter`.

Alternative pairings:

-   `Lora` + `Manrope` for a softer editorial tone.
-   `Fraunces` + `DM Sans` for a more expressive independent brand.
-   `Libre Baskerville` + `Inter` for a traditional publishing feel.

Use no more than two main font families unless a strong brand reason
exists.

## 3.3 Type scale

These are recommended starting sizes, not measurements extracted from
the image.

  -------------------------------------------------------------------------
  Role                Desktop estimate      Mobile estimate Weight /
                                                            line-height
  --------------- -------------------- -------------------- ---------------
  Hero heading               48--60 px            36--44 px Serif 600 /
                                                            1.0--1.12

  Page heading               34--42 px            29--34 px Serif 600 / 1.1

  Section heading            28--34 px            25--30 px Serif 600 /
                                                            1.15

  Card title                 15--18 px            15--17 px Sans or serif
                                                            600 / 1.3

  Body                       15--17 px            14--16 px Sans 400 /
                                                            1.5--1.65

  Navigation                 11--13 px            14--16 px Sans 600 / 1.2

  Product                    11--13 px            12--13 px Sans 400--500 /
  metadata                                                  1.35

  Eyebrow label               9--11 px            10--11 px Sans 600,
                                                            uppercase,
                                                            slight tracking

  Utility text               10--12 px            11--12 px Sans 400--500 /
                                                            1.3
  -------------------------------------------------------------------------

## 3.4 Typography rules

-   Use serif type for hero and section headings to create editorial
    character.
-   Use sans-serif type for navigation, buttons, forms, prices and
    product metadata.
-   Keep long-form body copy comfortable to read; avoid tiny text.
-   Use uppercase only for short eyebrow labels and compact navigation.
-   Use moderate letter spacing for uppercase labels, not for
    paragraphs.
-   Avoid using several decorative typefaces together.
-   Keep headings short enough to preserve the intended line breaks.
-   Use fluid sizing where appropriate, but preserve readable minimum
    sizes on mobile.

------------------------------------------------------------------------

# 4. Spacing and layout system

All dimensions are **estimated recommendations** based on the
screenshot's proportions.

## 4.1 Spacing scale

Use a consistent 4 px base rhythm.

  Token          Value Typical use
  ------------ ------- -----------------------------------------
  `space-1`       4 px Icon/text micro gap
  `space-2`       8 px Compact internal spacing
  `space-3`      12 px Metadata and small controls
  `space-4`      16 px Standard component gap
  `space-5`      20 px Card padding / small section gap
  `space-6`      24 px Standard section spacing
  `space-8`      32 px Larger component spacing
  `space-10`     40 px Section separation
  `space-12`     48 px Large section separation
  `space-16`     64 px Major desktop section spacing
  `space-20`     80 px Hero and large editorial breathing room

## 4.2 Container and grid

**\[ESTIMATED\]**

-   Maximum content width: 1280--1360 px.
-   Desktop side gutters: 48--64 px at wide viewport sizes.
-   Tablet side gutters: 28--36 px.
-   Mobile side gutters: 16--20 px.
-   Desktop product grid: 5--6 columns depending on available width.
-   Tablet product grid: 3 columns.
-   Mobile product grid: 2 columns.
-   Desktop category grid: 6 columns in the reference.
-   Tablet category grid: 3 columns.
-   Mobile category grid: 2 columns or a horizontally scrollable row
    where appropriate.

Use a consistent page container. Align section headings, grids, banners
and footer content to the same main content edges.

## 4.3 Section rhythm

-   Use clear vertical separation between major content groups.
-   Avoid adding a visible card background to every section.
-   Let the warm page background unify the page.
-   Use white surfaces selectively for trust strips, forms and product
    surfaces.
-   Keep the newsletter banner visually distinct through its image and
    dark overlay or deep-green treatment.

------------------------------------------------------------------------

# 5. Page structure and section layouts

## 5.1 Homepage sequence

The reference's visible section order should guide the homepage:

1.  Announcement bar.
2.  Main header and navigation.
3.  Editorial hero.
4.  Service-benefit strip.
5.  Browse-by-category section.
6.  Bestseller / featured-product section.
7.  Newsletter banner.
8.  Secondary trust-benefit row.
9.  Footer.

This sequence is **visible in the screenshot**. The exact scroll
behavior and section transitions are not visible.

## 5.2 Announcement bar

-   Full-width forest-green strip.
-   Compact height, approximately 24--30 px on desktop
    **\[ESTIMATED\]**.
-   Small utility icon and short announcement at the left.
-   Brand message or campaign statement near the center.
-   Support, language or utility controls at the right.
-   Small high-contrast text.
-   Keep messages concise.
-   On mobile, prioritize one announcement and move secondary utilities
    into the menu or account area.

## 5.3 Main header

-   Warm ivory or off-white background.
-   Brand logo at left.
-   Primary navigation centered or positioned between logo and utility
    controls.
-   Search, account and cart icons at right.
-   Header content vertically centered.
-   Desktop height approximately 54--66 px **\[ESTIMATED\]**.
-   Use thin separators or subtle shadow only if needed.
-   The active navigation item can use a short underline or other
    restrained indicator.

## 5.4 Hero section

**\[VISIBLE\]** The reference uses a two-part editorial hero: text and
CTAs on the left, a large lifestyle/product photograph on the right.

Recommended behavior and composition:

-   Desktop: approximately 42--48% text area and 52--58% image area.
-   Use a large serif headline with a deliberate two-line composition.
-   Place a short eyebrow label above the headline.
-   Add a concise supporting sentence.
-   Provide one strong primary CTA and one quieter secondary CTA.
-   Add a small social-proof element or brand reassurance below the
    actions if relevant.
-   Use a high-quality lifestyle photograph with the main product
    clearly visible.
-   Allow the image to extend to the right edge of its content region.
-   Use a subtle warm overlay only if needed to blend image and text
    area.
-   A small campaign badge may overlap the image, but should not obscure
    the product.

**\[ESTIMATED\]** Desktop hero height may be around 340--430 px
depending on viewport and image crop. Do not force this height on
smaller screens.

Mobile recommendation:

-   Stack text and image vertically.
-   Keep the headline and primary CTA near the top.
-   Use a wide image with a carefully chosen crop.
-   Avoid placing essential copy over a busy image.
-   Keep CTA buttons comfortably tappable.

## 5.5 Service-benefit strip

**\[VISIBLE\]** A white horizontal strip with four benefit groups
appears immediately after the hero. Each group includes a line icon,
short title and compact supporting text.

Recommended benefit categories:

-   Shipping / delivery.
-   Easy returns.
-   Secure payment.
-   Exclusive offers or customer support.

Design:

-   White or near-white surface.
-   Thin separators between items on desktop.
-   Simple outline icons.
-   Small bold title and smaller supporting line.
-   Subtle shadow or border to separate it from the background.
-   Desktop: four evenly distributed items.
-   Mobile: convert to a two-column grid or horizontally scrollable
    benefits row; never compress text to unreadable sizes.

Only advertise benefits the actual store can honor.

## 5.6 Category browsing section

**\[VISIBLE\]** A small eyebrow label and serif section title sit above
six image-led category cards.

Card design:

-   Consistent image dimensions and crop.
-   Dark overlay to keep white labels legible.
-   Centered outline icon or simple category symbol.
-   Category title in compact bold text.
-   Optional one-line descriptive caption.
-   Moderate corner radius, approximately 5--9 px **\[ESTIMATED\]**.
-   Image-led rather than heavily bordered.
-   Clear hover/focus state.

Responsive behavior:

-   Desktop: six columns when width permits.
-   Tablet: three columns.
-   Mobile: two columns or a horizontal category carousel.
-   Keep category labels visible without relying on hover.

## 5.7 Bestselling / featured products

**\[VISIBLE\]** A section heading and right-aligned view-all link
precede a six-column desktop product row.

Product card content:

1.  Product image.
2.  Product title.
3.  Author / maker / brand or short descriptor.
4.  Rating and review count when available.
5.  Price.
6.  Optional sale price or product badge.
7.  Wishlist or save action.

Design rules:

-   Use consistent image frames.
-   Preserve natural product proportions where possible.
-   Use neutral or warm image backgrounds.
-   Avoid heavy card shadows.
-   Keep title and metadata aligned.
-   Use a clear price hierarchy.
-   Make the entire product image/title area navigable to product
    details.
-   Keep secondary actions accessible and separately labeled.
-   Do not show fabricated ratings, reviews, stock levels or discounts.

For books, portrait covers are appropriate. For other categories, select
image ratios that suit the actual product.

## 5.8 Newsletter banner

**\[VISIBLE\]** A wide lifestyle photograph forms the background of a
banner. Text and an email field are grouped on the left.

Recommended structure:

-   Wide horizontal image.
-   Dark green or black translucent overlay behind text if needed.
-   Short eyebrow label.
-   Serif heading.
-   One or two lines of explanatory copy.
-   Email input and subscribe button.
-   Clear consent and privacy information where legally required.
-   Success and error feedback after submission.

The banner should be visually rich but the form must remain readable and
usable.

## 5.9 Secondary trust row

**\[VISIBLE\]** A row of four small icon-and-text statements appears
between the newsletter and footer.

Use it for genuine brand promises, such as curated products, quality
assurance, customer care or community. Avoid repeating exactly the same
benefits if they already appear above unless the repetition has a clear
purpose.

## 5.10 Footer

**\[VISIBLE\]** The reference ends with a full-width deep forest-green
footer divided into multiple columns.

Recommended columns:

-   Brand mark and short brand statement.
-   Shop / product links.
-   Help and customer support.
-   About / company links.
-   Newsletter signup or social links.
-   Payment marks where applicable.

Footer rules:

-   Use light text with adequate contrast.
-   Keep headings visually distinct from links.
-   Provide clear focus states.
-   Include legal, privacy, terms and copyright information.
-   On mobile, stack columns or use accessible disclosure accordions.
-   Do not use payment logos for payment methods the store does not
    support.

------------------------------------------------------------------------

# 6. Navigation and header design

## 6.1 Desktop navigation

The screenshot shows a horizontal menu with links for home, books,
categories, bestsellers, new arrivals, authors and about us, followed by
search, account and cart controls.

Adapt the labels to the actual store.

Recommended behavior **\[INFERRED\]**:

-   Logo returns to homepage.
-   Navigation links open their relevant collection or page.
-   Category navigation may use a dropdown or mega-menu when there are
    many categories.
-   Search opens a clear search field or search panel.
-   Account opens sign-in/account experience.
-   Cart opens the cart page or an accessible side drawer.
-   Cart quantity badge updates after cart changes.
-   Header remains stable while scrolling; sticky behavior is optional
    and should be tested.

## 6.2 Dropdown / mega-menu

If needed:

-   Use a white or ivory panel.
-   Organize links by clear category groups.
-   Keep labels concise.
-   Include imagery only when it improves category discovery.
-   Support keyboard focus and Escape-to-close.
-   Do not make hover the only way to open a menu.

## 6.3 Search

Search should support:

-   Clear input label.
-   Search suggestions where useful.
-   Empty state.
-   No-results state.
-   Keyboard navigation.
-   Visible clear and close controls.
-   Product results that remain understandable to assistive technology.

## 6.4 Cart and account

-   Use familiar, recognizable icons.
-   Provide accessible names, not icon-only unlabeled controls.
-   Keep cart count legible.
-   Preserve cart contents across navigation and sessions where
    appropriate.
-   Explain account-related errors and next steps clearly.

------------------------------------------------------------------------

# 7. Product cards and product display system

## 7.1 Product card structure

Recommended order:

1.  Image frame.
2.  Optional status badge.
3.  Product title.
4.  Product creator / brand / variant information.
5.  Rating and review count, only when genuine.
6.  Price and optional comparison price.
7.  Optional quick action.

## 7.2 Card appearance

-   Background: transparent or `surface-white`.
-   Border: none or `border-soft`.
-   Corner radius: 4--8 px **\[ESTIMATED\]**.
-   Shadow: none at rest or extremely subtle.
-   Image ratio: category-specific.
-   Gap between image and title: 8--12 px.
-   Card spacing: consistent across grid.
-   Product image must remain the most prominent card element.

## 7.3 Product image ratios

Suggested starting ratios:

  Product type          Suggested ratio
  --------------------- ------------------------------------
  Books / packaging     2:3 or 3:4
  Fashion               3:4 or 4:5
  Beauty / skincare     1:1 or 4:5
  Electronics           1:1
  Furniture             4:3 or 1:1
  General merchandise   Choose based on product silhouette

Do not stretch images. Use intentional `contain` treatment for products
that need their full shape visible and `cover` for lifestyle imagery.

## 7.4 Product detail page recommendation

The screenshot does not show a product detail page. The following is an
inferred design recommendation:

-   Breadcrumb navigation.
-   Large product gallery.
-   Product title and brand/creator.
-   Price and availability.
-   Variant selectors where relevant.
-   Quantity selector.
-   Primary add-to-cart action.
-   Delivery / returns information.
-   Product description and specifications.
-   Ratings and reviews, if genuine.
-   Related or recommended products.

Keep the purchase action prominent without hiding important product
information.

------------------------------------------------------------------------

# 8. Buttons, badges, icons and UI components

## 8.1 Button hierarchy

**Primary button** - Forest-green background. - Ivory/white text. -
Medium or semibold sans-serif. - Approximate height: 42--48 px desktop;
at least 44 px mobile target. - Small-to-moderate radius: 3--6 px
**\[ESTIMATED\]**. - Optional trailing arrow icon. - Hover: slightly
darker green. - Focus: clearly visible outline.

**Secondary button** - Transparent or warm-surface background. - Thin
forest-green or neutral border. - Dark text. - Same height as primary
button when paired. - Hover: subtle warm or green-tinted background.

**Text link** - Minimal styling. - Underline or clear hover/focus
indicator. - Used for "View all" and secondary navigation.

## 8.2 Badges

Use compact badges for meaningful states only:

-   New arrival.
-   Bestseller.
-   Limited offer.
-   Out of stock.
-   Sale.

Use a muted palette and avoid placing multiple badges on a single
product unless necessary. Badge text must remain legible.

## 8.3 Icons

-   Use a consistent outline icon family.
-   Prefer simple, recognizable symbols.
-   Recommended stroke width: approximately 1.5--2 px **\[ESTIMATED\]**.
-   Common icon size: 16--22 px for utility controls; 24--30 px for
    benefit illustrations.
-   Keep icon alignment consistent with adjacent text.
-   Provide accessible labels for icon-only buttons.
-   Avoid mixing filled, outlined and decorative icon styles without a
    clear system.

## 8.4 Form controls

-   Use warm-white or white surfaces.
-   Provide visible labels.
-   Use a soft neutral border.
-   Make focus state obvious.
-   Keep error text close to the relevant field.
-   Do not rely on placeholder text as the only label.
-   Provide clear disabled, loading, success and error states.

------------------------------------------------------------------------

# 9. Backgrounds, gradients, shadows, glass effects and depth

## 9.1 Background treatment

**\[VISIBLE\]** The main background is a warm off-white / ivory rather
than pure white. White is used selectively for elevated strips and
surfaces.

Recommended treatment:

-   Main canvas: `surface-ivory`.
-   Alternate section: `surface-warm`.
-   Cards/forms: `surface-white`.
-   Structural dark areas: `brand-forest`.

## 9.2 Gradients

The screenshot does not clearly establish a decorative gradient system.

Recommendation:

-   Avoid strong colorful gradients.
-   Use only subtle warm tonal transitions when they support image
    blending or section separation.
-   Ensure text contrast remains sufficient.

## 9.3 Shadows and depth

The service-benefit strip appears slightly elevated against the
background.

**\[ESTIMATED\]** Use a restrained shadow such as a low-opacity, broad
soft shadow rather than a dark hard edge. Product cards should remain
mostly flat.

Suggested depth levels:

-   Level 0: no shadow for page sections.
-   Level 1: subtle shadow for trust strip or floating controls.
-   Level 2: menu, dropdown or cart drawer.
-   Level 3: modal overlay.

## 9.4 Glassmorphism and glow

No strong glassmorphism or neon glow is visibly established in the
screenshot. Do not introduce these as core visual effects. The reference
is grounded in warm editorial minimalism, not futuristic UI.

------------------------------------------------------------------------

# 10. Animation and interaction specifications

A static screenshot cannot confirm any original animations. All items in
this section are **inferred recommendations** for the new
implementation.

## 10.1 Motion principles

-   Motion should feel calm, deliberate and polished.
-   Keep product browsing fast.
-   Avoid animation that delays access to content.
-   Respect reduced-motion preferences.
-   Do not animate every element.
-   Never make essential information available only through animation or
    hover.

## 10.2 Recommended interactions

  ------------------------------------------------------------------------
  Element               Recommended behavior            Suggested duration
  --------------------- --------------------- ----------------------------
  Primary button        Slight darkening /                     150--200 ms
                        subtle lift           

  Product card          Gentle image scale or                  180--250 ms
                        secondary image       
                        reveal                

  Category card         Subtle image zoom and                  200--300 ms
                        overlay change        

  Navigation dropdown   Fade and small                         150--220 ms
                        vertical movement     

  Cart feedback         Brief confirmation /                   200--300 ms
                        drawer transition     

  Search panel          Smooth reveal and                      180--250 ms
                        focus                 

  Newsletter submit     Loading, success or                    State-based
                        error feedback        

  Scroll reveal         Small opacity and                      300--500 ms
                        vertical transition   
  ------------------------------------------------------------------------

Durations are recommended starting values, not observed reference
measurements.

## 10.3 Hover and focus behavior

-   Buttons: color shift and optional slight elevation.
-   Product cards: image treatment changes subtly; title may underline
    or darken.
-   Category cards: image zoom and overlay adjustment.
-   Navigation: underline or text-color change.
-   Icons: small color or opacity change.
-   Keyboard focus: visible outline with sufficient contrast.

Every hover interaction must have an equivalent focus or
touch-accessible behavior.

## 10.4 Loading and empty states

Specify polished states for:

-   Product image loading.
-   Product grid loading.
-   Empty search results.
-   Empty cart.
-   Out-of-stock product.
-   Failed newsletter submission.
-   Network or payment failure.
-   Successful add-to-cart.

Do not use decorative motion as a substitute for useful status
information.

------------------------------------------------------------------------

# 11. Responsive design rules and breakpoints

The screenshot is a narrow portrait image showing a scaled desktop-style
page. It does not provide verified tablet or mobile layouts. The
following breakpoints and behaviors are **recommended implementation
targets**, not observed source behavior.

## 11.1 Breakpoints

  ------------------------------------------------------------------------
  Name                               Suggested width Layout guidance
  --------------------- ---------------------------- ---------------------
  Small mobile                          Below 480 px Single-column
                                                     content; two-column
                                                     product grid where
                                                     practical

  Mobile / large mobile                  480--767 px Compact header;
                                                     two-column products

  Tablet                                768--1023 px Reduced navigation;
                                                     2--3 product columns

  Desktop                              1024--1279 px Full navigation; 4--5
                                                     product columns

  Wide desktop                     1280 px and above Full editorial
                                                     layout; 5--6 product
                                                     columns
  ------------------------------------------------------------------------

Use content-driven breakpoints where possible. These are initial
responsive targets, not rigid device categories.

## 11.2 Desktop

-   Full horizontal navigation.
-   Split hero composition.
-   Four-item benefit strip.
-   Six-column category/product rows when space allows.
-   Multi-column footer.
-   Generous content gutters.

## 11.3 Tablet

-   Reduce navigation spacing.
-   Consider moving less important links into a menu.
-   Hero may become narrower or stacked.
-   Reduce category/product columns.
-   Keep CTA controls large enough.
-   Avoid text wrapping into awkward short lines.

## 11.4 Mobile-specific UX

-   Use a compact header with logo, menu, search and cart.
-   Move secondary navigation into a menu drawer.
-   Keep the cart easy to reach.
-   Stack hero text and image.
-   Make the primary CTA full-width or comfortably sized.
-   Use two product columns if cards remain readable.
-   Use horizontally scrollable category cards only when the affordance
    is clear.
-   Avoid tiny product metadata.
-   Use touch targets of at least 44 × 44 CSS px where practical.
-   Keep forms full-width.
-   Use a simple stacked footer or accessible accordions.
-   Prevent horizontal overflow.
-   Ensure sticky UI does not cover content or focused controls.

------------------------------------------------------------------------

# 12. Image and asset guidelines

## 12.1 Photography direction

The reference relies heavily on warm, natural lifestyle photography.

Recommended characteristics:

-   Soft natural lighting.
-   Warm highlights and gentle shadows.
-   Neutral, earthy backgrounds.
-   Carefully composed product groupings.
-   Authentic textures and materials.
-   Clear focal point.
-   Consistent color grading.
-   Editorial art direction rather than generic stock imagery.

## 12.2 Asset categories

Prepare assets for:

-   Brand logo and alternate logo.
-   Hero image.
-   Category thumbnails.
-   Product images.
-   Newsletter / campaign banner.
-   Editorial or brand-story imagery.
-   Small decorative marks, if genuinely needed.
-   Social and payment logos where applicable.

## 12.3 Image quality and treatment

-   Use high-resolution source assets.
-   Use modern image formats such as WebP or AVIF where supported.
-   Provide responsive image sizes.
-   Set width and height or aspect ratio to reduce layout shift.
-   Use descriptive alt text for meaningful images.
-   Use empty alt text for purely decorative images.
-   Maintain consistent image treatment across the product grid.
-   Do not reuse the reference screenshot's product photographs or
    book-cover assets as the new store's assets.

## 12.4 Image overlays

Category cards may use a dark overlay to improve white-text readability.
Lifestyle banners may use a localized overlay behind text. Avoid
darkening product photography so much that product details disappear.

------------------------------------------------------------------------

# 13. Component design specifications

The following component inventory should be treated as the reusable
design system.

  -----------------------------------------------------------------------
  Component               Main variants / states  Design notes
  ----------------------- ----------------------- -----------------------
  AnnouncementBar         Default, campaign,      Deep green, compact
                          dismissible             utility text

  SiteHeader              Desktop, mobile, sticky Ivory surface, logo,
                          optional                nav and utilities

  MainNavigation          Default, active,        Compact uppercase
                          dropdown                labels

  MobileMenu              Closed, open            Accessible drawer or
                                                  full panel

  SearchControl           Idle, focused, results, Clear label and
                          empty                   keyboard support

  AccountControl          Signed out, signed in   Recognizable account
                                                  action

  CartControl             Empty, count badge,     Visible quantity
                          updated                 indicator

  HeroSection             Split desktop, stacked  Serif headline and
                          mobile                  lifestyle image

  EyebrowLabel            Default                 Small uppercase
                                                  sans-serif

  Button                  Primary, secondary,     Consistent height and
                          text, disabled, loading focus

  BenefitStrip            Four-column,            Outline icon and
                          two-column, scrollable  concise copy

  CategoryCard            Default, hover, focus   Image-led, dark overlay

  ProductGrid             Desktop, tablet, mobile Responsive columns

  ProductCard             Default, hover, sale,   Image, metadata, price,
                          new, unavailable        actions

  RatingDisplay           Rated, unrated          Genuine data only

  PriceDisplay            Regular, sale           Clear price hierarchy

  NewsletterBanner        Default, loading,       Lifestyle background
                          success, error          and form

  TrustItem               Default                 Small icon and concise
                                                  statement

  Footer                  Desktop columns, mobile Forest-green background
                          stacked                 

  FormField               Default, focus, error,  Visible label and
                          disabled                validation

  EmptyState              Search, cart,           Helpful message and
                          collection              next action

  Toast / Feedback        Success, error, info    Brief, accessible
                                                  status feedback
  -----------------------------------------------------------------------

## 13.1 Component consistency

-   Reuse the same button heights and typography.
-   Reuse card image ratios within each product category.
-   Align icon stroke and size.
-   Keep border radii restrained and consistent.
-   Use the same spacing rhythm across sections.
-   Maintain predictable focus and disabled states.
-   Avoid one-off visual styles unless they have a clear purpose.

------------------------------------------------------------------------

# 14. Accessibility and usability guidelines

The premium visual treatment must not compromise usability.

## 14.1 Accessibility requirements

-   Aim for WCAG 2.2 AA.
-   Use semantic page landmarks and heading hierarchy.
-   Provide keyboard access to all interactive elements.
-   Show visible focus indicators.
-   Use descriptive accessible names for icon buttons.
-   Maintain sufficient color contrast.
-   Do not use color alone to communicate status.
-   Provide useful alternative text for meaningful images.
-   Label all form fields.
-   Associate validation errors with their fields.
-   Ensure dialogs and drawers manage focus correctly.
-   Support Escape to close appropriate overlays.
-   Respect `prefers-reduced-motion`.
-   Ensure text can be resized without loss of content or function.

## 14.2 Shopping usability

-   Keep category names understandable.
-   Make search discoverable.
-   Keep prices easy to locate.
-   Display product variants clearly.
-   Explain shipping and returns before checkout.
-   Provide clear cart quantity and removal controls.
-   Make the checkout process understandable.
-   Preserve entered information when validation fails.
-   Never create misleading urgency or false stock indicators.

## 14.3 Performance and usability

-   Optimize image sizes.
-   Avoid unnecessary large animation libraries or effects.
-   Lazy-load below-the-fold imagery.
-   Prioritize the hero image appropriately.
-   Prevent layout shift.
-   Keep mobile interactions responsive.
-   Test on slower networks and lower-powered devices.

------------------------------------------------------------------------

# 15. Frontend implementation recommendations

These are architecture recommendations for the future implementation
phase, not website code.

## 15.1 Design tokens

Maintain a centralized source of truth for:

-   Brand and semantic colors.
-   Typography families and type scale.
-   Spacing scale.
-   Container widths.
-   Breakpoints.
-   Border radii.
-   Shadows.
-   Motion durations and easing.
-   Layering / z-index conventions.

Avoid hardcoding unrelated values in individual components.

## 15.2 Component architecture

Organize the future interface around reusable components rather than
duplicating styles across pages.

Suggested conceptual groups:

-   **Layout:** PageContainer, Section, Header, Footer.
-   **Navigation:** AnnouncementBar, DesktopNav, MobileMenu, Search.
-   **Commerce:** ProductCard, ProductGrid, Price, Rating, CartControl.
-   **Content:** Hero, CategoryCard, BenefitStrip, NewsletterBanner.
-   **Feedback:** Toast, EmptyState, LoadingState, FormError.

## 15.3 Responsive implementation

-   Use CSS Grid for category and product collections.
-   Use Flexbox for navigation, button groups and benefit rows.
-   Use fluid widths and max-width containers.
-   Use responsive image sources.
-   Avoid fixed heights for text-heavy sections.
-   Test at intermediate widths, not only standard device presets.

## 15.4 Motion implementation

-   Prefer CSS transitions for simple hover/focus states.
-   Use an animation library only when complex sequencing or scroll
    interaction genuinely requires it.
-   Avoid scroll-jacking.
-   Ensure animations do not block clicks or navigation.
-   Provide reduced-motion alternatives.

## 15.5 Data and content integrity

-   Product names, prices, ratings, inventory and promotional labels
    must come from real store data.
-   Do not hardcode fake reviews or shipping promises.
-   Product image fallbacks must preserve layout.
-   Empty and unavailable states must be designed intentionally.

------------------------------------------------------------------------

# 16. Design quality checklist

Use this checklist during design review and implementation QA.

## Visual identity

-   [ ] Warm editorial visual direction is consistent.
-   [ ] Forest green is used as a deliberate brand anchor.
-   [ ] Ivory and warm neutral surfaces are consistent.
-   [ ] Display serif and interface sans-serif are used appropriately.
-   [ ] Photography has consistent lighting and color treatment.
-   [ ] Decorative effects do not overwhelm products.

## Layout

-   [ ] Main content aligns to a consistent container.
-   [ ] Section spacing follows the spacing system.
-   [ ] Hero hierarchy is clear.
-   [ ] Category cards have consistent dimensions.
-   [ ] Product grids align correctly.
-   [ ] Newsletter and footer are visually distinct.

## Commerce UX

-   [ ] Search is easy to find.
-   [ ] Category navigation is understandable.
-   [ ] Product titles and prices are readable.
-   [ ] Add-to-cart actions are obvious.
-   [ ] Cart feedback is clear.
-   [ ] Shipping and returns information is accessible.
-   [ ] Forms provide validation and success feedback.

## Responsive behavior

-   [ ] Header works on mobile.
-   [ ] Hero stacks without losing hierarchy.
-   [ ] Product grid works at narrow widths.
-   [ ] Category browsing remains usable.
-   [ ] Footer is readable and navigable.
-   [ ] No horizontal overflow exists.
-   [ ] Touch targets are sufficiently large.

## Accessibility

-   [ ] Keyboard navigation works.
-   [ ] Focus states are visible.
-   [ ] Text contrast is adequate.
-   [ ] Images have appropriate alternative text.
-   [ ] Forms have labels and useful errors.
-   [ ] Reduced-motion preferences are respected.
-   [ ] Screen-reader names exist for icon controls.

## Performance

-   [ ] Images are optimized.
-   [ ] Below-the-fold imagery is lazy-loaded.
-   [ ] Layout shift is minimized.
-   [ ] Animation is restrained.
-   [ ] Mobile performance is acceptable.

------------------------------------------------------------------------

# 17. Implementation priorities

Prioritize the design work in the following order.

## Priority 1 --- Brand foundation

1.  Confirm the actual store category and target customer.
2.  Establish brand name, logo and brand personality.
3.  Approve the forest-green / warm-ivory direction or an adapted
    palette.
4.  Select display and interface fonts.
5.  Prepare photography and image-art direction.

## Priority 2 --- Core shopping experience

1.  Header and navigation.
2.  Homepage hero.
3.  Category browsing.
4.  Product cards and product grid.
5.  Product detail page.
6.  Cart and checkout experience.

## Priority 3 --- Trust and retention

1.  Shipping / returns / payment benefit strip.
2.  Newsletter banner.
3.  Trust and support content.
4.  Footer and legal navigation.
5.  Account and order-related experiences.

## Priority 4 --- Polish

1.  Hover and focus states.
2.  Micro-interactions.
3.  Responsive refinements.
4.  Loading, error and empty states.
5.  Accessibility and performance testing.
6.  Final visual consistency review.

------------------------------------------------------------------------

# 18. Final design direction summary

## Selected visual direction

**Warm Editorial Commerce --- Premium, Natural, Minimal and
Product-Focused**

The new e-commerce website should take inspiration from the Page & Pine
reference through its:

-   Deep forest-green brand anchors.
-   Warm ivory page canvas.
-   Editorial serif headlines.
-   Clean sans-serif interface typography.
-   Large lifestyle-led hero.
-   Image-based category discovery.
-   Structured product grid.
-   Compact trust and service messaging.
-   Lifestyle newsletter banner.
-   Dark multi-column footer.
-   Restrained, purposeful interactions.

## What should be preserved

-   The balance between editorial storytelling and practical shopping.
-   The warm, natural palette.
-   The contrast between serif headings and clean interface text.
-   The image-led category cards.
-   The clear product information hierarchy.
-   The disciplined spacing and grid structure.

## What should be improved

-   Make mobile navigation and product discovery first-class
    experiences.
-   Ensure accessible contrast and focus states.
-   Make search, filtering and cart behavior easy to understand.
-   Design complete product, cart and checkout pages, not only the
    homepage.
-   Use genuine product data and trustworthy service claims.
-   Optimize images and animation for performance.
-   Avoid excessive decoration and unnecessary motion.

## Final adaptation note

This document defines the visual foundation from the supplied bookstore
reference. Before implementation, confirm the actual product category,
brand name, customer audience and business requirements. Those decisions
may change photography, category structure, product-card metadata,
content and some component behavior, while the core editorial design
system can remain the starting point.

**Design principle to remember:** Create a store that feels like a
thoughtfully curated brand first and a convenient shopping experience
second---without sacrificing the clarity, accessibility and speed
customers need to buy confidently.
