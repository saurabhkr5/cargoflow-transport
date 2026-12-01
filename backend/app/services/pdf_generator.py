import io
import os
from datetime import datetime
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

LOGO_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "assets", "cargoflow-logo.png")
)


def _get_logo(max_width: float = 95, max_height: float = 54):
    """Return a proportional ReportLab Image flowable for the CargoFlow logo if present."""
    if not os.path.exists(LOGO_PATH):
        return Paragraph("<b>CARGOFLOW</b>", ParagraphStyle("LogoFallback", fontSize=14, textColor=colors.HexColor("#1e3a8a")))
    img = Image(LOGO_PATH)
    iw, ih = img.imageWidth, img.imageHeight
    if iw and ih:
        ratio = min(max_width / iw, max_height / ih)
        img.drawWidth = iw * ratio
        img.drawHeight = ih * ratio
    return img


def _build_brand_header(subtitle_right: str, accent_hex: str = "#2563eb"):
    """Build a clean, unified header with CargoFlow logo, company info, and document badge."""
    styles = getSampleStyleSheet()
    info_style = ParagraphStyle(
        "HeaderInfo", parent=styles["Normal"], fontSize=8, leading=11, textColor=colors.HexColor("#475569")
    )
    right_style = ParagraphStyle(
        "HeaderRight", parent=styles["Normal"], fontSize=9, leading=12, alignment=2, textColor=colors.HexColor(accent_hex)
    )
    header_table = Table(
        [
            [
                _get_logo(92, 52),
                Paragraph(
                    "<b><font size=11 color='#0f172a'>CARGOFLOW TRANSPORT</font></b><br/>"
                    "Transport Nagar, Logistics Hub, Mumbai<br/>"
                    "Phone: +91 98000 12345  |  support@cargoflow.local",
                    info_style,
                ),
                Paragraph(subtitle_right, right_style),
            ]
        ],
        colWidths=[105, 275, 155],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return header_table


def create_lr_pdf(booking, bill, customer) -> bytes:
    """Generate a simple, clean, two-copy Transport Bill (LR) PDF with CargoFlow logo."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=28, leftMargin=28, topMargin=22, bottomMargin=22
    )

    styles = getSampleStyleSheet()
    body_style = ParagraphStyle(
        "DocBody", parent=styles["Normal"], fontSize=8.5, leading=11.5, textColor=colors.HexColor("#1e293b")
    )
    bold_style = ParagraphStyle(
        "DocBold", parent=body_style, fontName="Helvetica-Bold", textColor=colors.HexColor("#0f172a")
    )
    section_hdr = ParagraphStyle(
        "SectionHdr", parent=bold_style, fontSize=8.5, textColor=colors.HexColor("#1e3a8a")
    )
    right_body = ParagraphStyle("RightBody", parent=body_style, alignment=2)
    right_bold = ParagraphStyle("RightBold", parent=bold_style, alignment=2, textColor=colors.HexColor("#1d4ed8"))

    elements = []
    copies = ["SENDER COPY", "RECEIVER & POD COPY"]
    b_date = booking.booking_date.strftime("%d-%b-%Y") if hasattr(booking.booking_date, "strftime") else str(booking.booking_date)

    for copy_idx, copy_name in enumerate(copies):
        elements.append(
            _build_brand_header(
                f"<font size=7.5 color='#64748b'>TRANSPORT BILL (LR)</font><br/><b><font size=10>{copy_name}</font></b>"
            )
        )
        elements.append(HRFlowable(width="100%", thickness=1.2, color=colors.HexColor("#2563eb"), spaceBefore=2, spaceAfter=6))

        # Simple Key Bill Details Bar
        meta_table = Table(
            [
                [
                    Paragraph(f"<b>Bill No:</b> <font color='#1d4ed8'>{bill.bill_number}</font>", bold_style),
                    Paragraph(f"<b>Date:</b> {b_date}", body_style),
                    Paragraph(f"<b>Payment:</b> <font color='#b45309'><b>{booking.payment_terms}</b></font>", bold_style),
                    Paragraph(f"<b>Paid By:</b> {booking.payer_name}", body_style),
                ]
            ],
            colWidths=[145, 115, 140, 135],
        )
        meta_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
                    ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#cbd5e1")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(meta_table)
        elements.append(Spacer(1, 6))

        # Sender & Receiver Box
        party_table = Table(
            [
                [
                    Paragraph("FROM (SENDER)", section_hdr),
                    Paragraph("TO (RECEIVER & DELIVERY ADDRESS)", section_hdr),
                ],
                [
                    Paragraph(
                        f"<b>{booking.sender_name}</b><br/>"
                        f"Customer ID: {customer.customer_code if customer else 'N/A'}<br/>"
                        f"Mobile: {booking.sender_mobile or (customer.mobile if customer and customer.mobile else 'N/A')}",
                        body_style,
                    ),
                    Paragraph(
                        f"<b>{booking.receiver_name}</b><br/>"
                        f"{booking.delivery_address}<br/>"
                        f"Area: <b>{booking.delivery_area}, {booking.destination_city}</b>  |  "
                        f"Mobile: {booking.receiver_mobile or 'N/A'}",
                        body_style,
                    ),
                ],
            ],
            colWidths=[235, 300],
        )
        party_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eff6ff")),
                    ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        elements.append(party_table)
        elements.append(Spacer(1, 6))

        # Itemized Goods Table (Each item on its own row with Qty, Packing, Rate & Amount)
        items = getattr(booking, "items", None) or []
        wt_text = f"{float(booking.weight_kg):.1f} KG" if booking.weight_kg and float(booking.weight_kg) > 0 else "—"

        goods_rows = [
            [
                Paragraph("<b>Goods / Item</b>", bold_style),
                Paragraph("<b>Packing</b>", bold_style),
                Paragraph("<b>Qty</b>", right_bold),
                Paragraph("<b>Rate</b>", right_bold),
                Paragraph("<b>Amount</b>", right_bold),
            ]
        ]

        if items:
            for it in items:
                line_amt = float(it.total_amount) if it.total_amount and float(it.total_amount) > 0 else float(it.item_rate) * int(it.quantity)
                unit_rate = float(it.item_rate) if it.item_rate and float(it.item_rate) > 0 else (line_amt / max(int(it.quantity), 1))
                goods_rows.append([
                    Paragraph(it.goods_name, body_style),
                    Paragraph(it.package_type, body_style),
                    Paragraph(str(it.quantity), right_body),
                    Paragraph(f"Rs. {unit_rate:,.2f}", right_body),
                    Paragraph(f"Rs. {line_amt:,.2f}", right_body),
                ])
        else:
            goods_rows.append([
                Paragraph(booking.goods_description, body_style),
                Paragraph("Pkg", body_style),
                Paragraph(str(booking.quantity), right_body),
                Paragraph("—", right_body),
                Paragraph(f"Rs. {float(booking.basic_freight):,.2f}", right_body),
            ])

        # Extra charges rows (shown cleanly only when > 0, or summarized)
        if float(booking.loading_charges or 0) > 0:
            goods_rows.append([
                Paragraph("Labour / Hamali Charges", body_style),
                Paragraph("—", body_style),
                Paragraph("—", right_body),
                Paragraph("—", right_body),
                Paragraph(f"Rs. {float(booking.loading_charges):,.2f}", right_body),
            ])
        if float(booking.delivery_charges or 0) > 0:
            goods_rows.append([
                Paragraph("Door Delivery Charges", body_style),
                Paragraph("—", body_style),
                Paragraph("—", right_body),
                Paragraph("—", right_body),
                Paragraph(f"Rs. {float(booking.delivery_charges):,.2f}", right_body),
            ])

        total_row_idx = len(goods_rows)
        goods_rows.append([
            Paragraph(f"<b>TOTAL</b> (Weight: {wt_text})", bold_style),
            Paragraph("", body_style),
            Paragraph(f"<b>{booking.quantity} Pkgs</b>", right_bold),
            Paragraph("<b>GRAND TOTAL</b>", right_bold),
            Paragraph(f"<b>Rs. {float(bill.total_freight):,.2f}</b>", right_bold),
        ])

        goods_table = Table(goods_rows, colWidths=[215, 85, 55, 85, 95])
        goods_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
                    ("BACKGROUND", (0, total_row_idx), (-1, total_row_idx), colors.HexColor("#eff6ff")),
                    ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(goods_table)
        elements.append(Spacer(1, 6))

        # Simple Signature Footer
        sign_table = Table(
            [
                [
                    Paragraph(
                        "<b>Notes:</b><br/><font size=7 color='#64748b'>"
                        "Goods carried at owner's risk. Please check packages at delivery.</font>",
                        body_style,
                    ),
                    Paragraph(
                        "<b>Receiver Signature / Stamp</b><br/><br/><font size=7 color='#64748b'>Date: __________  Name: __________</font>",
                        body_style,
                    ),
                    Paragraph(
                        "<b>For CargoFlow Transport</b><br/><br/><font size=7 color='#64748b'>Booking Clerk  |  "
                        + datetime.now().strftime("%d-%b-%Y %H:%M")
                        + "</font>",
                        body_style,
                    ),
                ]
            ],
            colWidths=[175, 185, 175],
        )
        sign_table.setStyle(
            TableStyle(
                [
                    ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(sign_table)

        if copy_idx < len(copies) - 1:
            elements.append(Spacer(1, 12))
            elements.append(HRFlowable(width="100%", thickness=0.8, color=colors.HexColor("#94a3b8"), dash=[4, 3], spaceAfter=12))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()


def create_runsheet_pdf(runsheet, items) -> bytes:
    """Generate a clean Driver Delivery Challan (DRS) PDF with CargoFlow logo."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=25, leftMargin=25, topMargin=22, bottomMargin=22
    )
    styles = getSampleStyleSheet()
    body_style = ParagraphStyle("RSBody", parent=styles["Normal"], fontSize=8.5, leading=11)
    bold_style = ParagraphStyle("RSBold", parent=body_style, fontName="Helvetica-Bold", textColor=colors.HexColor("#0f172a"))
    right_body = ParagraphStyle("RSRight", parent=body_style, alignment=2)
    right_bold = ParagraphStyle("RSRightBold", parent=bold_style, alignment=2, textColor=colors.HexColor("#1d4ed8"))

    elements = [
        _build_brand_header(
            f"<font size=7.5 color='#64748b'>DRIVER DELIVERY LIST</font><br/><b><font size=10>{runsheet.runsheet_number}</font></b>"
        ),
        HRFlowable(width="100%", thickness=1.2, color=colors.HexColor("#2563eb"), spaceBefore=2, spaceAfter=8),
    ]

    rs_date = runsheet.date.strftime("%d-%b-%Y") if hasattr(runsheet.date, "strftime") else str(runsheet.date)
    meta_table = Table(
        [
            [
                Paragraph(f"<b>Trip No:</b> {runsheet.runsheet_number}", bold_style),
                Paragraph(f"<b>Date:</b> {rs_date}", body_style),
                Paragraph(f"<b>Route / Area:</b> {runsheet.route_area}", bold_style),
            ],
            [
                Paragraph(f"<b>Vehicle:</b> {runsheet.vehicle_number}", bold_style),
                Paragraph(f"<b>Driver:</b> {runsheet.driver_name}", body_style),
                Paragraph(f"<b>Driver Mobile:</b> {runsheet.driver_mobile}", body_style),
            ],
        ],
        colWidths=[180, 180, 180],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(meta_table)
    elements.append(Spacer(1, 8))

    rows = [
        [
            Paragraph("<b>#</b>", bold_style),
            Paragraph("<b>Bill No</b>", bold_style),
            Paragraph("<b>Receiver & Address</b>", bold_style),
            Paragraph("<b>Area</b>", bold_style),
            Paragraph("<b>Pkgs</b>", bold_style),
            Paragraph("<b>Payment</b>", bold_style),
            Paragraph("<b>Cash to Collect</b>", right_bold),
            Paragraph("<b>Receiver Sign</b>", bold_style),
        ]
    ]
    total_pkgs = 0
    total_to_collect = 0.0

    for idx, item in enumerate(items, 1):
        bill = item.bill
        booking = bill.booking
        unpaid = float(bill.total_freight - bill.paid_amount) if booking.payment_terms == "To Pay" else 0.0
        total_pkgs += booking.quantity
        total_to_collect += unpaid

        rows.append(
            [
                Paragraph(str(idx), body_style),
                Paragraph(f"<b>{bill.bill_number}</b>", bold_style),
                Paragraph(f"<b>{booking.receiver_name}</b><br/>{booking.delivery_address}", body_style),
                Paragraph(booking.delivery_area, body_style),
                Paragraph(str(booking.quantity), body_style),
                Paragraph(booking.payment_terms, body_style),
                Paragraph(f"Rs. {unpaid:,.2f}" if unpaid > 0 else "PAID", right_body),
                Paragraph("[  ] Delivered<br/>Sign: ________", body_style),
            ]
        )

    rows.append(
        [
            Paragraph("<b>TOTAL</b>", bold_style),
            Paragraph(f"<b>{len(items)} Bills</b>", bold_style),
            Paragraph("", body_style),
            Paragraph("", body_style),
            Paragraph(f"<b>{total_pkgs}</b>", bold_style),
            Paragraph("", body_style),
            Paragraph(f"<b>Rs. {total_to_collect:,.2f}</b>", right_bold),
            Paragraph("", body_style),
        ]
    )

    t_items = Table(rows, colWidths=[22, 72, 158, 65, 35, 50, 75, 68])
    t_items.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eff6ff")),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#eff6ff")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(t_items)
    elements.append(Spacer(1, 12))

    footer_table = Table(
        [
            [
                Paragraph("<b>Driver Handover:</b><br/><br/>Received all goods & physical bills. I will return all bills to office.<br/>Driver Sign: __________________", body_style),
                Paragraph("<b>Dispatch Desk:</b><br/><br/>Verified & dispatched.<br/>Clerk Sign: __________________", body_style),
            ]
        ],
        colWidths=[272, 273],
    )
    footer_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#94a3b8")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(footer_table)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()


def create_payment_receipt_pdf(payment, bill) -> bytes:
    """Generate a simple, clean Official Payment Receipt PDF with CargoFlow logo."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=letter, rightMargin=32, leftMargin=32, topMargin=28, bottomMargin=28
    )
    styles = getSampleStyleSheet()
    body_style = ParagraphStyle("PayBody", parent=styles["Normal"], fontSize=9.5, leading=13, textColor=colors.HexColor("#1e293b"))
    bold_style = ParagraphStyle("PayBold", parent=body_style, fontName="Helvetica-Bold", textColor=colors.HexColor("#0f172a"))

    receipt_no = f"RCP-{payment.id:05d}"
    balance = max(0.0, float(bill.total_freight - bill.paid_amount))
    status_text = "Verified by Cashier" if payment.cash_verified else "Recorded (Pending Cashier Check)"

    elements = [
        _build_brand_header(
            f"<font size=8 color='#64748b'>OFFICIAL PAYMENT RECEIPT</font><br/><b><font size=11 color='#047857'>{receipt_no}</font></b>",
            accent_hex="#047857",
        ),
        HRFlowable(width="100%", thickness=1.2, color=colors.HexColor("#10b981"), spaceBefore=4, spaceAfter=12),
    ]

    receipt_data = [
        [
            Paragraph("<b>Receipt No:</b>", bold_style),
            Paragraph(f"<b>{receipt_no}</b>", bold_style),
            Paragraph("<b>Date & Time:</b>", bold_style),
            Paragraph(payment.collected_at.strftime("%d-%b-%Y %H:%M"), body_style),
        ],
        [
            Paragraph("<b>For Bill No:</b>", bold_style),
            Paragraph(f"<b>{bill.bill_number}</b>", bold_style),
            Paragraph("<b>Payment Mode:</b>", bold_style),
            Paragraph(payment.payment_method, body_style),
        ],
        [
            Paragraph("<b>Collected By:</b>", bold_style),
            Paragraph(payment.collected_by, body_style),
            Paragraph("<b>Reference No:</b>", bold_style),
            Paragraph(payment.transaction_ref or "Cash Handover", body_style),
        ],
        [
            Paragraph("<b>Amount Paid:</b>", bold_style),
            Paragraph(f"<b><font size=13 color='#047857'>Rs. {float(payment.amount):,.2f}</font></b>", bold_style),
            Paragraph("<b>Status:</b>", bold_style),
            Paragraph(status_text, body_style),
        ],
        [
            Paragraph("<b>Total Bill Amount:</b>", bold_style),
            Paragraph(f"Rs. {float(bill.total_freight):,.2f}", body_style),
            Paragraph("<b>Balance Due (Baaqi):</b>", bold_style),
            Paragraph(f"<b>Rs. {balance:,.2f}</b>", bold_style),
        ],
    ]
    t_rec = Table(receipt_data, colWidths=[115, 160, 115, 150])
    t_rec.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f0fdf4")),
                ("BOX", (0, 0), (-1, -1), 1, colors.HexColor("#10b981")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#a7f3d0")),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(t_rec)
    elements.append(Spacer(1, 18))

    sign_box = Table(
        [
            [
                Paragraph("Thank you for your payment.<br/><font size=8 color='#64748b'>This is a computer-generated receipt from CargoFlow.</font>", body_style),
                Paragraph("<b>Authorized Cashier / Receiver</b><br/><br/>__________________________", ParagraphStyle("RSign", parent=body_style, alignment=2)),
            ]
        ],
        colWidths=[320, 220],
    )
    sign_box.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "BOTTOM")]))
    elements.append(sign_box)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
