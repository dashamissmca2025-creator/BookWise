export const STORAGE_BUCKETS = {
  BOOK_COVERS: 'book-covers',
  BOOK_GALLERY: 'book-gallery',
  AUTHOR_IMAGES: 'author-images',
  PUBLISHER_LOGOS: 'publisher-logos',
  CATEGORY_IMAGES: 'category-images',
  BANNERS: 'banners',
  BRAND_ASSETS: 'brand-assets',
};

export const BOOK_STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

export const BOOK_FORMAT_OPTIONS = [
  { value: 'paperback', label: 'Paperback' },
  { value: 'hardcover', label: 'Hardcover' },
  { value: 'board_book', label: 'Board Book' },
  { value: 'box_set', label: 'Box Set' },
  { value: 'spiral_bound', label: 'Spiral Bound' },
  { value: 'other', label: 'Other' },
];

export const BOOK_LANGUAGE_SUGGESTIONS = [
  'English',
  'Hindi',
  'Marathi',
  'Tamil',
  'Telugu',
  'Bengali',
  'Kannada',
  'Malayalam',
  'Gujarati',
  'Punjabi',
  'Sanskrit',
  'Urdu',
];

export const STOCK_MOVEMENT_OPTIONS = [
  { value: 'restock', label: 'Restock (+)', sign: 1 },
  { value: 'return', label: 'Customer Return (+)', sign: 1 },
  { value: 'adjustment_in', label: 'Manual Adjustment (+)', sign: 1 },
  { value: 'adjustment_out', label: 'Manual Adjustment (-)', sign: -1 },
  { value: 'damaged', label: 'Damaged / Write-off (-)', sign: -1 },
];

export const ORDER_STATUS_LIFECYCLE = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'returned', label: 'Returned' },
  { value: 'refunded', label: 'Refunded' },
];

export const PAYMENT_METHOD_LABELS = {
  upi: 'UPI',
  card: 'Credit / Debit Card',
  netbanking: 'Net Banking',
  cod: 'Cash on Delivery (COD)',
};

export const PAYMENT_STATUS_LABELS = {
  created: 'Initiated',
  pending: 'Pending',
  authorized: 'Authorized',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  refunded: 'Refunded',
  partially_refunded: 'Partially Refunded',
};

export const GST_RATE_OPTIONS = [
  { value: '0', label: '0% GST' },
  { value: '5', label: '5% GST (2.5% CGST + 2.5% SGST / 5% IGST)' },
  { value: '12', label: '12% GST (6% CGST + 6% SGST / 12% IGST)' },
  { value: '18', label: '18% GST (9% CGST + 9% SGST / 18% IGST)' },
  { value: '28', label: '28% GST (14% CGST + 14% SGST / 28% IGST)' },
];

export const TAX_TREATMENT_OPTIONS = [
  { value: 'taxable', label: 'Taxable (Standard GST Slab)' },
  { value: 'exempt', label: 'Exempt (e.g. Exempt Printed Books)' },
  { value: 'nil_rated', label: 'Nil Rated (0% Tariff)' },
  { value: 'zero_rated', label: 'Zero Rated (Export / Special)' },
  { value: 'non_gst', label: 'Non-GST Supply' },
];

export const SHIPPING_TAX_TREATMENT_OPTIONS = [
  { value: 'exempt', label: 'Exempt / No Separate Shipping GST' },
  { value: 'zero_rated', label: 'Zero Rated (0%)' },
  { value: 'taxable', label: 'Taxable at Configured Shipping GST Rate' },
];

export const COD_INVOICE_TRIGGER_OPTIONS = [
  { value: 'on_collection', label: 'When COD Cash/UPI is Collected (Recommended)' },
  { value: 'on_delivery', label: 'When Order is Marked Delivered' },
  { value: 'on_dispatch', label: 'When Order is Dispatched / Shipped' },
  { value: 'on_order', label: 'Immediately When COD Order is Placed' },
];

export const HOMEPAGE_SECTION_TYPES = [
  { value: 'featured_books', label: 'Featured Books' },
  { value: 'new_arrivals', label: 'New Arrivals' },
  { value: 'bestsellers', label: 'Bestsellers' },
  { value: 'category_highlights', label: 'Category Highlights' },
  { value: 'editorial_story', label: 'Editorial Story' },
];

// Proposed least-privilege matrix shown in Staff & Access Management.
// Actual runtime permissions strictly enforce public.role_permissions + public.user_permissions in Supabase.
export const PROPOSED_STAFF_MATRIX = {
  manager: [
    'dashboard.view',
    'staff.profile.view',
    'staff.profile.update',
    'tasks.view',
    'tasks.manage',
    'notifications.view',
    'catalogue.view',
    'inventory.view',
    'orders.view',
    'orders.update_status',
    'orders.assign',
    'shipments.view',
    'shipments.update',
    'customers.view',
    'support.view',
    'support.manage',
    'reports.view',
    'logs.view',
    'activity.view_own',
  ],
  inventory_staff: [
    'dashboard.view',
    'staff.profile.view',
    'staff.profile.update',
    'tasks.view',
    'notifications.view',
    'catalogue.view',
    'inventory.view',
    'inventory.adjust',
    'reports.view',
    'activity.view_own',
  ],
  order_staff: [
    'dashboard.view',
    'staff.profile.view',
    'staff.profile.update',
    'tasks.view',
    'notifications.view',
    'orders.view',
    'orders.update_status',
    'shipments.view',
    'shipments.update',
    'customers.view',
    'support.view',
    'support.manage',
    'reports.view',
    'activity.view_own',
  ],
};

// Matches state-machine validation inside phase3_staff_setup.sql update_order_status_with_history
export const ORDER_TRANSITION_MAP = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'packed', 'cancelled'],
  processing: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['in_transit', 'out_for_delivery', 'delivered', 'returned'],
  in_transit: ['out_for_delivery', 'delivered', 'returned'],
  out_for_delivery: ['delivered', 'returned'],
  delivered: ['returned'],
  returned: ['refunded'],
  cancelled: [],
  refunded: [],
};

export const TASK_PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export const TASK_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const SHIPMENT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'packed', label: 'Packed' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'failed', label: 'Delivery Attempt Failed' },
  { value: 'returned', label: 'Returned' },
];

export const TICKET_STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];
