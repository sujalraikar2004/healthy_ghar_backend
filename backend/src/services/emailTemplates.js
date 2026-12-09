"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailTemplates = void 0;
const escapeHtml = (input) => input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const wrapMediCareLayout = (title, bodyHtml) => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f7f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background:#047857;padding:24px 32px;color:#ffffff;">
                <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;">MediCare</div>
                <div style="font-size:13px;color:#d1fae5;margin-top:4px;">Your Health, Our Priority</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="background:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
                Need assistance? Contact MediCare Support at support@medicare.in.<br/>
                This is an automated message from MediCare Online Pharmacy. Do not share verification codes with anyone.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
exports.emailTemplates = {
    emailVerificationOtp: (params) => ({
        subject: 'Verify your MediCare email address',
        html: wrapMediCareLayout('Verify your MediCare email', `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">Verify your email address</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Thank you for registering with MediCare. Use the one-time verification code below to verify your email and activate your account:</p>
      <div style="background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:18px;text-align:center;margin:20px 0;">
        <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#065f46;">${escapeHtml(params.otp)}</span>
      </div>
      <p style="margin:0 0 12px;font-size:14px;color:#374151;">This code expires in <strong>${params.expiryMinutes} minutes</strong> and can only be used once.</p>
      <p style="margin:0;font-size:13px;color:#6b7280;">Security notice: If you did not create a MediCare account, please ignore this email.</p>
      `),
    }),
    passwordResetOtp: (params) => ({
        subject: 'MediCare Password Reset Verification Code',
        html: wrapMediCareLayout('Password Reset Code', `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">Password Reset Request</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">We received a request to reset your MediCare password. Enter this verification code to continue:</p>
      <div style="background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:18px;text-align:center;margin:20px 0;">
        <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#065f46;">${escapeHtml(params.otp)}</span>
      </div>
      <p style="margin:0 0 12px;font-size:14px;color:#374151;">This code expires in <strong>${params.expiryMinutes} minutes</strong>.</p>
      <p style="margin:0;font-size:13px;color:#6b7280;">If you did not request a password reset, your account remains secure and you can ignore this message.</p>
      `),
    }),
    passwordChanged: (params) => ({
        subject: 'Your MediCare password was changed',
        html: wrapMediCareLayout('Password Changed', `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">Password Updated Successfully</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Your MediCare account password has been updated and active sessions on other devices have been signed out for your protection.</p>
      <p style="margin:0;font-size:13px;color:#b91c1c;">If you did not perform this change, contact support@medicare.in immediately.</p>
      `),
    }),
    staffInvitation: (params) => ({
        subject: 'Invitation to join MediCare Admin Portal',
        html: wrapMediCareLayout('MediCare Staff Invitation', `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">You are invited to MediCare Admin</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">You have been invited as staff with role(s): <strong>${escapeHtml(params.roleNames.join(', '))}</strong>.</p>
      <p style="margin:24px 0;"><a href="${escapeHtml(params.inviteUrl)}" style="display:inline-block;background:#047857;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Complete Onboarding</a></p>
      <p style="margin:0;font-size:13px;color:#6b7280;">This invitation expires in ${params.expiresHours} hours.</p>
      `),
    }),
    orderConfirmation: (params) => ({
        subject: `MediCare Order Confirmed — ${params.orderNumber}`,
        html: wrapMediCareLayout('Order Confirmation', `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">Order Received</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Your order <strong>${escapeHtml(params.orderNumber)}</strong> has been placed successfully.</p>
      <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin:16px 0;">
        <strong>Order Total:</strong> ${escapeHtml(params.currency)} ${params.grandTotal.toFixed(2)}
      </div>
      <p style="margin:0;font-size:14px;color:#4b5563;">You can track your order anytime from your MediCare account.</p>
      `),
    }),
    genericNotification: (params) => ({
        subject: `MediCare — ${params.title}`,
        html: wrapMediCareLayout(params.title, `
      <h2 style="margin:0 0 12px;font-size:20px;color:#064e3b;">${escapeHtml(params.title)}</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0;font-size:15px;line-height:1.6;">${escapeHtml(params.message)}</p>
      `),
    }),
};
