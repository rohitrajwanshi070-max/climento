import type { EmailMessage } from "./types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(heading: string, intro: string, buttonLabel: string, url: string, outro: string): string {
  const safeUrl = escapeHtml(url);
  return [
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#101C2C">',
    `<h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(heading)}</h1>`,
    `<p style="line-height:1.6;margin:0 0 20px">${intro}</p>`,
    `<p style="margin:0 0 20px"><a href="${safeUrl}" style="background:#101C2C;color:#F8F4ED;padding:12px 22px;border-radius:999px;text-decoration:none;display:inline-block;font-weight:bold">${escapeHtml(buttonLabel)}</a></p>`,
    `<p style="line-height:1.6;font-size:14px;color:#475569;margin:0 0 8px">If the button does not work, copy this link into your browser:<br>${safeUrl}</p>`,
    `<p style="line-height:1.6;font-size:14px;color:#475569;margin:16px 0 0">${escapeHtml(outro)}</p>`,
    '<p style="font-size:14px;color:#475569;margin:16px 0 0">CLIMENTO</p>',
    "</div>",
  ].join("");
}

export function verificationEmail(input: { to: string; name: string; url: string }): EmailMessage {
  const text = [
    `Hi ${input.name},`,
    "",
    "Welcome to CLIMENTO. Confirm your email address to finish setting up your account:",
    "",
    input.url,
    "",
    "This link works for 24 hours. If you did not create an account, you can ignore this email.",
    "",
    "CLIMENTO",
  ].join("\n");
  return {
    to: input.to,
    subject: "Verify your CLIMENTO email address",
    text,
    html: layout(
      `Hi ${input.name}`,
      "Welcome to CLIMENTO. Confirm your email address to finish setting up your account.",
      "Verify my email",
      input.url,
      "This link works for 24 hours. If you did not create an account, you can ignore this email.",
    ),
  };
}

export function passwordResetEmail(input: { to: string; name: string; url: string }): EmailMessage {
  const text = [
    `Hi ${input.name},`,
    "",
    "We received a request to reset your CLIMENTO password. Choose a new one here:",
    "",
    input.url,
    "",
    "This link works for 1 hour and can be used once. If you did not ask for this, ignore this email and your password stays the same.",
    "",
    "CLIMENTO",
  ].join("\n");
  return {
    to: input.to,
    subject: "Reset your CLIMENTO password",
    text,
    html: layout(
      `Hi ${input.name}`,
      "We received a request to reset your CLIMENTO password.",
      "Choose a new password",
      input.url,
      "This link works for 1 hour and can be used once. If you did not ask for this, ignore this email and your password stays the same.",
    ),
  };
}


export function agencyInvitationEmail(input: {
  to: string;
  name: string;
  agencyName: string;
  role: string;
  url: string;
}): EmailMessage {
  const safeAgency = escapeHtml(input.agencyName);
  const safeRole = escapeHtml(input.role.toLowerCase().replace(/_/g, " "));
  const intro = `You have been invited to join <strong>${safeAgency}</strong> on CLIMENTO as a ${safeRole}. Create an account or sign in with this email address to accept the invitation.`;
  const outro = "This invitation link expires in 7 days and can only be accepted by the verified CLIMENTO account invited at this email address. If you were not expecting this invitation, you can ignore this email.";
  return {
    to: input.to,
    subject: `Invitation to join ${input.agencyName} on CLIMENTO`,
    text: [
      `Hi ${input.name},`,
      "",
      `You have been invited to join ${input.agencyName} on CLIMENTO as a ${input.role.toLowerCase().replace(/_/g, " ")}.`,
      "Create an account or sign in with the verified CLIMENTO account invited at this email address to accept:",
      "",
      input.url,
      "",
      outro,
      "",
      "CLIMENTO",
    ].join("\n"),
    html: layout(`You are invited, ${input.name}`, intro, "View invitation", input.url, outro),
  };
}
