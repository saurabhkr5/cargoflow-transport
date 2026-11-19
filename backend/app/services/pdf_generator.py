import io
from datetime import datetime
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch

def create_lr_pdf(booking, bill, customer) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=30,
        leftMargin=30,
        topMargin=25,
        bottomMargin=25
    )
    
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=15,
        leading=18,
        textColor=colors.HexColor('#111c2e'),
        fontName='Helvetica-Bold',
        alignment=1 # Center
    )
    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#556987'),
        alignment=1
    )
    section_title = ParagraphStyle(
        'SectionTitle',
        parent=styles['Normal'],
        fontSize=9,
        leading=11,
        textColor=colors.HexColor('#111c2e'),
        fontName='Helvetica-Bold'
    )
    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#222')
    )
    bold_style = ParagraphStyle(
        'DocBold',
        parent=styles['Normal'],
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#111c2e'),
        fontName='Helvetica-Bold'
    )
    
    elements = []

    copies = ["CONSIGNOR COPY", "CONSIGNEE / POD COPY"]

    for copy_idx, copy_name in enumerate(copies):
        # Header Table
        header_data = [
            [
                Paragraph("<b>CARGOFLOW TRANSPORT NETWORKS</b><br/><font size=7 color='#555'>Regd Office: Logistics Hub, Sector 4, Transport Nagar<br/>Email: operations@cargoflow.local | Support: +91 98000 12345</font>", body_style),
                Paragraph(f"<font color='#556987' size=7>COPY TYPE</font><br/><b><font color='#2563eb' size=10>{copy_name}</font></b>", ParagraphStyle('RAlign', parent=body_style, alignment=2))
            ]
        ]
        t_header = Table(header_data, colWidths=[360, 175])
        t_header.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ]))
        elements.append(t_header)
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#2563eb"), spaceAfter=6, spaceBefore=4))

        # Title Banner
        elements.append(Paragraph("LORRY RECEIPT / CONSIGNMENT NOTE", title_style))
        elements.append(Spacer(1, 4))

        # Metadata bar
        meta_data = [
            [
                Paragraph(f"<b>LR / Bill No:</b> <font color='#1e40af'>{bill.bill_number}</font>", bold_style),
                Paragraph(f"<b>Booking Date:</b> {booking.booking_date.strftime('%d-%b-%Y') if hasattr(booking.booking_date, 'strftime') else str(booking.booking_date)}", body_style),
                Paragraph(f"<b>Booking Ref:</b> {booking.booking_number}", body_style),
                Paragraph(f"<b>Payment Terms:</b> <font color='#b45309'><b>{booking.payment_terms}</b></font>", bold_style)
            ]
        ]
        t_meta = Table(meta_data, colWidths=[140, 130, 135, 130])
        t_meta.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
            ('LEFTPADDING', (0,0), (-1,-1), 6),
            ('RIGHTPADDING', (0,0), (-1,-1), 6),
        ]))
        elements.append(t_meta)
        elements.append(Spacer(1, 6))

        # Sender and Receiver Details
        party_data = [
            [
                Paragraph("<b>CONSIGNOR (SENDER)</b>", section_title),
                Paragraph("<b>CONSIGNEE (RECEIVER)</b>", section_title)
            ],
            [
                Paragraph(
                    f"<b>{booking.sender_name}</b><br/>"
                    f"Customer Code: {customer.customer_code if customer else 'N/A'}<br/>"
                    f"Mobile: {customer.mobile or 'N/A' if customer else 'N/A'}<br/>"
                    f"GSTIN: {customer.gst_number or 'Unregistered' if customer else 'Unregistered'}",
                    body_style
                ),
                Paragraph(
                    f"<b>{booking.receiver_name}</b><br/>"
                    f"Delivery Address: {booking.delivery_address}<br/>"
                    f"Destination: <b>{booking.destination_city}</b> ({booking.delivery_area})<br/>"
                    f"Receiver Mobile: {booking.receiver_mobile or 'N/A'}",
                    body_style
                )
            ]
        ]
        t_party = Table(party_data, colWidths=[267, 268])
        t_party.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (1,0), colors.HexColor('#e2e8f0')),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
            ('LEFTPADDING', (0,0), (-1,-1), 7),
            ('RIGHTPADDING', (0,0), (-1,-1), 7),
        ]))
        elements.append(t_party)
        elements.append(Spacer(1, 6))

        # Goods and Charges Table
        goods_data = [
            [
                Paragraph("<b>Packages</b>", bold_style),
                Paragraph("<b>Goods Description</b>", bold_style),
                Paragraph("<b>Weight (KG)</b>", bold_style),
                Paragraph("<b>Charge Head</b>", bold_style),
                Paragraph("<b>Amount (INR)</b>", bold_style),
            ],
            [
                Paragraph(f"{booking.quantity} Nos", body_style),
                Paragraph(booking.goods_description, body_style),
                Paragraph(f"{float(booking.weight_kg):.2f}" if booking.weight_kg else "As Charged", body_style),
                Paragraph("Basic Charge<br/>Loading / Hamali<br/>Delivery Fee", body_style),
                Paragraph(
                    f"₹ {float(booking.basic_freight):,.2f}<br/>"
                    f"₹ {float(booking.loading_charges):,.2f}<br/>"
                    f"₹ {float(booking.delivery_charges):,.2f}",
                    ParagraphStyle('RightCol', parent=body_style, alignment=2)
                )
            ],
            [
                Paragraph("<b>TOTALS</b>", bold_style),
                Paragraph("", body_style),
                Paragraph(f"<b>{float(booking.weight_kg):.2f} KG</b>" if booking.weight_kg else "<b>—</b>", bold_style),
                Paragraph("<b>TOTAL AMOUNT (INR)</b>", bold_style),
                Paragraph(f"<b>₹ {float(bill.total_freight):,.2f}</b>", ParagraphStyle('TotCol', parent=bold_style, alignment=2, textColor=colors.HexColor('#1e40af')))
            ]
        ]
        t_goods = Table(goods_data, colWidths=[55, 200, 70, 110, 100])
        t_goods.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
            ('BACKGROUND', (0,2), (-1,2), colors.HexColor('#e0f2fe')),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
            ('LEFTPADDING', (0,0), (-1,-1), 6),
            ('RIGHTPADDING', (0,0), (-1,-1), 6),
        ]))
        elements.append(t_goods)
        elements.append(Spacer(1, 6))

        # Signatures & POD declaration
        sign_data = [
            [
                Paragraph("<b>Terms & Booking Declaration:</b><br/><font size=6 color='#666'>1. Goods carried strictly at owner's risk.<br/>2. Demurrage applicable after 48 hrs of arrival.<br/>3. Payment responsible by: <b>" + booking.payer_name + "</b></font>", body_style),
                Paragraph("<b>Consignee Stamp & Signature (POD)</b><br/><br/><font size=6 color='#888'>Received cargo in good order & condition<br/>Date: ____________ Time: _________</font>", body_style),
                Paragraph("<b>For CargoFlow Transport Networks</b><br/><br/><font size=6 color='#888'>Authorized Signatory / Booking Clerk<br/>Generated: " + datetime.now().strftime('%d-%m-%Y %H:%M') + "</font>", body_style)
            ]
        ]
        t_sign = Table(sign_data, colWidths=[185, 175, 175])
        t_sign.setStyle(TableStyle([
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('LEFTPADDING', (0,0), (-1,-1), 6),
            ('RIGHTPADDING', (0,0), (-1,-1), 6),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ]))
        elements.append(t_sign)

        if copy_idx < len(copies) - 1:
            elements.append(Spacer(1, 15))
            elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#cbd5e1"), spaceAfter=15, dash=[4, 3]))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()

def create_runsheet_pdf(runsheet, items) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=25,
        leftMargin=25,
        topMargin=25,
        bottomMargin=25
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('RSTitle', parent=styles['Heading1'], fontSize=14, leading=16, textColor=colors.HexColor('#0f172a'), alignment=1)
    body_style = ParagraphStyle('RSBody', parent=styles['Normal'], fontSize=8, leading=10)
    bold_style = ParagraphStyle('RSBold', parent=styles['Normal'], fontSize=8, leading=10, fontName='Helvetica-Bold')

    elements = []
    elements.append(Paragraph("<b>CARGOFLOW TRANSPORT NETWORKS</b>", title_style))
    elements.append(Paragraph("DELIVERY RUN SHEET (DRS) / DISPATCH CHALLAN", ParagraphStyle('Sub', parent=title_style, fontSize=11, leading=13, textColor=colors.HexColor('#2563eb'))))
    elements.append(Spacer(1, 8))

    meta_table = [
        [
            Paragraph(f"<b>Runsheet No:</b> {runsheet.runsheet_number}", bold_style),
            Paragraph(f"<b>Date:</b> {runsheet.date.strftime('%d-%b-%Y') if hasattr(runsheet.date, 'strftime') else str(runsheet.date)}", body_style),
            Paragraph(f"<b>Status:</b> {runsheet.status}", bold_style)
        ],
        [
            Paragraph(f"<b>Vehicle No:</b> {runsheet.vehicle_number}", bold_style),
            Paragraph(f"<b>Driver:</b> {runsheet.driver_name} ({runsheet.driver_mobile})", body_style),
            Paragraph(f"<b>Route / Area:</b> {runsheet.route_area}", bold_style)
        ]
    ]
    t_meta = Table(meta_table, colWidths=[180, 200, 160])
    t_meta.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
    ]))
    elements.append(t_meta)
    elements.append(Spacer(1, 10))

    # Items Table
    headers = [
        Paragraph("<b>#</b>", bold_style),
        Paragraph("<b>Bill No</b>", bold_style),
        Paragraph("<b>Consignee & Address</b>", bold_style),
        Paragraph("<b>Area</b>", bold_style),
        Paragraph("<b>Pkgs</b>", bold_style),
        Paragraph("<b>Terms</b>", bold_style),
        Paragraph("<b>To-Collect (₹)</b>", bold_style),
        Paragraph("<b>Receiver Sign / POD</b>", bold_style)
    ]
    rows = [headers]
    total_pkgs = 0
    total_to_collect = 0.0

    for idx, item in enumerate(items, 1):
        bill = item.bill
        booking = bill.booking
        unpaid = float(bill.total_freight - bill.paid_amount) if booking.payment_terms == "To Pay" else 0.0
        total_pkgs += booking.quantity
        total_to_collect += unpaid

        rows.append([
            Paragraph(str(idx), body_style),
            Paragraph(f"<b>{bill.bill_number}</b>", bold_style),
            Paragraph(f"<b>{booking.receiver_name}</b><br/>{booking.delivery_address}", body_style),
            Paragraph(booking.delivery_area, body_style),
            Paragraph(str(booking.quantity), body_style),
            Paragraph(booking.payment_terms, body_style),
            Paragraph(f"₹ {unpaid:,.2f}" if unpaid > 0 else "PAID", ParagraphStyle('R', parent=body_style, alignment=2)),
            Paragraph("[  ] Delivered<br/>Sign: ________", body_style)
        ])

    rows.append([
        Paragraph("<b>TOTAL</b>", bold_style),
        Paragraph("", body_style),
        Paragraph("", body_style),
        Paragraph("", body_style),
        Paragraph(f"<b>{total_pkgs}</b>", bold_style),
        Paragraph("", body_style),
        Paragraph(f"<b>₹ {total_to_collect:,.2f}</b>", ParagraphStyle('RTot', parent=bold_style, alignment=2, textColor=colors.HexColor('#1e40af'))),
        Paragraph("", body_style)
    ])

    t_items = Table(rows, colWidths=[20, 70, 160, 65, 35, 50, 75, 75])
    t_items.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
        ('BACKGROUND', (0,-1), (-1,-1), colors.HexColor('#e0f2fe')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 4),
        ('RIGHTPADDING', (0,0), (-1,-1), 4),
    ]))
    elements.append(t_items)
    elements.append(Spacer(1, 15))

    footer_data = [
        [
            Paragraph("<b>Driver Handover Acceptance:</b><br/><br/>I have received the cargo & original bills listed above.<br/>Driver Signature: __________________", body_style),
            Paragraph("<b>Dispatch Clerk Verification:</b><br/><br/>Cargo loaded & bills handed over.<br/>Clerk Signature: __________________", body_style)
        ]
    ]
    t_footer = Table(footer_data, colWidths=[270, 270])
    t_footer.setStyle(TableStyle([
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#94a3b8')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    elements.append(t_footer)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()

def create_payment_receipt_pdf(payment, bill) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('PayTitle', parent=styles['Heading1'], fontSize=16, leading=18, textColor=colors.HexColor('#065f46'), alignment=1)
    body_style = ParagraphStyle('PayBody', parent=styles['Normal'], fontSize=9, leading=12)
    bold_style = ParagraphStyle('PayBold', parent=styles['Normal'], fontSize=9, leading=12, fontName='Helvetica-Bold')

    elements = []
    elements.append(Paragraph("<b>CARGOFLOW TRANSPORT SERVICES</b>", title_style))
    elements.append(Paragraph("OFFICIAL MONEY RECEIPT", ParagraphStyle('RSub', parent=title_style, fontSize=11, leading=14, textColor=colors.HexColor('#047857'))))
    elements.append(Spacer(1, 10))

    receipt_data = [
        [Paragraph("<b>Receipt No:</b>", bold_style), Paragraph(f"RCP-2026-{payment.id:05d}", bold_style), Paragraph("<b>Date:</b>", bold_style), Paragraph(payment.collected_at.strftime('%d-%b-%Y %H:%M'), body_style)],
        [Paragraph("<b>Against Bill No:</b>", bold_style), Paragraph(f"<b>{bill.bill_number}</b>", bold_style), Paragraph("<b>Payment Mode:</b>", bold_style), Paragraph(payment.payment_method, body_style)],
        [Paragraph("<b>Collected By:</b>", bold_style), Paragraph(payment.collected_by, body_style), Paragraph("<b>Transaction Ref:</b>", bold_style), Paragraph(payment.transaction_ref or "Cash Handover", body_style)],
        [Paragraph("<b>Amount Paid:</b>", bold_style), Paragraph(f"<b><font size=12 color='#065f46'>₹ {float(payment.amount):,.2f}</font></b>", bold_style), Paragraph("<b>Status:</b>", bold_style), Paragraph("Cash Verified" if payment.cash_verified else "Recorded", bold_style)],
        [Paragraph("<b>Total Freight:</b>", bold_style), Paragraph(f"₹ {float(bill.total_freight):,.2f}", body_style), Paragraph("<b>Balance Remaining:</b>", bold_style), Paragraph(f"₹ {float(bill.total_freight - bill.paid_amount):,.2f}", bold_style)],
    ]
    t_rec = Table(receipt_data, colWidths=[120, 160, 110, 150])
    t_rec.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f0fdf4')),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#10b981')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#a7f3d0')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    elements.append(t_rec)
    elements.append(Spacer(1, 15))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
