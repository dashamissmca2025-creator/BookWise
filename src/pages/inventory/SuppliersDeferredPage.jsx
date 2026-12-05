import { Card } from '@/components/Card';
import { PendingApprovalBanner } from '@/components/StateViews';

export function SuppliersDeferredPage() {
  return (
    <div className="space-y-5">
      <PendingApprovalBanner
        title="Suppliers & Procurement Module — Deferred Pending Business Approval"
        description="Per Step 5 Section 11, supplier and purchase-order tables are intentionally omitted from database_setup.sql until BookWise's procurement workflow and cost-basis valuation rules are confirmed by the owner."
      />
      <Card title="Planned Procurement Scope (When Approved)">
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-secondary">
          <li>Direct procurement suppliers directory (name, contact person, email, phone, address, optional GSTIN).</li>
          <li>Purchase orders and purchase order line items linked to BookWise book variants.</li>
          <li>Stock receipt workflows that atomically increment inventory and record cost-basis valuation.</li>
          <li>Strictly direct-store procurement only (never third-party marketplace seller accounts).</li>
        </ul>
      </Card>
    </div>
  );
}
