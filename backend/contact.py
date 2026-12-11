"""Deliver contact requests using the deployment's authenticated SMTP relay."""

import logging
import os
import smtplib
import ssl
from collections import deque
from email.message import EmailMessage
from threading import Lock
from time import monotonic
from typing import Annotated
from urllib.parse import unquote, urlsplit

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, StringConstraints

router = APIRouter()
logger = logging.getLogger(__name__)
recent_attempts: deque[tuple[float, str | None]] = deque()
rate_limit_lock = Lock()


class ContactRequest(BaseModel):
    email: EmailStr
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
    website: Annotated[str, StringConstraints(max_length=4000)] = ""


def reserve_attempt(client: str | None):
    with rate_limit_lock:
        now = monotonic()
        while recent_attempts and recent_attempts[0][0] <= now - 60:
            recent_attempts.popleft()
        if len(recent_attempts) >= 30 or sum(ip == client for _, ip in recent_attempts) >= 5:
            raise HTTPException(429, "Too many contact requests", headers={"Retry-After": "60"})
        recent_attempts.append((now, client))


def deliver(body: ContactRequest, relay_url: str, sender: str, recipient: str):
    relay = urlsplit(relay_url)
    if relay.scheme not in {"smtp", "smtps"} or not all((relay.hostname, relay.username, relay.password)):
        raise ValueError("Invalid SMTP relay configuration")

    mail = EmailMessage()
    mail["Subject"] = "EasyAI · Kontaktformular"
    mail["From"] = sender
    mail["To"] = recipient
    mail["Reply-To"] = body.email
    mail.set_content(body.message)

    tls = ssl.create_default_context()
    if relay.scheme == "smtps":
        connection = smtplib.SMTP_SSL(relay.hostname, relay.port or 465, timeout=8, context=tls)
    else:
        connection = smtplib.SMTP(relay.hostname, relay.port or 587, timeout=8)
    with connection:
        if relay.scheme == "smtp":
            connection.starttls(context=tls)
        connection.login(unquote(relay.username), unquote(relay.password))
        connection.send_message(mail)


@router.post("/contact", status_code=204)
def send_contact(body: ContactRequest, request: Request):
    response = Response(status_code=204, headers={"Cache-Control": "no-store"})
    if body.website:
        return response

    relay = os.getenv("CONTACT_SMTP_URL")
    sender = os.getenv("CONTACT_FROM")
    recipient = os.getenv("CONTACT_TO")
    if not (relay and sender and recipient):
        raise HTTPException(503, "Contact delivery is unavailable")

    reserve_attempt(request.client.host if request.client else None)
    try:
        deliver(body, relay, sender, recipient)
    except (OSError, ValueError) as error:
        logger.warning("Contact SMTP delivery failed (%s)", type(error).__name__)
        raise HTTPException(503, "Contact delivery is unavailable") from None
    return response
