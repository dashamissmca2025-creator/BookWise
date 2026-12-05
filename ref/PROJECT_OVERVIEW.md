# PROJECT_OVERVIEW.md --- BookWise E-commerce Website

> **Project name:** BookWise\
> **Project type:** Online book e-commerce website\
> **Store type selected:** Marketplace\
> **Operating region:** India (Pan-India)\
> **Planning status:** Initial requirements collected; selected
> decisions and open questions documented below.\
> **Document purpose:** Record the business concept, scope, user-facing
> features, administration requirements and initial technical
> preferences before development begins.

------------------------------------------------------------------------

## 1. Project introduction

**BookWise** is a planned online e-commerce website focused on selling
books to general customers across India.

The project aims to provide a convenient online destination where
customers can discover books, browse products, search for titles, manage
a wishlist and shopping cart, complete purchases, track orders and
submit product reviews and ratings.

The selected design direction is **warm, premium and editorial**,
inspired by the supplied Page & Pine Bookshop reference screenshot. The
intended experience should feel welcoming, curated, readable and
trustworthy while keeping the shopping journey clear and practical.

The project is expected to be developed within a **2--3 month**
timeline.

### 1.1 Project goals

The following goals are based on the submitted requirements:

-   Establish BookWise as an online destination for books.
-   Support product browsing and search.
-   Allow customer registration and login.
-   Provide wishlist and shopping cart functionality.
-   Support online checkout and order tracking.
-   Allow product reviews and ratings.
-   Provide administrative control over products, categories, orders,
    customers and inventory.
-   Provide dashboard, sales overview, reports and analytics.
-   Include AI-based product recommendations as a special feature.
-   Support the selected payment methods and Pan-India delivery.
-   Support GST invoices.

These are initial project goals, not a claim that any feature has
already been implemented.

------------------------------------------------------------------------

## 2. Brand identity

  Item                Current decision
  ------------------- -----------------------------------------
  Brand name          **BookWise**
  Product focus       Books
  Store type          Marketplace (selected in questionnaire)
  Target audience     General customers
  Operating country   India
  Service coverage    India / Pan-India
  Design preference   Warm, premium and editorial
  Timeline            Within 2--3 months

### 2.1 Brand and experience direction

The design direction is based on the reference image analyzed in the
design-discovery stage.

Recommended visual characteristics:

-   Warm ivory and cream backgrounds.
-   Deep forest-green brand accents.
-   Editorial serif headings.
-   Clean sans-serif interface typography.
-   High-quality book and reading-related imagery.
-   Image-led category discovery.
-   Organized book cards with clear title, author and price information.
-   Restrained animations and subtle interaction feedback.
-   Clear navigation, search and shopping actions.

The reference screenshot is design inspiration only. BookWise should use
its own brand identity, original content and appropriately licensed
product imagery.

### 2.2 Brand details still to be decided

-   Logo and final brand mark.
-   Tagline.
-   Final approved HEX color palette.
-   Final font families.
-   Brand voice and content tone.
-   Domain name.

------------------------------------------------------------------------

## 3. Store type and business model

### 3.1 Store type selected

**Marketplace** --- this is the store type explicitly selected in the
questionnaire.

A marketplace commonly involves multiple sellers listing products
through one platform. However, the submitted business model is also
marked as direct online selling.

### 3.2 Business model selected

**Direct online selling** --- this is the business model explicitly
selected in the questionnaire.

### 3.3 Important business-model clarification

The two answers may describe different operating models:

  -----------------------------------------------------------------------
  Model                               Typical meaning
  ----------------------------------- -----------------------------------
  Direct online store                 BookWise sells products directly to
                                      customers

  Multi-seller marketplace            Independent sellers register and
                                      sell through BookWise

  Hybrid                              BookWise sells its own inventory
                                      and also hosts third-party sellers
  -----------------------------------------------------------------------

**Status: Needs confirmation.** Do not assume seller registration,
seller dashboards, seller commissions, seller payouts or seller
onboarding until the business model is clarified.

### 3.4 Business operations not yet specified

-   Who owns and supplies the books?
-   Will third-party bookstores or publishers be allowed to sell?
-   Will sellers need registration and verification?
-   Who controls product pricing?
-   Who handles packing and dispatch?
-   Who handles returns and refunds?
-   Will BookWise charge seller commissions?
-   Who receives customer payments and settles seller payments?

These are open business decisions, not confirmed requirements.

------------------------------------------------------------------------

## 4. Products and catalogue

### 4.1 Confirmed product type

**Books**

No other product types were specified.

### 4.2 Product categories and subcategories

The category field was left blank in the questionnaire.

**Status: Not yet decided.** No final categories or subcategories have
been supplied.

Potential bookstore category ideas for consideration only (not
confirmed):

-   Fiction
    -   Literary fiction
    -   Mystery and thriller
    -   Romance
    -   Fantasy and science fiction
-   Non-fiction
    -   Biography and memoir
    -   History
    -   Business and economics
    -   Science and technology
-   Academic and educational
    -   School books
    -   College and university books
    -   Competitive examination preparation
    -   Professional reference books
-   Children's books
    -   Picture books
    -   Early learning
    -   Young readers
-   Self-help and personal development
-   Comics and graphic novels
-   Classics
-   Regional-language books

The final catalogue structure must be confirmed by the project owner
before implementation.

### 4.3 Product information to consider

The questionnaire confirms that BookWise sells books, but it does not
define the full product data requirements.

Suggested product fields for consideration:

-   Book title.
-   Author.
-   Publisher.
-   ISBN.
-   Edition.
-   Language.
-   Format (paperback, hardcover, e-book, etc., if offered).
-   Description and synopsis.
-   Category and subcategory.
-   Product images.
-   Price and any approved discount.
-   Stock quantity.
-   Publication information.
-   Product rating and reviews.

These are recommendations for a book catalogue, not all confirmed
requirements. E-books, audio books, used books and pre-orders have not
been specified.

------------------------------------------------------------------------

## 5. Target customers

**Confirmed answer:** General customers.

The project is intended for a broad customer audience in India. No
narrower age group, income group, professional segment or specialist
reading audience was selected.

### 5.1 Customer needs addressed by the submitted features

-   Discover and browse books.
-   Search for books.
-   Save books to a wishlist.
-   Add books to a shopping cart.
-   Complete purchases online.
-   Track orders.
-   Share product reviews and ratings.
-   Receive relevant AI-based book recommendations.

### 5.2 Customer segmentation

No specific customer segments have been finalized. Possible segments
such as students, general readers, parents, professionals and
competitive-exam candidates may be considered later, but should not be
treated as confirmed target segments.

------------------------------------------------------------------------

## 6. Operating region and delivery coverage

  Item               Requirement
  ------------------ --------------------
  Country            India
  Operating region   India
  Service coverage   Pan-India delivery

The submitted requirement is to serve customers across India.

### 6.1 Delivery details still to be decided

-   Courier or logistics partner.
-   Shipping fee calculation.
-   Free-shipping threshold, if any.
-   Estimated delivery-date calculation.
-   Shipment tracking provider or integration.
-   Delivery restrictions, if any.
-   Return pickup process.
-   Lost or damaged shipment handling.
-   Cash-on-delivery serviceability rules.
-   Packaging and dispatch responsibilities.

No specific courier company or shipping integration has been selected.

------------------------------------------------------------------------

## 7. Customer-facing features

The following six features were explicitly supplied in the
questionnaire.

  -----------------------------------------------------------------------
  Feature                 Status                  Initial scope
  ----------------------- ----------------------- -----------------------
  Registration and login  Confirmed               Customer account
                                                  creation and sign-in

  Product browsing and    Confirmed               Browse the book
  search                                          catalogue and search
                                                  for products

  Shopping cart and       Confirmed               Add products to cart
  wishlist                                        and save products

  Online checkout         Confirmed               Complete the purchase
                                                  journey

  Order tracking          Confirmed               View order progress

  Product reviews and     Confirmed               Customers can review
  ratings                                         and rate products
  -----------------------------------------------------------------------

### 7.1 Suggested details to define later

These are possible refinements, not confirmed scope:

-   Guest checkout.
-   Password reset.
-   Email or phone verification.
-   Multiple delivery addresses.
-   Product filtering and sorting.
-   Search suggestions and autocomplete.
-   Wishlist sharing.
-   Coupon and discount application.
-   Order cancellation.
-   Return and refund requests.
-   Downloadable invoices.
-   Customer support or live chat.
-   Recently viewed products.
-   Reorder functionality.

------------------------------------------------------------------------

## 8. AI product recommendation

**Confirmed special feature:** AI product recommendation.

The questionnaire requests AI-based product recommendations but does not
define how the recommendations should work.

### 8.1 Possible recommendation experiences

For consideration:

-   Similar-book recommendations.
-   Recommendations based on browsing activity.
-   Recommendations based on purchase history.
-   Recommendations based on wishlist items.
-   Popular books within a category.
-   Personalized suggestions based on customer interests.

These are possible approaches, not finalized requirements.

### 8.2 AI recommendation decisions still required

-   Whether recommendations should be personalized per customer.
-   Whether guest users should receive recommendations.
-   Which customer activity or product data may be used.
-   Whether recommendations should use an external AI service, a
    recommendation algorithm or both.
-   Whether administrators can manage or override recommendations.
-   Whether the feature must explain why a book is recommended.

The AI approach, provider, data policy and implementation scope remain
undecided.

------------------------------------------------------------------------

## 9. Admin panel requirements

The following administrative features were explicitly selected.

  -----------------------------------------------------------------------
  Admin feature           Status                  Initial scope
  ----------------------- ----------------------- -----------------------
  Dashboard and sales     Confirmed               Administrative summary
  overview                                        and sales information

  Product and category    Confirmed               Manage catalogue
  management                                      products and categories

  Order management        Confirmed               View and manage
                                                  customer orders

  Customer management     Confirmed               View and manage
                                                  customer records

  Inventory management    Confirmed               Manage stock
                                                  information

  Reports and analytics   Confirmed               View business reports
                                                  and analytical
                                                  information
  -----------------------------------------------------------------------

### 9.1 Suggested administrative refinements

To be considered and confirmed:

-   Add, edit, publish and unpublish products.
-   Manage product images and descriptions.
-   Manage product categories and subcategories.
-   Update prices and approved discounts.
-   View low-stock and out-of-stock products.
-   Update order statuses.
-   Review cancellation and refund requests.
-   View customer order history.
-   Filter reports by date, category or product.
-   Export reports.
-   Manage homepage banners and featured collections.
-   Monitor payment status.

These details extend the selected feature areas but are not all
individually confirmed.

### 9.2 Marketplace-specific administration

If BookWise is confirmed as a multi-seller marketplace, additional
administrative capabilities may be needed:

-   Seller registration and approval.
-   Seller profile management.
-   Seller verification.
-   Seller product approval.
-   Seller commission configuration.
-   Seller order allocation.
-   Seller settlement and payout tracking.
-   Seller performance reports.
-   Seller dispute management.

**Status: Conditional / undecided.** These features should only enter
the confirmed scope if the marketplace model includes third-party
sellers.

------------------------------------------------------------------------

## 10. Staff management and permissions

### 10.1 Selected staff structure

The questionnaire specifies these roles:

1.  Admin.
2.  Manager.
3.  Inventory Staff.
4.  Order Staff.

**Staff setup status: Confirmed roles; permissions not supplied.**

### 10.2 Permissions

The staff-permissions answer was left blank. Therefore, no permissions
are finalized.

Suggested permission model for review:

  Role              Possible responsibilities --- not yet approved
  ----------------- -----------------------------------------------------------
  Admin             Full system administration and role/permission management
  Manager           Operational oversight and approved management activities
  Inventory Staff   Product stock and inventory updates
  Order Staff       Order processing and fulfilment updates

The actual permissions must be agreed before implementation. In
particular, confirm who may:

-   Create or deactivate staff accounts.
-   Add or edit products.
-   Change prices.
-   Adjust stock.
-   View customer personal information.
-   Process orders.
-   Approve cancellations and refunds.
-   View sales and financial reports.
-   Change system settings.
-   Manage other staff members.

Use role-based access control in the eventual system, with
least-privilege access as the recommended security principle.

### 10.3 Marketplace role question

If third-party sellers are part of the final business model, a Seller
role may also be necessary. This is not currently confirmed.

------------------------------------------------------------------------

## 11. Payment requirements

### 11.1 Selected payment methods

The questionnaire confirms:

-   UPI.
-   Credit and debit cards.
-   Net Banking.
-   Cash on Delivery (COD).

### 11.2 Payment gateway

No specific payment gateway provider has been selected.

Potential providers can be evaluated later based on Indian
payment-method support, fees, settlement timelines, refund support,
integration requirements and business eligibility.

### 11.3 Payment decisions still required

-   Payment gateway provider.
-   Whether wallets are required.
-   Whether international payments are required.
-   COD availability and restrictions.
-   Payment failure and retry behavior.
-   Refund workflow.
-   Payment reconciliation and settlement reporting.
-   Whether marketplace seller payouts are needed.

Do not treat any particular gateway or wallet as selected.

------------------------------------------------------------------------

## 12. GST and invoice requirements

**Confirmed requirement:** GST invoices are required.

The questionnaire does not provide GST registration information or
detailed tax configuration.

### 12.1 Requirements to define

-   Whether BookWise has an active GST registration.
-   Applicable GSTIN and registered business details.
-   Product-wise HSN classification.
-   Tax rates and tax calculation rules.
-   Whether displayed prices include GST.
-   Invoice numbering format.
-   Invoice date and seller details.
-   Shipping and discount treatment.
-   Credit notes and refund documentation.
-   Whether marketplace sellers issue their own invoices or BookWise
    handles invoicing.

These decisions may depend on the final business and seller model and
should be confirmed with an appropriately qualified tax professional.

### 12.2 Invoice expectations

The system should be planned to support GST invoice generation, but the
exact invoice layout, tax logic and legal configuration remain to be
specified.

------------------------------------------------------------------------

## 13. Delivery, order and fulfilment workflow

### 13.1 Confirmed

-   Pan-India delivery.
-   Order tracking as a customer feature.
-   Cash on Delivery as a selected payment method.

### 13.2 Suggested order lifecycle

A possible lifecycle for discussion:

1.  Order placed.
2.  Payment pending or payment confirmed.
3.  Order confirmed.
4.  Processing / packing.
5.  Dispatched.
6.  In transit.
7.  Out for delivery.
8.  Delivered.

Additional exception states may include cancelled, failed delivery,
returned and refunded.

**Status: Suggested workflow, not explicitly approved.** Final order
statuses and which staff roles can update them must be decided.

------------------------------------------------------------------------

## 14. Preferred technology and technical direction

The technology answers contain a discrepancy between the earlier
explicit preference and the later questionnaire response.

### 14.1 Earlier explicit preference

The user previously stated:

  Technology     Intended role
  -------------- ----------------------------------------
  React          Frontend UI
  Vite           Frontend development and build tooling
  Tailwind CSS   Styling and responsive design
  Supabase       Backend services and database platform

### 14.2 Latest questionnaire answer

The latest questionnaire records:

**React / Next.js**

This indicates a preference for React and mentions Next.js, but does not
confirm whether Next.js replaces Vite or whether the user is still
considering both.

### 14.3 Supabase preference

Supabase was explicitly mentioned in the earlier technology preference.
It should remain recorded as a preferred backend platform unless the
user changes that decision.

Potential Supabase capabilities relevant to the project include:

-   PostgreSQL database.
-   Authentication.
-   File and image storage.
-   Database access policies.
-   Backend services.

The exact Supabase services and architecture have not been finalized.

### 14.4 Current technology decision status

  -----------------------------------------------------------------------
  Technology choice                   Status
  ----------------------------------- -----------------------------------
  React                               Preferred / included in latest
                                      answer

  Vite                                Previously explicitly preferred;
                                      needs confirmation against Next.js

  Tailwind CSS                        Previously explicitly preferred

  Supabase                            Previously explicitly preferred

  Next.js                             Mentioned in latest answer; needs
                                      confirmation
  -----------------------------------------------------------------------

**Open decision:** Confirm one frontend setup: React + Vite, or Next.js.
Do not silently combine the two as though both are required.

------------------------------------------------------------------------

## 15. Project timeline

**Confirmed target:** Within 2--3 months.

No exact start date, delivery date, milestones, budget or development
team size was provided.

### 15.1 Suggested planning phases

The following is an indicative planning structure, not a confirmed
schedule:

1.  Requirements and business-model finalization.
2.  Design system and page planning.
3.  Frontend and backend architecture.
4.  Customer shopping experience.
5.  Admin and staff management.
6.  Payments, delivery and invoice integration.
7.  Testing, security and responsive refinement.
8.  Launch preparation.

The timeline should be reviewed after the marketplace/direct-selling
decision and the full feature scope are finalized.

------------------------------------------------------------------------

## 16. Security, privacy and operational considerations

These requirements were not explicitly detailed in the questionnaire.
They are important areas to consider during later planning:

-   Secure customer authentication.
-   Role-based staff access.
-   Appropriate protection of customer and order information.
-   Secure payment-gateway integration.
-   Server-side validation of important business operations.
-   Audit history for sensitive administrative actions.
-   Protection against unauthorized access to customer and seller data.
-   Backup and recovery planning.
-   Privacy policy and terms of service.
-   Appropriate handling of customer data used for AI recommendations.

These are recommendations for future requirements definition, not claims
about an existing implementation.

------------------------------------------------------------------------

## 17. Confirmed requirements versus open decisions

### 17.1 Confirmed by the submitted questionnaire

  -----------------------------------------------------------------------
  Area                                Confirmed answer
  ----------------------------------- -----------------------------------
  Brand                               BookWise

  Store type                          Marketplace

  Product                             Books

  Target customers                    General customers

  Country                             India

  Service area                        India / Pan-India

  Design style                        Warm, premium and editorial

  Business model field                Direct online selling

  Customer features                   Registration/login,
                                      browsing/search, cart/wishlist,
                                      checkout, order tracking,
                                      reviews/ratings

  Admin features                      Dashboard/sales overview,
                                      product/category management, order
                                      management, customer management,
                                      inventory, reports/analytics

  Staff roles                         Admin, Manager, Inventory Staff,
                                      Order Staff

  Payments                            UPI, Cards, Net Banking, COD

  Delivery                            Pan-India

  GST                                 GST invoices required

  Special feature                     AI product recommendation

  Latest technology answer            React / Next.js

  Timeline                            Within 2--3 months

  Earlier explicit technology         React + Vite + Tailwind CSS +
  preference                          Supabase
  -----------------------------------------------------------------------

### 17.2 Not yet decided or requiring clarification

1.  Whether BookWise is a direct online store, a multi-seller
    marketplace or a hybrid.
2.  Final book categories and subcategories.
3.  Whether third-party sellers can register.
4.  Seller onboarding, commissions and settlements, if applicable.
5.  Detailed staff permissions.
6.  Payment gateway provider.
7.  Courier / logistics provider.
8.  Detailed shipping and return policies.
9.  GSTIN, HSN and tax configuration.
10. Final frontend choice: Vite or Next.js.
11. AI recommendation method and provider.
12. Logo, tagline and final brand assets.
13. Product catalogue fields and supported book formats.
14. Guest checkout, coupons, refunds and other optional customer
    features.
15. Exact timeline dates and project budget.

------------------------------------------------------------------------

## 18. Initial project scope

Based on the confirmed answers, the initial project scope is:

### Customer experience

-   Customer registration and login.
-   Book browsing and search.
-   Shopping cart and wishlist.
-   Online checkout.
-   Order tracking.
-   Product reviews and ratings.
-   AI-based product recommendation.

### Administration

-   Dashboard and sales overview.
-   Product and category management.
-   Order management.
-   Customer management.
-   Inventory management.
-   Reports and analytics.

### Staff

-   Admin.
-   Manager.
-   Inventory Staff.
-   Order Staff.
-   Detailed role permissions to be defined.

### Commerce operations

-   UPI, cards, Net Banking and COD.
-   Pan-India delivery.
-   GST invoice support.

### Design

-   Warm, premium and editorial.
-   Inspired by the supplied bookstore reference.
-   Original BookWise identity and assets.

### Technology

-   React-based frontend preference.
-   Vite and Tailwind CSS from the earlier explicit preference.
-   Supabase from the earlier explicit preference.
-   Next.js mentioned in the latest questionnaire.
-   Final frontend setup needs confirmation.

------------------------------------------------------------------------

## 19. Decisions required before development

The following decisions have the highest impact on architecture,
business operations and project scope.

  -----------------------------------------------------------------------
  Priority                Decision                Why it matters
  ----------------------- ----------------------- -----------------------
  Critical                Direct store vs         Determines seller
                          multi-seller            accounts, product
                          marketplace vs hybrid   ownership, order
                                                  allocation, commissions
                                                  and payouts

  Critical                React + Vite vs Next.js Determines the frontend
                                                  framework and project
                                                  structure

  High                    Final categories and    Determines navigation,
                          catalogue structure     filters and product
                                                  organization

  High                    Staff role permissions  Determines admin access
                                                  control

  High                    Payment gateway         Determines payment
                                                  integration and
                                                  transaction workflows

  High                    Delivery provider and   Determines shipping and
                          fulfilment ownership    tracking workflows

  High                    GST and invoicing       Determines tax and
                          configuration           invoice requirements

  Medium                  AI recommendation       Determines data
                          behavior                requirements and
                                                  recommendation approach

  Medium                  Return, cancellation    Determines
                          and refund policies     post-purchase workflows
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 20. Final project summary

**BookWise** is planned as an India-focused book e-commerce platform for
general customers, with Pan-India delivery, multiple payment options,
GST invoice support and a warm, premium editorial design.

The submitted customer features cover the main shopping journey, from
account registration and book discovery through checkout, order tracking
and product reviews. The administrative scope includes catalogue,
customer, inventory and order management, along with sales overview and
analytics. The specified staff structure includes Admin, Manager,
Inventory Staff and Order Staff. AI-based product recommendations are a
requested special feature.

The selected store type is Marketplace, while the business-model answer
is Direct Online Selling. This conflict must be resolved before
marketplace-specific architecture is approved. The technology preference
also needs one final decision between the earlier React + Vite +
Tailwind CSS preference and the later mention of React / Next.js.
Supabase remains recorded as an earlier explicit preference.

The project target is within 2--3 months. Final categories, staff
permissions, seller operations (if applicable), payment gateway, courier
provider and GST configuration remain open decisions.

**This document records the information supplied so far. It does not
invent missing business decisions and does not authorize development to
begin.**
