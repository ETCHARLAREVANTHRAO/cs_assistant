"""Prepaid plans. Only a server-verified Razorpay payment can create an invoice."""

import calendar
import os
import uuid
from datetime import UTC, datetime
from typing import Literal
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from app.core import social_store as store
from app.core.auth import verify_token
from app.core.usage_service import DAILY_LIMIT, MONTHLY_LIMIT

router = APIRouter(prefix="/billing", tags=["billing"])

PaidPlan = Literal["student", "pro", "research"]
# Prices are per billing period in paise. Annual checkout bills all 12 months once.
PRICES = {
    "student": {"monthly": 14900, "annual": 11900 * 12},
    "pro": {"monthly": 49900, "annual": 39900 * 12},
    "research": {"monthly": 99900, "annual": 79900 * 12},
}


class Checkout(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan_id: PaidPlan
    cycle: Literal["monthly", "annual"]


class PaymentLink(Checkout):
    # Keep internal order identifiers out of the checkout response.
    model_config = ConfigDict(extra="ignore")
    url: str
    amount_paise: int


class Invoice(Checkout):
    id: str
    amount_paise: int
    paid_at: datetime
    expires_at: datetime


class BillingSummary(BaseModel):
    plan_id: Literal["free", "student", "pro", "research", "institute"] = "free"
    expires_at: datetime | None = None
    invoices: list[Invoice]
    checkout_available: bool
    daily_messages: int = DAILY_LIMIT
    monthly_tokens: int = MONTHLY_LIMIT
    benefits: dict[PaidPlan, str]
    pending: PaymentLink | None = None


class Inquiry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    institutionName: str = Field(min_length=1, max_length=160)
    contactPerson: str = Field(min_length=1, max_length=120)
    email: str = Field(max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    teamSize: Literal["10-25", "25-50", "50-200", "200-1000"]
    message: str = Field(max_length=3000, default="")


def _credentials() -> tuple[str, str] | None:
    key = os.getenv("RAZORPAY_KEY_ID", "").strip()
    secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not key or not secret or os.getenv("BILLING_CHECKOUT_ENABLED") != "true":
        return None
    return key, secret


def _razorpay(path: str, body: dict | None = None) -> dict:
    credentials = _credentials()
    if not credentials:
        raise HTTPException(503, "Checkout is unavailable.")
    try:
        response = httpx.request(
            "POST" if body else "GET", f"https://api.razorpay.com/v1/{path}",
            auth=credentials, json=body, timeout=12,
        )
        response.raise_for_status()
        data = response.json()
        if isinstance(data, dict):
            return data
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Could not reach the payment provider. Please try again.") from None
    raise HTTPException(502, "Unexpected payment provider response.")


def read_billing(user_id: str) -> BillingSummary:
    account = store.get("billing_accounts", user_id) or {}
    invoices = [Invoice.model_validate(item) for item in account.get("invoices", [])]
    # Only offer plans with externally fulfilled benefits. Service quotas are shared.
    benefits = {}
    for plan in PRICES:
        description = os.getenv(f"BILLING_{plan.upper()}_BENEFITS", "").strip()
        if description:
            benefits[plan] = description
    summary = BillingSummary(
        invoices=invoices, checkout_available=bool(_credentials() and benefits),
        benefits=benefits, pending=account.get("pending"),
    )
    if invoices and invoices[0].expires_at > datetime.now(UTC):
        summary.plan_id = invoices[0].plan_id
        summary.expires_at = invoices[0].expires_at
    return summary


@router.get("")
def get_billing(response: Response, user_id: str = Depends(verify_token)) -> BillingSummary:
    response.headers["Cache-Control"] = "private, no-store"
    return read_billing(user_id)


@router.post("/checkout")
def start_checkout(body: Checkout, user_id: str = Depends(verify_token)) -> PaymentLink:
    account = read_billing(user_id)
    if not account.checkout_available or body.plan_id not in account.benefits:
        raise HTTPException(503, "This plan is unavailable.")
    if account.pending or account.plan_id != "free":
        raise HTTPException(409, "Check your current payment or wait for your plan to expire.")
    reference = uuid.uuid4().hex
    amount = PRICES[body.plan_id][body.cycle]
    link = _razorpay("payment_links", {
        "amount": amount, "currency": "INR", "accept_partial": False,
        "reference_id": reference, "description": f"{body.plan_id.title()} ({body.cycle})",
        "expire_by": int(datetime.now(UTC).timestamp()) + 1800,
    })
    url = urlsplit(link.get("short_url") or "")
    if (url.scheme != "https" or url.hostname not in {"rzp.io", "rzp.in"}
            or not link.get("id") or link.get("reference_id") != reference):
        raise HTTPException(502, "Could not create a payment link.")
    pending = PaymentLink(**body.model_dump(), url=link["short_url"], amount_paise=amount)

    def save(tx):
        data = store.get("billing_accounts", user_id, tx) or {}
        if data.get("pending") or len(data.get("invoices", [])) != len(account.invoices):
            raise HTTPException(409, "Refresh your billing details before continuing.")
        data["pending"] = {**pending.model_dump(), "reference": reference, "link_id": link["id"]}
        store.set_doc("billing_accounts", user_id, data, tx)

    store.run_transaction(save)
    return pending


def _verify_payment(order: dict, link: dict) -> Invoice:
    amount = order["amount_paise"]
    if (link.get("currency") != "INR" or link.get("amount") != amount
            or link.get("amount_paid") != amount or link.get("status") != "paid"):
        raise HTTPException(409, "Payment has not been verified. Check again after paying.")
    payment_id = next((p.get("payment_id") for p in link.get("payments") or []
                       if p.get("status") == "captured"), None)
    if not payment_id:
        raise HTTPException(409, "Awaiting payment capture.")
    payment = _razorpay(f"payments/{payment_id}")
    if (payment.get("id") != payment_id or payment.get("status") != "captured"
            or payment.get("captured") is not True or payment.get("amount_refunded") != 0
            or payment.get("currency") != "INR" or payment.get("amount") != amount
            or not payment.get("created_at")):
        raise HTTPException(409, "Could not confirm a completed payment.")
    paid = datetime.fromtimestamp(payment["created_at"], UTC)
    months = 12 if order["cycle"] == "annual" else 1
    year, month = divmod(paid.month - 1 + months, 12)
    expiry = paid.replace(year=paid.year + year, month=month + 1,
                          day=min(paid.day, calendar.monthrange(paid.year + year, month + 1)[1]))
    return Invoice(id=payment_id, plan_id=order["plan_id"], cycle=order["cycle"],
                   amount_paise=amount, paid_at=paid, expires_at=expiry)


@router.post("/verify")
def verify_payment(user_id: str = Depends(verify_token)) -> BillingSummary:
    # Never use a browser-provided payment id, amount, account or success flag.
    order = (store.get("billing_accounts", user_id) or {}).get("pending")
    if not order:
        return read_billing(user_id)
    link = _razorpay(f"payment_links/{order['link_id']}")
    if link.get("id") != order["link_id"] or link.get("reference_id") != order["reference"]:
        raise HTTPException(409, "Payment link does not match this account.")
    invoice = None if link.get("status") in {"cancelled", "expired"} else _verify_payment(order, link)

    def settle(tx):
        account = store.get("billing_accounts", user_id, tx)
        if not account or account.get("pending") != order:
            return
        account.pop("pending")
        if invoice:
            account.setdefault("invoices", []).insert(0, invoice.model_dump(mode="json"))
        store.set_doc("billing_accounts", user_id, account, tx)

    store.run_transaction(settle)
    return read_billing(user_id)


@router.post("/inquiries", status_code=201)
def submit_inquiry(body: Inquiry, user_id: str = Depends(verify_token)):
    inquiry_id = uuid.uuid4().hex
    store.set_doc("billing_inquiries", inquiry_id, {
        **body.model_dump(), "user_id": user_id, "submitted_at": datetime.now(UTC).isoformat(),
    })
    return {"id": inquiry_id}
