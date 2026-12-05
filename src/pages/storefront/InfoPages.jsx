import { useStoreConfig } from '@/context/StoreConfigContext';
import { Card } from '@/components/Card';

export function AboutPage() {
  const { website } = useStoreConfig();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-8 space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Our Story</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">About {website.store_name || 'BookWise'}</h1>
      </div>
      <Card>
        <p className="text-sm leading-relaxed text-ink-secondary whitespace-pre-line">
          {website.footer_about ||
            'BookWise is a curated Indian online bookstore dedicated to making thoughtful fiction, non-fiction, academic books, and timeless classics accessible across India.'}
        </p>
      </Card>
    </div>
  );
}

export function ContactPage() {
  const { website } = useStoreConfig();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-8 space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Customer Assistance</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Contact BookWise</h1>
      </div>
      <Card>
        <div className="space-y-3 text-sm text-ink-secondary">
          <p>
            <strong className="text-ink-primary">Support Email:</strong>{' '}
            {website.support_email || 'Pending store contact configuration in Admin Website Settings.'}
          </p>
          <p>
            <strong className="text-ink-primary">Support Phone:</strong>{' '}
            {website.support_phone || 'Not yet configured.'}
          </p>
          <p>
            <strong className="text-ink-primary">Support Hours:</strong>{' '}
            {website.customer_support_hours || 'Not yet configured.'}
          </p>
          <p>
            <strong className="text-ink-primary">Business Address:</strong>{' '}
            {website.business_address || 'Not yet configured.'}
          </p>
        </div>
      </Card>
    </div>
  );
}

export function PolicyPage({ type }) {
  const { website, shipping } = useStoreConfig();

  const map = {
    privacy: {
      title: 'Privacy Policy',
      content: website.privacy_policy_content,
    },
    terms: {
      title: 'Terms & Conditions',
      content: website.terms_content,
    },
    shipping: {
      title: 'Shipping Policy',
      content: shipping.shipping_policy_content,
    },
    returns: {
      title: 'Return & Refund Policy',
      content: website.refund_policy_content,
    },
  };

  const page = map[type] || map.privacy;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-8 space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Store Policies</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">{page.title}</h1>
      </div>
      <Card>
        {page.content ? (
          <div className="text-sm leading-relaxed text-ink-secondary whitespace-pre-line">{page.content}</div>
        ) : (
          <p className="text-sm text-ink-muted">
            Policy text is pending owner configuration in the BookWise Admin Panel.
          </p>
        )}
      </Card>
    </div>
  );
}
