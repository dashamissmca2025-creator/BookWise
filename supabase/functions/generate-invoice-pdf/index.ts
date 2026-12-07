// BookWise Edge Function: Server-Side GST Tax Invoice PDF Generator
import { PDFDocument, StandardFonts, rgb } from 'https://esm.sh/pdf-lib@1.17.1';
import {
  corsHeaders,
  getServiceAdminClient,
  jsonResponse,
  ResponseError,
  verifyCallerUser,
} from '../_shared/common.ts';

function formatMoney(val: unknown) {
  const n = Number(val || 0);
  return `INR ${n.toFixed(2)}`;
}

function formatDateStr(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = getServiceAdminClient();
    const { user, profile } = await verifyCallerUser(req, adminClient);
    const roleObj = Array.isArray(profile.roles) ? profile.roles[0] : profile.roles;
    const isAdminOrStaff = Boolean(roleObj?.is_staff);

    const url = new URL(req.url);
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const orderId = String(body?.order_id || url.searchParams.get('order_id') || '').trim();
    const invoiceId = String(body?.invoice_id || url.searchParams.get('invoice_id') || '').trim();

    if (!orderId && !invoiceId) {
      return jsonResponse({ error: 'order_id or invoice_id is required.' }, 400);
    }

    let invQuery = adminClient
      .from('invoices')
      .select('*, invoice_items(*), order:orders(id, order_number, customer_id, placed_at, payment_method, payment_status)');

    invQuery = invoiceId ? invQuery.eq('id', invoiceId) : invQuery.eq('order_id', orderId);
    const { data: invoice, error: invErr } = await invQuery.maybeSingle();

    if (invErr || !invoice) {
      return jsonResponse({ error: 'Invoice has not been issued for this order yet.' }, 404);
    }

    const orderOwnerId = invoice.order?.customer_id;
    const isOwner = orderOwnerId === user.id;

    if (!isOwner) {
      if (!isAdminOrStaff) {
        return jsonResponse({ error: 'Forbidden: you cannot access another customer invoice.' }, 403);
      }
      if (roleObj?.code !== 'admin') {
        const { data: hasInvPerm } = await adminClient
          .from('user_permissions')
          .select('effect, permissions!inner(key)')
          .eq('user_id', user.id)
          .in('permissions.key', ['invoices.view', 'orders.view', 'tax.manage']);
        const { data: rolePerms } = await adminClient
          .from('role_permissions')
          .select('permissions!inner(key)')
          .eq('role_id', profile.role_id)
          .in('permissions.key', ['invoices.view', 'orders.view', 'tax.manage']);
        const denied = (hasInvPerm || []).some((p) => p.effect === 'deny');
        const allowed =
          !denied &&
          ((hasInvPerm || []).some((p) => p.effect === 'grant') || (rolePerms || []).length > 0);
        if (!allowed) {
          return jsonResponse({ error: 'Forbidden: missing invoice viewing permission.' }, 403);
        }
      }
    }

    // Build printable A4 PDF using immutable invoice snapshot data
    const pdfDoc = await PDFDocument.create();
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const forest = rgb(0.11, 0.24, 0.17);
    const ink = rgb(0.12, 0.12, 0.12);
    const muted = rgb(0.42, 0.42, 0.42);
    const border = rgb(0.84, 0.82, 0.77);

    let page = pdfDoc.addPage([595.28, 841.89]);
    let y = 795;

    const drawText = (text: string, x: number, yPos: number, size = 9.5, bold = false, color = ink) => {
      page.drawText(String(text || '').replace(/[^\x20-\x7E]/g, ' '), {
        x,
        y: yPos,
        size,
        font: bold ? fontBold : fontRegular,
        color,
      });
    };

    // Header
    drawText(invoice.seller_legal_name_snapshot || 'BOOKWISE', 40, y, 16, true, forest);
    const docTitle = invoice.invoice_type === 'bill_of_supply' ? 'BILL OF SUPPLY' : 'TAX INVOICE';
    drawText(docTitle, 420, y, 14, true, forest);
    y -= 18;

    drawText(invoice.seller_address_snapshot || 'Address Pending Admin Setup', 40, y, 8.5, false, muted);
    drawText(`Invoice #: ${invoice.invoice_number}`, 420, y, 9, true);
    y -= 13;
    drawText(
      `GSTIN: ${invoice.seller_gstin_snapshot || 'Unregistered / Not Configured'} | State: ${invoice.seller_state_snapshot || '-'} (${invoice.seller_state_code_snapshot || '-'})`,
      40,
      y,
      8.5,
      false,
      muted
    );
    drawText(`Date: ${formatDateStr(invoice.invoice_date)}`, 420, y, 8.5, false, muted);
    y -= 13;
    drawText(
      `Contact: ${[invoice.seller_email_snapshot, invoice.seller_phone_snapshot].filter(Boolean).join(' | ') || '-'}`,
      40,
      y,
      8.5,
      false,
      muted
    );
    drawText(`Order #: ${invoice.order?.order_number || '-'}`, 420, y, 8.5, false, muted);
    y -= 16;

    page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 1, color: border });
    y -= 18;

    // Customer Billing / Shipping Snapshot
    const ship = invoice.shipping_address_snapshot || {};
    const bill = invoice.billing_address_snapshot || ship;
    drawText('BILL TO / SHIP TO', 40, y, 9, true, forest);
    drawText('PAYMENT & SUPPLY DETAILS', 320, y, 9, true, forest);
    y -= 14;

    drawText(invoice.customer_name_snapshot || bill.recipient_name || '-', 40, y, 9.5, true);
    drawText(`Place of Supply: ${invoice.place_of_supply || ship.state || '-'}`, 320, y, 8.5, false, muted);
    y -= 12;

    drawText(`${bill.address_line_1 || ''}`, 40, y, 8.5, false, muted);
    drawText(`Payment Method: ${String(invoice.payment_method_snapshot || '-').toUpperCase()}`, 320, y, 8.5, false, muted);
    y -= 12;

    drawText(`${[bill.city, bill.state, bill.pincode].filter(Boolean).join(', ')}`, 40, y, 8.5, false, muted);
    drawText(`Payment Ref: ${invoice.payment_reference_snapshot || 'COD / Pending'}`, 320, y, 8.5, false, muted);
    y -= 12;

    if (invoice.customer_gstin_snapshot) {
      drawText(`Customer GSTIN: ${invoice.customer_gstin_snapshot}`, 40, y, 8.5, false, muted);
      y -= 12;
    }

    y -= 8;
    page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 1, color: border });
    y -= 16;

    // Table Header
    drawText('ITEM DESCRIPTION', 40, y, 8, true, forest);
    drawText('HSN', 235, y, 8, true, forest);
    drawText('QTY', 278, y, 8, true, forest);
    drawText('TAXABLE', 312, y, 8, true, forest);
    drawText('CGST', 378, y, 8, true, forest);
    drawText('SGST', 430, y, 8, true, forest);
    drawText('IGST', 478, y, 8, true, forest);
    drawText('TOTAL', 520, y, 8, true, forest);
    y -= 8;
    page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 0.8, color: border });
    y -= 14;

    const items = Array.isArray(invoice.invoice_items) ? invoice.invoice_items : [];
    for (const item of items) {
      if (y < 140) {
        page = pdfDoc.addPage([595.28, 841.89]);
        y = 795;
      }
      const desc = String(item.description_snapshot || 'Book').slice(0, 38);
      drawText(desc, 40, y, 8.5, true);
      drawText(item.hsn_code_snapshot || '-', 235, y, 8, false, muted);
      drawText(String(item.quantity), 282, y, 8.5);
      drawText(Number(item.taxable_value || 0).toFixed(2), 312, y, 8.5);
      drawText(Number(item.cgst_amount || 0).toFixed(2), 378, y, 8.5);
      drawText(Number(item.sgst_amount || 0).toFixed(2), 430, y, 8.5);
      drawText(Number(item.igst_amount || 0).toFixed(2), 478, y, 8.5);
      drawText(Number(item.line_total || 0).toFixed(2), 516, y, 8.5, true);
      y -= 15;
    }

    y -= 6;
    page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 0.8, color: border });
    y -= 18;

    // Totals block
    const rightX = 360;
    const valX = 485;
    const summaryRows: [string, string, boolean?][] = [
      ['Subtotal:', formatMoney(invoice.subtotal)],
      ['Discount:', `-${formatMoney(invoice.discount_total)}`],
      ['Taxable Value:', formatMoney(invoice.taxable_total)],
      ['Shipping Charge:', formatMoney(invoice.shipping_charge)],
      ['CGST Total:', formatMoney(invoice.cgst_total)],
      ['SGST Total:', formatMoney(invoice.sgst_total)],
      ['IGST Total:', formatMoney(invoice.igst_total)],
      ['Grand Total:', formatMoney(invoice.grand_total), true],
    ];

    for (const [label, val, bold] of summaryRows) {
      drawText(label, rightX, y, bold ? 10.5 : 8.8, Boolean(bold), bold ? forest : muted);
      drawText(val, valX, y, bold ? 10.5 : 8.8, Boolean(bold), bold ? forest : ink);
      y -= bold ? 18 : 13;
    }

    if (invoice.invoice_terms_snapshot) {
      y -= 10;
      drawText('Terms & Declarations:', 40, y, 8.5, true, forest);
      y -= 12;
      drawText(String(invoice.invoice_terms_snapshot).slice(0, 95), 40, y, 8, false, muted);
    }

    const pdfBytes = await pdfDoc.save();
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${invoice.invoice_number}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof ResponseError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    return jsonResponse({ error: err instanceof Error ? err.message : 'PDF generation error.' }, 500);
  }
});
