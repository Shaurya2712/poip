# STATUS: COMPLETE
# fee_tables.py
# India marketplace fee constants — update these if fees change

MARKETPLACE_FEES = {
    "amazon": {
        # Amazon India referral fees by category (approximate %)
        "default_referral_pct": 0.15,        # 15% referral fee
        "fulfillment_per_unit": 35,           # FBA fulfillment ₹35 per unit (small item)
        "closing_fee": 12,                    # Fixed closing fee
        "gst_on_fee_pct": 0.18,              # 18% GST on fees
        "notes": "Amazon FBA fees vary by weight/size. These are estimates for small items under 500g."
    },
    "flipkart": {
        "default_commission_pct": 0.10,       # 10% commission
        "shipping_fee": 30,                   # ₹30 per shipment
        "collection_fee_pct": 0.02,           # 2% collection fee
        "fixed_fee": 10,                      # ₹10 fixed fee
        "gst_on_fee_pct": 0.18,
        "notes": "Flipkart fees vary by category. Home category approx 8-12%."
    },
    "meesho": {
        "commission_pct": 0.01,               # 1% commission (Meesho charges very low)
        "shipping_fee": 0,                    # Free shipping to customer
        "payment_gateway_pct": 0.02,          # 2% payment gateway
        "gst_on_fee_pct": 0.18,
        "notes": "Meesho is best for high volume, low margin products."
    }
}

def estimate_marketplace_fee(marketplace: str, selling_price: float) -> float:
    """Returns estimated total marketplace fee in ₹ for a given selling price."""
    fees = MARKETPLACE_FEES.get(marketplace, MARKETPLACE_FEES["amazon"])
    if marketplace == "amazon":
        referral = selling_price * fees["default_referral_pct"]
        total = referral + fees["fulfillment_per_unit"] + fees["closing_fee"]
        total = total * (1 + fees["gst_on_fee_pct"])
    elif marketplace == "flipkart":
        commission = selling_price * fees["default_commission_pct"]
        collection = selling_price * fees["collection_fee_pct"]
        total = commission + collection + fees["shipping_fee"] + fees["fixed_fee"]
        total = total * (1 + fees["gst_on_fee_pct"])
    elif marketplace == "meesho":
        commission = selling_price * fees["commission_pct"]
        gateway = selling_price * fees["payment_gateway_pct"]
        total = (commission + gateway) * (1 + fees["gst_on_fee_pct"])
    else:
        total = selling_price * 0.15
    return round(total, 2)
