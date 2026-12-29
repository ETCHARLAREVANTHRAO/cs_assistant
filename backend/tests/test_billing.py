from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes import billing


@pytest.fixture
def accounts(monkeypatch, tmp_path):
    monkeypatch.setattr(billing.store, "_local_path", lambda: tmp_path / "billing.sqlite3")
    monkeypatch.delenv("BILLING_CHECKOUT_ENABLED", raising=False)
    monkeypatch.delenv("RAZORPAY_KEY_ID", raising=False)
    monkeypatch.delenv("RAZORPAY_KEY_SECRET", raising=False)
    for plan in billing.PRICES:
        monkeypatch.delenv(f"BILLING_{plan.upper()}_BENEFITS", raising=False)

    def client(uid):
        app = FastAPI()
        app.include_router(billing.router)
        app.dependency_overrides[billing.verify_token] = lambda: uid
        return TestClient(app)

    return client("alice"), client("bob")


@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setenv("BILLING_STUDENT_BENEFITS", "Student workshop")
    monkeypatch.setenv("BILLING_PRO_BENEFITS", "Pro workshop")
    monkeypatch.setenv("BILLING_CHECKOUT_ENABLED", "true")
    monkeypatch.setenv("RAZORPAY_KEY_ID", "example")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "example")
    link = {"id": "plink_1", "short_url": "https://rzp.io/i/test", "status": "created"}
    payment = {
        "id": "pay_1", "status": "captured", "captured": True, "amount_refunded": 0,
        "currency": "INR", "amount": 14900, "created_at": int(datetime.now(UTC).timestamp()),
    }

    def gateway(path, body=None):
        if path == "payment_links":
            link.update(body)
            return link
        if path == "payment_links/plink_1":
            return link
        assert path == "payments/pay_1"
        return payment

    monkeypatch.setattr(billing, "_razorpay", gateway)
    return link, payment


def test_unconfigured_billing_fails_closed(accounts):
    user, _ = accounts
    assert user.get("/billing").json() == {
        "plan_id": "free", "expires_at": None, "invoices": [],
        "checkout_available": False, "pending": None,
        "daily_messages": 50, "monthly_tokens": 100_000, "benefits": {},
    }
    assert user.post("/billing/checkout", json={"plan_id": "student", "cycle": "monthly"}).status_code == 503
    assert user.post("/billing/verify", json={"plan_id": "pro", "status": "captured"}).json()["plan_id"] == "free"


def test_only_plans_with_configured_benefits_can_be_purchased(accounts, provider, monkeypatch):
    user, _ = accounts
    summary = user.get("/billing").json()
    assert summary["benefits"] == {"student": "Student workshop", "pro": "Pro workshop"}
    assert user.post("/billing/checkout", json={"plan_id": "research", "cycle": "monthly"}).status_code == 503
    monkeypatch.delenv("BILLING_STUDENT_BENEFITS")
    monkeypatch.delenv("BILLING_PRO_BENEFITS")
    assert user.get("/billing").json()["checkout_available"] is False


def test_inquiry_is_persisted_only_for_the_authenticated_user(accounts):
    user, _ = accounts
    form = {
        "institutionName": "Engineering", "contactPerson": "Alice",
        "email": "a@example.org", "teamSize": "25-50", "message": "Please quote.",
    }
    assert user.post("/billing/inquiries", json={**form, "user_id": "bob"}).status_code == 422
    assert user.post("/billing/inquiries", json={**form, "email": "bad"}).status_code == 422
    response = user.post("/billing/inquiries", json=form)
    assert response.status_code == 201
    saved = billing.store.get("billing_inquiries", response.json()["id"])
    assert saved["user_id"] == "alice"
    assert form.items() <= saved.items()


def test_only_verified_payment_grants_the_purchaser_access(accounts, provider):
    user, other = accounts
    link, payment = provider
    plan = {"plan_id": "student", "cycle": "monthly"}
    assert user.post("/billing/checkout", json={**plan, "amount": 1}).status_code == 422
    assert user.post("/billing/checkout", json=plan).status_code == 200
    assert user.post("/billing/checkout", json=plan).status_code == 409
    assert user.post("/billing/verify").status_code == 409
    assert link["amount"] == 14900
    link.update(status="paid", amount_paid=14900, payments=[{"status": "captured", "payment_id": "pay_1"}])
    for data, field, invalid in (
        (link, "reference_id", "wrong"), (link, "amount_paid", 1), (link, "currency", "USD"),
        (payment, "captured", False), (payment, "amount_refunded", 1), (payment, "amount", 1),
    ):
        previous = data[field]
        data[field] = invalid
        assert user.post("/billing/verify").status_code == 409
        assert user.get("/billing").json()["invoices"] == []
        data[field] = previous
    assert other.post("/billing/verify", json=payment).json()["plan_id"] == "free"
    result = user.post("/billing/verify").json()
    assert result["plan_id"] == "student"
    assert result["pending"] is None
    assert result["invoices"][0]["id"] == "pay_1"
    assert len(user.post("/billing/verify").json()["invoices"]) == 1
    assert other.get("/billing").json()["invoices"] == []
    assert user.post("/billing/checkout", json=plan).status_code == 409


def test_expiration_preserves_payment_history(accounts, provider):
    user, _ = accounts
    link, payment = provider
    plan = {"plan_id": "pro", "cycle": "annual"}
    user.post("/billing/checkout", json=plan)
    assert link["amount"] == 39900 * 12
    link.update(status="expired")
    assert user.post("/billing/verify").json()["pending"] is None
    assert user.post("/billing/checkout", json=plan).status_code == 200
    amount = link["amount"]
    link.update(status="paid", amount_paid=amount, payments=[{"status": "captured", "payment_id": "pay_1"}])
    payment.update(amount=amount, created_at=int((datetime.now(UTC) - timedelta(days=370)).timestamp()))
    result = user.post("/billing/verify").json()
    assert result["plan_id"] == "free"
    assert len(result["invoices"]) == 1
