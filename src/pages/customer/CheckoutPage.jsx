import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard, MapPin, Plus, RefreshCw, ShieldCheck, Ticket } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchCustomerAddresses,
  placeCustomerOrder,
  previewCustomerCheckout,
  saveCustomerAddress,
} from '@/services/customerAccountService';
import {
  detectDevicePlatform,
  openOrderRazorpayCheckout,
} from '@/services/paymentService';
import { formatINR } from '@/lib/formatters';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FormField, Input, Textarea } from '@/components/FormControls';
import { Modal } from '@/components/Modal';
import { EmptyState, LoadingState, PendingApprovalBanner } from '@/components/StateViews';

const PIN_REGEX = /^[1-9][0-9]{5}$/;

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, refreshCart } = useCart();
  const { shipping, shippingMethods, payment: paymentConfig, gst, loading: configLoading } = useStoreConfig();
  const toast = useToast();
  const navigate = useNavigate();

  const razorpayEnabled = Boolean(paymentConfig?.razorpay_enabled);
  const codEnabled = Boolean(shipping?.cod_enabled);

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [selectedShippingMethodId, setSelectedShippingMethodId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(razorpayEnabled ? 'upi' : 'cod');
  const hasChosenPaymentRef = useRef(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');

  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [paymentErrorBanner, setPaymentErrorBanner] = useState('');
  const [pendingRetryOrderId, setPendingRetryOrderId] = useState(null);
  const [pendingRetryOrderNumber, setPendingRetryOrderNumber] = useState('');

  const [addrModal, setAddrModal] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line_1: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [savingAddr, setSavingAddr] = useState(false);

  const idempotencyKeyRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `bw-${Date.now()}-${Math.random()}`
  );

  const loadAddresses = useCallback(async () => {
    if (!user?.id) return;
    setLoadingInit(true);
    try {
      const list = await fetchCustomerAddresses(user.id);
      setAddresses(list);
      const def = list.find((a) => a.is_default_shipping) || list[0];
      if (def) setSelectedAddressId((prev) => prev || def.id);
    } finally {
      setLoadingInit(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  useEffect(() => {
    if (shippingMethods?.length && !selectedShippingMethodId) {
      setSelectedShippingMethodId(shippingMethods[0].id);
    }
  }, [shippingMethods, selectedShippingMethodId]);

  useEffect(() => {
    if (configLoading) return;
    if (razorpayEnabled && !hasChosenPaymentRef.current && paymentMethod === 'cod') {
      setPaymentMethod('upi');
    } else if (razorpayEnabled && paymentMethod === 'cod' && !codEnabled) {
      setPaymentMethod('upi');
    }
  }, [configLoading, razorpayEnabled, codEnabled, paymentMethod]);

  const runPreview = useCallback(
    async (couponToCheck = appliedCouponCode) => {
      if (!items.length) {
        setPreview(null);
        return;
      }
      setPreviewError('');
      try {
        const res = await previewCustomerCheckout({
          addressId: selectedAddressId || null,
          shippingMethodId: selectedShippingMethodId || null,
          paymentMethod,
          couponCode: couponToCheck || null,
        });
        setPreview(res);
      } catch (err) {
        setPreviewError(err.message);
        if (couponToCheck) {
          setAppliedCouponCode('');
        }
      }
    },
    [appliedCouponCode, items.length, paymentMethod, selectedAddressId, selectedShippingMethodId]
  );

  useEffect(() => {
    if (!loadingInit && items.length > 0) {
      runPreview(appliedCouponCode);
    }
  }, [loadingInit, items.length, selectedAddressId, selectedShippingMethodId, paymentMethod, appliedCouponCode, runPreview]);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setPreviewError('');
    try {
      const res = await previewCustomerCheckout({
        addressId: selectedAddressId || null,
        shippingMethodId: selectedShippingMethodId || null,
        paymentMethod,
        couponCode: code,
      });
      setPreview(res);
      setAppliedCouponCode(code);
      toast.success('Coupon applied', `${code} discount applied to your order.`);
    } catch (err) {
      toast.error('Coupon invalid', err.message);
    }
  };

  const handleCreateAddress = async (e) => {
    e.preventDefault();
    if (!PIN_REGEX.test(addrForm.pincode.trim())) {
      return toast.error('Invalid PIN code', 'Enter a valid 6-digit Indian PIN code.');
    }
    setSavingAddr(true);
    try {
      const created = await saveCustomerAddress({
        userId: user.id,
        payload: {
          ...addrForm,
          country: 'India',
          is_default_shipping: addresses.length === 0,
          is_default_billing: addresses.length === 0,
        },
      });
      setAddrModal(false);
      await loadAddresses();
      setSelectedAddressId(created.id);
      toast.success('Address added');
    } catch (err) {
      toast.error('Unable to save address', err.message);
    } finally {
      setSavingAddr(false);
    }
  };

  const selectPaymentMethod = (method) => {
    hasChosenPaymentRef.current = true;
    setPaymentMethod(method);
  };

  const resetPendingRetryToNewOrder = () => {
    setPendingRetryOrderId(null);
    setPendingRetryOrderNumber('');
    setPaymentErrorBanner('');
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `bw-${Date.now()}-${Math.random()}`;
  };

  const launchRazorpayCheckout = async (retryId = pendingRetryOrderId) => {
    const onlineMethod = paymentMethod === 'cod' ? 'upi' : paymentMethod;
    if (paymentMethod === 'cod') {
      setPaymentMethod('upi');
    }
    setPaymentErrorBanner('');
    setPlacing(true);
    try {
      await openOrderRazorpayCheckout({
        createPayload: {
          address_id: selectedAddressId,
          shipping_method_id: selectedShippingMethodId || null,
          payment_method: onlineMethod,
          coupon_code: appliedCouponCode || null,
          customer_notes: customerNotes,
          customer_gstin: customerGstin.trim().toUpperCase() || null,
          idempotency_key: idempotencyKeyRef.current,
          retry_order_id: retryId || undefined,
          force_new_attempt: Boolean(retryId),
        },
        preferredMethod: onlineMethod,
        onOrderReserved: (orderRes) => {
          setPendingRetryOrderId(orderRes.order_id);
          setPendingRetryOrderNumber(orderRes.order_number || '');
        },
        onAlreadyPaid: async (orderRes) => {
          toast.success('Order already paid', orderRes.message || `Order ${orderRes.order_number} is confirmed.`);
          await refreshCart();
          navigate(`/account/orders/${orderRes.order_id}?placed=1`, { replace: true });
        },
        onVerifying: (busy) => setVerifyingPayment(busy),
        onVerified: async (orderRes) => {
          await refreshCart();
          toast.success('Payment successful', `Order ${orderRes.order_number} confirmed.`);
          navigate(`/account/orders/${orderRes.order_id}?placed=1`, { replace: true });
        },
        onFailure: (orderRes, desc, code) => {
          const msg =
            code === 'VERIFICATION_PENDING'
              ? `Your payment reference for order ${orderRes.order_number} was received and verification is in progress. Please check My Orders before retrying.`
              : code === 'PAYMENT_EXPIRED'
                ? `Payment session expired for order ${orderRes.order_number}. Please retry with a fresh session below.`
                : `Payment failed (${desc}). No duplicate order was created — you can safely retry below.`;
          setPaymentErrorBanner(msg);
          toast.error('Payment not completed', desc);
          setPlacing(false);
        },
        onCancel: (orderRes) => {
          setPaymentErrorBanner(
            `Payment cancelled before completion for order ${orderRes.order_number}. You can safely retry payment below.`
          );
          setPlacing(false);
        },
      });
    } catch (err) {
      setPaymentErrorBanner(err.message);
      toast.error('Unable to initiate Razorpay', err.message);
      setPlacing(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (placing || verifyingPayment) return;
    if (!selectedAddressId) {
      return toast.error('Delivery address required', 'Please select or add a delivery address.');
    }

    if (paymentMethod !== 'cod') {
      if (!razorpayEnabled) {
        return toast.error('Online payments unavailable', 'Online payments via Razorpay are not enabled yet.');
      }
      await launchRazorpayCheckout();
      return;
    }

    setPlacing(true);
    try {
      const createdOrder = await placeCustomerOrder({
        addressId: selectedAddressId,
        shippingMethodId: selectedShippingMethodId || null,
        paymentMethod: 'cod',
        couponCode: appliedCouponCode || null,
        customerNotes,
        idempotencyKey: idempotencyKeyRef.current,
      });
      await refreshCart();
      toast.success('Order placed!', `Order ${createdOrder.order_number} confirmed.`);
      navigate(`/account/orders/${createdOrder.id}?placed=1`, { replace: true });
    } catch (err) {
      toast.error('Order could not be placed', err.message);
    } finally {
      setPlacing(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12">
        <LoadingState label="Preparing checkout..." />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12">
        <EmptyState
          title="Your cart is empty"
          description="Add books to your cart before proceeding to checkout."
          action={
            <Link to="/books">
              <Button>Browse Books</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12 space-y-6">
      <div className="border-b border-border-soft pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">BookWise Checkout</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Review &amp; Place Order</h1>
      </div>

      {!razorpayEnabled && (
        <PendingApprovalBanner
          title="Online Payment Gateway Inactive"
          description="UPI, Credit/Debit Cards, and Net Banking via Razorpay will appear once enabled in Admin Payment Settings. Cash on Delivery (COD) can be placed when enabled."
        />
      )}

      {paymentConfig?.razorpay_mode === 'test' && razorpayEnabled && (
        <div className="rounded-editorial border border-accent-gold/50 bg-accent-gold/10 p-3.5 text-xs text-ink-primary flex items-start gap-2.5">
          <CreditCard className="h-4 w-4 shrink-0 text-brand-forest mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Razorpay Test Mode Active (Sandbox Only)</p>
            <p className="text-ink-secondary">
              Do not scan Test Mode QR codes with real banking apps — real UPI apps reject sandbox QRs as &ldquo;Invalid UPI QR Code&rdquo;, real Google Pay / Paytm cannot settle Test Mode transactions, and Razorpay hides manual UPI ID entry under NPCI rules. To test an online payment in Test Mode, click{' '}
              <strong>Pay with Razorpay</strong> and choose <strong>Netbanking</strong> (pick any bank &rarr; click <strong>Success</strong>) or <strong>Card</strong> (<code>4100 2800 0000 1007</code>, future expiry, CVV <code>123</code>, any 4&ndash;6 digit OTP).
            </p>
          </div>
        </div>
      )}

      {razorpayEnabled && paymentConfig?.razorpay_mode === 'live' && (
        <div className="rounded-editorial border border-brand-forest/20 bg-brand-forest/5 p-3 text-xs text-ink-secondary">
          {(() => {
            const platform = detectDevicePlatform();
            if (platform.isAndroid) {
              return 'Android Mobile Web: choose UPI inside Razorpay Checkout to pay via Google Pay, PhonePe, Paytm, or another installed UPI app.';
            }
            if (platform.isIos) {
              return 'iOS Mobile Web: Razorpay Checkout displays the UPI and online payment options supported by your iOS browser.';
            }
            return 'Desktop Web: scan the Razorpay UPI QR code using any mobile UPI app, or pay via Card / Net Banking.';
          })()}
        </div>
      )}

      {paymentErrorBanner && (
        <div role="alert" className="rounded-editorial border border-status-error/40 bg-status-error/5 p-4 text-xs text-status-error flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{paymentErrorBanner}</span>
          </div>
          {pendingRetryOrderId && (
            <Button size="sm" variant="secondary" onClick={() => launchRazorpayCheckout(pendingRetryOrderId)} loading={placing}>
              <RefreshCw className="h-3.5 w-3.5" /> Retry Payment
            </Button>
          )}
        </div>
      )}

      {verifyingPayment && (
        <div className="rounded-editorial border border-brand-forest/30 bg-brand-forest/5 p-4 text-sm text-brand-forest font-medium">
          Verifying payment signature and order total securely with Razorpay... Please do not refresh.
        </div>
      )}

      {previewError && (
        <div role="alert" className="rounded-editorial border border-status-error/40 bg-status-error/5 p-3.5 text-xs text-status-error flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{previewError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Delivery Address */}
          <Card
            title="1. Delivery Address"
            actions={
              <Button variant="secondary" size="sm" onClick={() => setAddrModal(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Address
              </Button>
            }
          >
            {addresses.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No saved delivery address"
                description="Add an Indian delivery address to continue."
                action={<Button size="sm" onClick={() => setAddrModal(true)}>Add Delivery Address</Button>}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`cursor-pointer rounded-editorial border p-4 text-xs space-y-1 transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-brand-forest bg-brand-forest/5 ring-1 ring-brand-forest'
                        : 'border-border-soft hover:bg-surface-warm/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="delivery-address"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="accent-brand-forest"
                      />
                      <span className="font-semibold text-sm text-ink-primary">{addr.recipient_name}</span>
                    </div>
                    <p className="text-ink-secondary">{addr.address_line_1}</p>
                    <p className="text-ink-primary font-medium">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="text-ink-muted">Phone: {addr.phone}</p>
                  </label>
                ))}
              </div>
            )}
          </Card>

          {/* 2. Shipping Method */}
          <Card title="2. Delivery Options">
            {shippingMethods.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                Pan-India shipping is being finalized. Delivery confirmation will follow store shipping policy.
              </p>
            ) : (
              <div className="space-y-2.5">
                {shippingMethods.map((m) => (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-editorial border p-3.5 text-xs ${
                      selectedShippingMethodId === m.id
                        ? 'border-brand-forest bg-brand-forest/5'
                        : 'border-border-soft'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="shipping-method"
                        checked={selectedShippingMethodId === m.id}
                        onChange={() => setSelectedShippingMethodId(m.id)}
                        className="accent-brand-forest"
                      />
                      <div>
                        <p className="font-semibold text-sm text-ink-primary">{m.name}</p>
                        {m.estimated_delivery_text && <p className="text-ink-muted">{m.estimated_delivery_text}</p>}
                      </div>
                    </div>
                    <span className="font-semibold text-sm text-ink-primary">{formatINR(m.flat_rate)}</span>
                  </label>
                ))}
              </div>
            )}
          </Card>

          {/* 3. Payment Method Abstraction */}
          <Card title="3. Payment Method">
            <div className="space-y-2.5 text-sm">
              <label
                className={`flex items-center justify-between rounded-editorial border p-4 ${
                  codEnabled && !pendingRetryOrderId
                    ? paymentMethod === 'cod'
                      ? 'cursor-pointer border-brand-forest bg-brand-forest/5'
                      : 'cursor-pointer border-border-soft hover:bg-surface-warm/40'
                    : 'opacity-60 border-border-soft bg-surface-warm/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment-method"
                    checked={paymentMethod === 'cod'}
                    disabled={!codEnabled || Boolean(pendingRetryOrderId)}
                    onChange={() => selectPaymentMethod('cod')}
                    className="accent-brand-forest"
                  />
                  <div>
                    <p className="font-semibold text-ink-primary">Cash on Delivery (COD)</p>
                    <p className="text-xs text-ink-secondary">
                      {pendingRetryOrderId
                        ? `Disabled while retrying online order ${pendingRetryOrderNumber || ''}. Complete online payment or switch to a new order below.`
                        : codEnabled
                          ? 'Pay in cash or UPI upon delivery.'
                          : 'Currently disabled in store settings.'}
                    </p>
                  </div>
                </div>
                {Number(shipping.cod_fee) > 0 && <span className="text-xs font-medium">+{formatINR(shipping.cod_fee)}</span>}
              </label>

              {pendingRetryOrderId && codEnabled && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={resetPendingRetryToNewOrder}
                    className="text-xs font-medium text-brand-forest hover:underline"
                  >
                    Abandon retry for {pendingRetryOrderNumber || 'unpaid order'} &amp; switch to Cash on Delivery
                  </button>
                </div>
              )}

              {[
                ['upi', 'UPI (GPay, PhonePe, BHIM)', 'Instant payment via Razorpay Checkout'],
                ['card', 'Credit & Debit Cards', 'Visa, Mastercard, RuPay via Razorpay'],
                ['netbanking', 'Net Banking', 'Supported Indian banks via Razorpay'],
              ].map(([key, label, sub]) => (
                <label
                  key={key}
                  className={`flex items-center justify-between rounded-editorial border p-4 transition-colors ${
                    razorpayEnabled
                      ? paymentMethod === key
                        ? 'cursor-pointer border-brand-forest bg-brand-forest/5'
                        : 'cursor-pointer border-border-soft hover:bg-surface-warm/40'
                      : 'opacity-60 border-border-soft bg-surface-warm/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="payment-method"
                      checked={paymentMethod === key}
                      disabled={!razorpayEnabled}
                      onChange={() => selectPaymentMethod(key)}
                      className="accent-brand-forest"
                    />
                    <div>
                      <p className="font-medium text-ink-primary">{label}</p>
                      <p className="text-xs text-ink-muted">
                        {razorpayEnabled ? sub : 'Disabled in store payment settings'}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-forest">
                    {razorpayEnabled ? 'Razorpay' : 'Disabled'}
                  </span>
                </label>
              ))}
            </div>
          </Card>

          <Card title="4. Billing GSTIN &amp; Order Notes (Optional)">
            <div className="space-y-4">
              {gst?.is_gst_registered && (
                <FormField label="Customer GSTIN (for B2B GST Invoice, optional)">
                  <Input
                    maxLength={15}
                    value={customerGstin}
                    onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                    placeholder="15-character GSTIN if claiming input tax credit"
                  />
                </FormField>
              )}
              <FormField label="Order / Delivery Notes">
                <Textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Delivery instructions or note for your order..."
                />
              </FormField>
            </div>
          </Card>
        </div>

        {/* Right Summary Column */}
        <aside className="lg:col-span-4 space-y-5">
          <Card title="Order Summary">
            <form onSubmit={handleApplyCoupon} className="flex gap-2 mb-4">
              <div className="relative flex-1">
                <Ticket className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
                <Input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="secondary">Apply</Button>
            </form>

            {appliedCouponCode && (
              <div className="mb-4 flex items-center justify-between rounded-editorial bg-status-success/10 px-3 py-2 text-xs text-status-success">
                <span className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {appliedCouponCode} applied
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCouponCode('');
                    setCouponInput('');
                  }}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-2 border-t border-border-soft pt-3 text-sm">
              <div className="flex justify-between text-ink-secondary">
                <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                <span>{formatINR(preview?.subtotal ?? 0)}</span>
              </div>
              {Number(preview?.discount_total || 0) > 0 && (
                <div className="flex justify-between text-status-success">
                  <span>Coupon Discount</span>
                  <span>-{formatINR(preview.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-secondary">
                <span>Shipping {preview?.cod_fee > 0 ? '& COD Fee' : ''}</span>
                <span>{formatINR(preview?.shipping_charge ?? 0)}</span>
              </div>
              {preview?.is_gst_registered && Number(preview?.tax_total || 0) > 0 && (
                <div className="space-y-1 text-xs text-ink-muted border-t border-border-soft/60 pt-2">
                  <p className="font-medium text-ink-secondary">
                    GST Breakdown ({preview.pricing_tax_mode === 'inclusive' ? 'Included in price' : 'Added'})
                  </p>
                  {Number(preview.cgst_total) > 0 && (
                    <div className="flex justify-between">
                      <span>CGST</span>
                      <span>{formatINR(preview.cgst_total)}</span>
                    </div>
                  )}
                  {Number(preview.sgst_total) > 0 && (
                    <div className="flex justify-between">
                      <span>SGST</span>
                      <span>{formatINR(preview.sgst_total)}</span>
                    </div>
                  )}
                  {Number(preview.igst_total) > 0 && (
                    <div className="flex justify-between">
                      <span>IGST</span>
                      <span>{formatINR(preview.igst_total)}</span>
                    </div>
                  )}
                </div>
              )}
              <div className="flex justify-between border-t border-border-soft pt-3 text-base font-semibold text-ink-primary">
                <span>Total Payable</span>
                <span>{formatINR(preview?.grand_total ?? 0)}</span>
              </div>
            </div>

            <Button
              size="lg"
              loading={placing || verifyingPayment}
              disabled={
                verifyingPayment ||
                !selectedAddressId ||
                Boolean(previewError) ||
                (paymentMethod === 'cod' ? !codEnabled : !razorpayEnabled)
              }
              onClick={handlePlaceOrder}
              className="w-full mt-5"
            >
              {paymentMethod === 'cod'
                ? 'Place Order (COD)'
                : pendingRetryOrderId
                  ? `Retry Payment (${formatINR(preview?.grand_total ?? 0)})`
                  : `Pay ${formatINR(preview?.grand_total ?? 0)} with Razorpay`}
            </Button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-forest" />
              Totals and stock are verified securely on the server.
            </p>
          </Card>
        </aside>
      </div>

      <Modal open={addrModal} onClose={() => setAddrModal(false)} title="Add Delivery Address">
        <form onSubmit={handleCreateAddress} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Recipient Name" required>
              <Input required value={addrForm.recipient_name} onChange={(e) => setAddrForm((p) => ({ ...p, recipient_name: e.target.value }))} />
            </FormField>
            <FormField label="Phone" required>
              <Input required value={addrForm.phone} onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))} />
            </FormField>
            <FormField label="Address Line 1" required className="sm:col-span-2">
              <Input required value={addrForm.address_line_1} onChange={(e) => setAddrForm((p) => ({ ...p, address_line_1: e.target.value }))} />
            </FormField>
            <FormField label="City" required>
              <Input required value={addrForm.city} onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))} />
            </FormField>
            <FormField label="State" required>
              <Input required value={addrForm.state} onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))} />
            </FormField>
            <FormField label="6-Digit PIN Code" required>
              <Input required maxLength={6} value={addrForm.pincode} onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddrModal(false)}>Cancel</Button>
            <Button type="submit" loading={savingAddr}>Save Address</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
