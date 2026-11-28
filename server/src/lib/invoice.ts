import { layoutPdf, pdfEscape } from "./pdf";

const SUPPLIER = {
  legalName: "VEDORA CRUNCHY FOOD LLP",
  tagline: "Healthy crunch everyday.",
  lines: ["227, Gruham Plaza, Near Kosad BRTS", "New Kosad Road, Surat, Gujarat 394107", "India"],
  email: "info@vedoracrunchyfood.com",
  emails: ["info@vedoracrunchyfood.com", "vedoracrunchyfood@gmail.com"],
  phone: "+91 84900 01535",
  state: "Gujarat",
  stateCode: "24",
};

const STATE_CODES: Record<string, string> = {
  "andhra pradesh": "37",
  "arunachal pradesh": "12",
  assam: "18",
  bihar: "10",
  chhattisgarh: "22",
  goa: "30",
  gujarat: "24",
  haryana: "06",
  "himachal pradesh": "02",
  jharkhand: "20",
  karnataka: "29",
  kerala: "32",
  "madhya pradesh": "23",
  maharashtra: "27",
  manipur: "14",
  meghalaya: "17",
  mizoram: "15",
  nagaland: "13",
  odisha: "21",
  punjab: "03",
  rajasthan: "08",
  sikkim: "11",
  "tamil nadu": "33",
  telangana: "36",
  tripura: "16",
  "uttar pradesh": "09",
  uttarakhand: "05",
  "west bengal": "19",
  delhi: "07",
  "jammu and kashmir": "01",
  ladakh: "38",
  chandigarh: "04",
  puducherry: "34",
  "dadra and nagar haveli and daman and diu": "26",
};

export type InvoiceSource = {
  orderNumber: string;
  createdAt?: Date | string;
  items: { name: string; sku: string; variantLabel?: string; quantity: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  couponCode?: string;
  paymentMethod: string;
  paymentStatus: string;
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
};

function money(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);
}

function plainMoney(value: number) {
  return `Rs ${money(value).replace(/[^\d.,]/g, "")}`;
}

function esc(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function titleCase(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function paymentLabel(method: string) {
  if (method === "cod") return "Cash on delivery";
  if (method === "online") return "Razorpay";
  return titleCase(method || "Payment");
}

function stateCode(state: string) {
  return STATE_CODES[state.trim().toLowerCase()] ?? "";
}

function belowHundred(value: number) {
  const ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  if (value < 20) return ones[value];
  return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ""}`;
}

function belowThousand(value: number) {
  if (value < 100) return belowHundred(value);
  const rest = value % 100;
  return `${belowHundred(Math.floor(value / 100))} hundred${rest ? ` ${belowHundred(rest)}` : ""}`;
}

function rupeesInWords(amount: number) {
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);
  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;
  if (crore) parts.push(`${belowThousand(crore)} crore`);
  if (lakh) parts.push(`${belowThousand(lakh)} lakh`);
  if (thousand) parts.push(`${belowThousand(thousand)} thousand`);
  if (rest) parts.push(belowThousand(rest));
  const rupeeWords = parts.length ? parts.join(" ") : "zero";
  const paiseWords = paise ? ` and ${belowHundred(paise)} paise` : "";
  return `Rupees ${rupeeWords}${paiseWords} only`;
}

function invoiceFacts(order: InvoiceSource, gstin: string) {
  const address = order.shippingAddress ?? {};
  const buyerState = address.state?.trim() || "";
  const intraState = buyerState.toLowerCase() === SUPPLIER.state.toLowerCase() || !buyerState;
  const tax = order.tax || 0;
  const half = Math.round((tax / 2) * 100) / 100;
  const cgst = intraState ? half : 0;
  const sgst = intraState ? Math.round((tax - half) * 100) / 100 : 0;
  const igst = intraState ? 0 : tax;
  const taxable = Math.max(0, (order.subtotal || 0) - (order.discount || 0));
  const buyerCode = stateCode(buyerState);
  const dated = order.createdAt ? new Date(order.createdAt) : null;
  const dateLabel = dated && !Number.isNaN(dated.getTime())
    ? dated.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "";
  return {
    address,
    buyerState,
    buyerCode,
    intraState,
    cgst,
    sgst,
    igst,
    taxable,
    dateLabel,
    gstinLabel: gstin.trim() ? gstin.trim().toUpperCase() : "To be confirmed",
    place: buyerState ? `${buyerState}${buyerCode ? ` (${buyerCode})` : ""}` : "Gujarat (24)",
  };
}

export function invoiceHtml(order: InvoiceSource, gstin = "") {
  const facts = invoiceFacts(order, gstin);
  const address = facts.address;
  const shipLines = [address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(", "), address.country].filter((line): line is string => Boolean(line));
  const rows = order.items.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td><strong>${esc(item.name)}</strong>${item.variantLabel ? `<span>${esc(item.variantLabel)}</span>` : ""}${item.sku ? `<span>SKU ${esc(item.sku)}</span>` : ""}</td>
      <td class="center">—</td>
      <td class="right">${item.quantity}</td>
      <td class="right">${money(item.unitPrice)}</td>
      <td class="right">${money(item.lineTotal)}</td>
    </tr>`).join("");
  const taxRows = facts.intraState
    ? `<tr><td>CGST</td><td class="right">${money(facts.cgst)}</td></tr><tr><td>SGST</td><td class="right">${money(facts.sgst)}</td></tr>`
    : `<tr><td>IGST</td><td class="right">${money(facts.igst)}</td></tr>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Tax invoice ${esc(order.orderNumber)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #F8F4E9; color: #202820; font-family: Palatino, "Palatino Linotype", Georgia, serif; }
    .sheet { max-width: 820px; margin: 20px auto; background: #fff; border: 1px solid #EFE7D5; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 28px; padding: 28px 32px 18px; }
    .meta { flex: 0 0 270px; }
    h1 { margin: 0; color: #123B20; font-weight: normal; font-size: 28px; letter-spacing: 0.06em; line-height: 1.05; }
    .tag { margin: 8px 0 0; color: #C79520; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; }
    .seller { margin: 14px 0 0; font-size: 13px; line-height: 1.55; color: #202820; }
    .badge { display: inline-block; background: #123B20; color: #F8F4E9; font-family: Arial, sans-serif; font-size: 11px; letter-spacing: 0.18em; padding: 7px 12px; }
    .meta { text-align: right; }
    .meta h2 { margin: 12px 0 0; color: #123B20; font-weight: normal; font-size: 20px; letter-spacing: 0.02em; white-space: nowrap; }
    .meta p { margin: 6px 0 0; font-size: 13px; line-height: 1.45; }
    .gst-bar { display: flex; justify-content: space-between; gap: 16px; padding: 12px 32px; background: #F8F4E9; border-top: 1px solid #EFE7D5; border-bottom: 4px solid #123B20; font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 0.04em; }
    .gst-bar strong { color: #123B20; letter-spacing: 0.14em; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #EFE7D5; }
    .party { padding: 18px 32px 20px; }
    .party + .party { border-left: 1px solid #EFE7D5; }
    .label { margin: 0 0 8px; color: #C79520; font-family: Arial, sans-serif; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; }
    .party p { margin: 0; font-size: 14px; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #123B20; color: #F8F4E9; font-family: Arial, sans-serif; font-size: 10px; font-weight: normal; letter-spacing: 0.12em; text-align: left; padding: 10px 12px; }
    th:nth-child(3), td:nth-child(3) { text-align: center; }
    th:nth-child(n+4), td:nth-child(n+4) { text-align: right; }
    td { padding: 12px; border-bottom: 1px solid #EFE7D5; vertical-align: top; font-size: 14px; }
    td span { display: block; margin-top: 2px; color: #5c665e; font-size: 12px; }
    .right { text-align: right; }
    .center { text-align: center; color: #5c665e; }
    .summary { display: grid; grid-template-columns: 1.3fr 0.7fr; }
    .words, .totals { padding: 18px 32px 22px; }
    .totals { border-left: 1px solid #EFE7D5; }
    .totals table td { border: 0; padding: 5px 0; }
    .grand td { padding-top: 10px; color: #123B20; font-size: 18px; }
    .note { margin: 12px 0 0; color: #5c665e; font-size: 12px; line-height: 1.45; }
    .foot { display: grid; grid-template-columns: 1.15fr 0.85fr; border-top: 1px solid #EFE7D5; }
    .foot div { padding: 18px 32px 28px; }
    .sign { text-align: right; }
    .sign .line { margin-top: 48px; border-top: 1px solid #123B20; padding-top: 6px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #123B20; }
    @media print {
      body { background: #fff; }
      .sheet { margin: 0; border: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <article class="sheet">
    <header class="head">
      <div>
        <h1>${SUPPLIER.legalName}</h1>
        <p class="tag">${SUPPLIER.tagline}</p>
        <p class="seller">${SUPPLIER.lines.join("<br>")}<br>${SUPPLIER.emails.join("<br>")}<br>${SUPPLIER.phone}</p>
      </div>
      <div class="meta">
        <span class="badge">TAX INVOICE</span>
        <h2>${esc(order.orderNumber)}</h2>
        <p>${esc(facts.dateLabel)}</p>
        <p>Place of supply: ${esc(facts.place)}</p>
        <p>${esc(paymentLabel(order.paymentMethod))} · ${esc(titleCase(order.paymentStatus || "pending"))}</p>
      </div>
    </header>
    <p class="gst-bar"><span><strong>GSTIN</strong> ${esc(facts.gstinLabel)}</span><span>State ${SUPPLIER.state} · Code ${SUPPLIER.stateCode}</span></p>
    <section class="parties">
      <div class="party">
        <p class="label">Bill to</p>
        <p><strong>${esc(address.fullName || "Customer")}</strong><br>${shipLines.map((line) => esc(line)).join("<br>")}${address.phone ? `<br>${esc(address.phone)}` : ""}</p>
      </div>
      <div class="party">
        <p class="label">Ship to</p>
        <p><strong>${esc(address.fullName || "Customer")}</strong><br>${shipLines.map((line) => esc(line)).join("<br>")}${address.phone ? `<br>${esc(address.phone)}` : ""}</p>
      </div>
    </section>
    <table>
      <thead>
        <tr><th>#</th><th>Description</th><th>HSN</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">Amount</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <section class="summary">
      <div class="words">
        <p class="label">Amount in words</p>
        <p>${esc(rupeesInWords(order.total))}</p>
        ${order.couponCode ? `<p class="note">Coupon ${esc(order.couponCode)}</p>` : ""}
        <p class="note">${order.tax ? "GST is split as CGST and SGST for a supply inside Gujarat, and as IGST for a supply outside Gujarat." : "No GST rate is saved on these products, so tax on this invoice is ₹0.00. The GSTIN is printed once the company registration number is confirmed."}</p>
      </div>
      <div class="totals">
        <table>
          <tr><td>Taxable value</td><td class="right">${money(facts.taxable)}</td></tr>
          ${order.discount ? `<tr><td>Discount</td><td class="right">− ${money(order.discount)}</td></tr>` : ""}
          ${taxRows}
          <tr><td>Shipping</td><td class="right">${money(order.shipping)}</td></tr>
          <tr class="grand"><td>Total</td><td class="right">${money(order.total)}</td></tr>
        </table>
      </div>
    </section>
    <footer class="foot">
      <div>
        <p class="label">Declaration</p>
        <p>This is a computer-generated tax invoice for goods supplied by ${SUPPLIER.legalName}. HSN codes will be printed when they are confirmed for each product.</p>
      </div>
      <div class="sign">
        <p>For ${SUPPLIER.legalName}</p>
        <p class="line">Authorised signatory</p>
      </div>
    </footer>
  </article>
</body>
</html>`;
}

function drawText(font: "F1" | "F2", size: number, x: number, y: number, value: string, color = "0.125 0.157 0.125") {
  return `${color} rg\nBT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(value.slice(0, 90))}) Tj ET`;
}

export function invoicePdf(order: InvoiceSource, gstin = "") {
  const facts = invoiceFacts(order, gstin);
  const address = facts.address;
  const ship = [address.fullName || "Customer", address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(", "), address.phone].filter((line): line is string => Boolean(line));
  const commands = [
    "0.071 0.231 0.125 rg",
    "36 748 523 58 re f",
    "0.780 0.584 0.125 rg",
    "36 744 523 4 re f",
    drawText("F2", 14, 48, 778, SUPPLIER.legalName, "0.973 0.957 0.914"),
    drawText("F1", 8, 48, 762, SUPPLIER.tagline, "0.973 0.957 0.914"),
    drawText("F2", 9, 400, 778, "TAX INVOICE", "0.973 0.957 0.914"),
    drawText("F1", 9, 48, 720, SUPPLIER.lines[0]),
    drawText("F1", 9, 48, 708, SUPPLIER.lines[1]),
    drawText("F1", 9, 48, 696, `${SUPPLIER.emails.join("  ·  ")}    ${SUPPLIER.phone}`),
    drawText("F2", 10, 48, 676, `GSTIN  ${facts.gstinLabel}`),
    drawText("F1", 9, 48, 662, `State ${SUPPLIER.state}  ·  Code ${SUPPLIER.stateCode}`),
    drawText("F2", 11, 380, 720, order.orderNumber),
    drawText("F1", 9, 380, 706, facts.dateLabel),
    drawText("F1", 9, 380, 692, `Place of supply: ${facts.place}`),
    drawText("F1", 9, 380, 678, `${paymentLabel(order.paymentMethod)}  ·  ${titleCase(order.paymentStatus || "pending")}`),
    "0.945 0.906 0.835 rg",
    "36 628 523 16 re f",
    drawText("F2", 8, 48, 633, "BILL TO / SHIP TO", "0.071 0.231 0.125"),
  ];
  ship.forEach((line, index) => commands.push(drawText("F1", 9, 48, 612 - index * 13, line)));
  const tableTop = 612 - ship.length * 13 - 18;
  commands.push(
    "0.071 0.231 0.125 rg",
    `36 ${tableTop} 523 16 re f`,
    drawText("F2", 8, 44, tableTop + 4, "DESCRIPTION", "0.973 0.957 0.914"),
    drawText("F2", 8, 300, tableTop + 4, "HSN", "0.973 0.957 0.914"),
    drawText("F2", 8, 360, tableTop + 4, "QTY", "0.973 0.957 0.914"),
    drawText("F2", 8, 410, tableTop + 4, "RATE", "0.973 0.957 0.914"),
    drawText("F2", 8, 490, tableTop + 4, "AMOUNT", "0.973 0.957 0.914"),
  );
  order.items.slice(0, 8).forEach((item, index) => {
    const y = tableTop - 18 - index * 16;
    const name = `${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ""}`;
    commands.push(
      drawText("F1", 9, 44, y, name),
      drawText("F1", 9, 300, y, "-"),
      drawText("F1", 9, 360, y, String(item.quantity)),
      drawText("F1", 9, 410, y, plainMoney(item.unitPrice)),
      drawText("F1", 9, 490, y, plainMoney(item.lineTotal)),
    );
  });
  const afterRows = tableTop - 18 - Math.min(order.items.length, 8) * 16 - 16;
  const taxLines: [string, number][] = facts.intraState
    ? [["CGST", facts.cgst], ["SGST", facts.sgst]]
    : [["IGST", facts.igst]];
  const totals: [string, number][] = [
    ["Taxable value", facts.taxable],
    ...(order.discount ? [["Discount", order.discount] as [string, number]] : []),
    ...taxLines,
    ["Shipping", order.shipping],
    ["Total", order.total],
  ];
  commands.push(drawText("F2", 8, 48, afterRows, "AMOUNT IN WORDS", "0.071 0.231 0.125"));
  commands.push(drawText("F1", 9, 48, afterRows - 14, rupeesInWords(order.total)));
  totals.forEach(([label, value], index) => {
    const y = afterRows - index * 14;
    commands.push(drawText(label === "Total" ? "F2" : "F1", 9, 380, y, label));
    commands.push(drawText(label === "Total" ? "F2" : "F1", 9, 490, y, plainMoney(value)));
  });
  commands.push(
    "0.071 0.231 0.125 RG",
    "0.8 w",
    "380 92 m 540 92 l S",
    drawText("F1", 8, 48, 70, "Computer-generated tax invoice. HSN is printed when confirmed."),
    drawText("F1", 8, 380, 108, `For ${SUPPLIER.legalName}`),
    drawText("F1", 8, 380, 80, "Authorised signatory"),
  );
  return layoutPdf(commands.join("\n"));
}
