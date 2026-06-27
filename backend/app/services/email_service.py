"""
Email notification service — sends trading signal alerts via SMTP (126.com).
Uses stdlib smtplib — zero extra dependencies.
"""
import logging
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from app.config import settings

logger = logging.getLogger("email_service")


def _build_signal_email(signals: list[dict]) -> str:
    """Build HTML email body for trading signals."""
    buy_count = sum(1 for s in signals if s.get("signal_type") == "buy")
    sell_count = len(signals) - buy_count

    rows_html = ""
    for s in signals:
        sig_type = s.get("signal_type", "")
        badge_color = "#16a34a" if sig_type == "buy" else "#dc2626"
        badge_bg = "#f0fdf4" if sig_type == "buy" else "#fef2f2"
        label = "买入" if sig_type == "buy" else "卖出"

        rows_html += f"""
        <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0">
                <span style="font-weight:600;color:#1e293b">{s.get('fund_name', '')}</span>
                <br><span style="font-size:12px;color:#94a3b8">{s.get('fund_code', '')}</span>
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0">
                <span style="display:inline-block;padding:2px 10px;border-radius:20px;font-size:12px;font-weight:600;color:{badge_color};background:{badge_bg}">{label}</span>
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569">
                {s.get('signal_price', '--')}
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;max-width:250px">
                {s.get('reason', '策略自动生成')}
            </td>
        </tr>"""

    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8fafc;padding:20px">
<div style="max-width:640px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,0.1);overflow:hidden">
    <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:20px 24px">
        <h2 style="color:#fff;margin:0;font-size:18px">📊 量化基金助手 — 交易信号通知</h2>
        <p style="color:#c7d2fe;margin:4px 0 0;font-size:13px">
            今日生成 <strong>{buy_count}</strong> 个买入信号, <strong>{sell_count}</strong> 个卖出信号
        </p>
    </div>
    <div style="padding:16px 24px">
        <table style="width:100%;border-collapse:collapse">
            <thead>
                <tr style="background:#f1f5f9">
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600">基金</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600">方向</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600">价格</th>
                    <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;font-weight:600">理由</th>
                </tr>
            </thead>
            <tbody>{rows_html}</tbody>
        </table>
        <p style="margin-top:16px;font-size:12px;color:#94a3b8">
            请登录 <a href="http://localhost:5173/signals" style="color:#4f46e5">量化基金助手</a> 查看详情并执行交易。
        </p>
    </div>
    <div style="background:#f8fafc;padding:12px 24px;border-top:1px solid #e2e8f0">
        <p style="font-size:11px;color:#94a3b8;margin:0">
            ⚠ 以上信号由策略自动生成，仅供参考，不构成投资建议。投资有风险，买卖需谨慎。<br>
            此邮件由系统自动发送，请勿回复。
        </p>
    </div>
</div>
</body>
</html>"""


def send_signal_email(signals: list[dict]) -> bool:
    """
    Send email notification for new trading signals.
    Batches all signals into a single HTML email.

    Args:
        signals: List of dicts with keys: fund_code, fund_name, signal_type, signal_price, reason

    Returns:
        True on success, False on failure.
    """
    if not signals:
        logger.info("No signals to email — skipping")
        return True

    if not settings.smtp_host or not settings.smtp_user or not settings.smtp_password:
        logger.warning("SMTP not configured — cannot send email")
        return False

    html_body = _build_signal_email(signals)

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"📊 量化基金助手 — {len(signals)} 条新交易信号"
    msg["From"] = settings.smtp_from or settings.smtp_user
    msg["To"] = settings.notification_email or settings.smtp_user
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15)
        server.login(settings.smtp_user, settings.smtp_password)
        server.sendmail(msg["From"], [msg["To"]], msg.as_string())
        server.quit()
        logger.info(f"Email sent to {msg['To']} with {len(signals)} signals")
        return True
    except smtplib.SMTPAuthenticationError:
        logger.error("SMTP authentication failed — check SMTP_USER / SMTP_PASSWORD")
        return False
    except Exception as e:
        logger.error(f"Failed to send email: {e}")
        return False
