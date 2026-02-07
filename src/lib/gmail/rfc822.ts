type BuildRawEmailArgs = {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  bodyHtml?: string;
  inReplyTo?: string | null;
  references?: string | null;
  attachments?: {
    filename: string;
    mimeType: string;
    contentBase64: string;
    disposition?: "attachment" | "inline";
    contentId?: string | null;
  }[];
};

function toBase64Url(input: Buffer): string {
  return input
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function wrapBase64Lines(base64: string, lineLength = 76): string {
  const clean = base64.replace(/\s+/g, "");
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += lineLength) {
    parts.push(clean.slice(i, i + lineLength));
  }
  return parts.join("\r\n");
}

function escapeHeaderText(input: string): string {
  // Prevent header injection / broken formatting.
  return input.replaceAll("\r", " ").replaceAll("\n", " ");
}

function makeBoundary(prefix: string): string {
  return `${prefix}_${Date.now().toString(16)}_${Math.random().toString(16).slice(2)}`;
}

export function buildRawEmailBase64Url({
  to,
  cc,
  bcc,
  subject,
  body,
  bodyHtml,
  inReplyTo,
  references,
  attachments,
}: BuildRawEmailArgs): string {
  const lines: string[] = [];
  const html = (bodyHtml ?? "").trim();
  const hasHtml = Boolean(html);
  const inlineAttachments = (attachments ?? []).filter(
    (a) => (a.disposition ?? "attachment") === "inline" && a.contentId,
  );
  const fileAttachments = (attachments ?? []).filter(
    (a) => (a.disposition ?? "attachment") !== "inline",
  );
  const hasAnyAttachments = inlineAttachments.length > 0 || fileAttachments.length > 0;

  lines.push(`To: ${escapeHeaderText(to)}`);
  if (cc) lines.push(`Cc: ${escapeHeaderText(cc)}`);
  if (bcc) lines.push(`Bcc: ${escapeHeaderText(bcc)}`);
  lines.push(`Subject: ${escapeHeaderText(subject)}`);
  lines.push("MIME-Version: 1.0");

  if (inReplyTo) lines.push(`In-Reply-To: ${inReplyTo}`);
  if (references) lines.push(`References: ${references}`);

  if (!hasAnyAttachments && !hasHtml) {
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push("Content-Transfer-Encoding: 7bit");
    lines.push("");
    lines.push(body);
    lines.push("");
  } else if (!hasAnyAttachments && hasHtml) {
    const boundaryAlt = makeBoundary("alt");
    lines.push(`Content-Type: multipart/alternative; boundary="${boundaryAlt}"`);
    lines.push("");

    // text/plain
    lines.push(`--${boundaryAlt}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push("Content-Transfer-Encoding: 7bit");
    lines.push("");
    lines.push(body);
    lines.push("");

    // text/html (+ inline images if any)
    lines.push(`--${boundaryAlt}`);
    if (inlineAttachments.length === 0) {
      lines.push('Content-Type: text/html; charset="UTF-8"');
      lines.push("Content-Transfer-Encoding: 7bit");
      lines.push("");
      lines.push(html);
      lines.push("");
    } else {
      const boundaryRelated = makeBoundary("related");
      lines.push(`Content-Type: multipart/related; boundary="${boundaryRelated}"`);
      lines.push("");

      lines.push(`--${boundaryRelated}`);
      lines.push('Content-Type: text/html; charset="UTF-8"');
      lines.push("Content-Transfer-Encoding: 7bit");
      lines.push("");
      lines.push(html);
      lines.push("");

      for (const att of inlineAttachments) {
        const filename = escapeHeaderText(att.filename || "image");
        const mimeType = escapeHeaderText(att.mimeType || "application/octet-stream");
        const cid = escapeHeaderText(att.contentId || makeBoundary("cid"));

        lines.push(`--${boundaryRelated}`);
        lines.push(`Content-Type: ${mimeType}; name="${filename}"`);
        lines.push(`Content-Disposition: inline; filename="${filename}"`);
        lines.push(`Content-ID: <${cid}>`);
        lines.push("Content-Transfer-Encoding: base64");
        lines.push("");
        lines.push(wrapBase64Lines(att.contentBase64 || ""));
        lines.push("");
      }

      lines.push(`--${boundaryRelated}--`);
      lines.push("");
    }

    lines.push(`--${boundaryAlt}--`);
    lines.push("");
  } else {
    const boundaryMixed = makeBoundary("mixed");
    lines.push(`Content-Type: multipart/mixed; boundary="${boundaryMixed}"`);
    lines.push("");

    // Body (plain or alternative)
    lines.push(`--${boundaryMixed}`);
    if (!hasHtml) {
      lines.push('Content-Type: text/plain; charset="UTF-8"');
      lines.push("Content-Transfer-Encoding: 7bit");
      lines.push("");
      lines.push(body);
      lines.push("");
    } else {
      const boundaryAlt = makeBoundary("alt");
      lines.push(`Content-Type: multipart/alternative; boundary="${boundaryAlt}"`);
      lines.push("");

      // text/plain
      lines.push(`--${boundaryAlt}`);
      lines.push('Content-Type: text/plain; charset="UTF-8"');
      lines.push("Content-Transfer-Encoding: 7bit");
      lines.push("");
      lines.push(body);
      lines.push("");

      // text/html (+ inline images if any)
      lines.push(`--${boundaryAlt}`);
      if (inlineAttachments.length === 0) {
        lines.push('Content-Type: text/html; charset="UTF-8"');
        lines.push("Content-Transfer-Encoding: 7bit");
        lines.push("");
        lines.push(html);
        lines.push("");
      } else {
        const boundaryRelated = makeBoundary("related");
        lines.push(`Content-Type: multipart/related; boundary="${boundaryRelated}"`);
        lines.push("");

        lines.push(`--${boundaryRelated}`);
        lines.push('Content-Type: text/html; charset="UTF-8"');
        lines.push("Content-Transfer-Encoding: 7bit");
        lines.push("");
        lines.push(html);
        lines.push("");

        for (const att of inlineAttachments) {
          const filename = escapeHeaderText(att.filename || "image");
          const mimeType = escapeHeaderText(att.mimeType || "application/octet-stream");
          const cid = escapeHeaderText(att.contentId || makeBoundary("cid"));

          lines.push(`--${boundaryRelated}`);
          lines.push(`Content-Type: ${mimeType}; name="${filename}"`);
          lines.push(`Content-Disposition: inline; filename="${filename}"`);
          lines.push(`Content-ID: <${cid}>`);
          lines.push("Content-Transfer-Encoding: base64");
          lines.push("");
          lines.push(wrapBase64Lines(att.contentBase64 || ""));
          lines.push("");
        }

        lines.push(`--${boundaryRelated}--`);
        lines.push("");
      }

      lines.push(`--${boundaryAlt}--`);
      lines.push("");
    }

    for (const att of fileAttachments) {
      const filename = escapeHeaderText(att.filename || "attachment");
      const mimeType = escapeHeaderText(att.mimeType || "application/octet-stream");

      lines.push(`--${boundaryMixed}`);
      lines.push(`Content-Type: ${mimeType}; name="${filename}"`);
      lines.push(`Content-Disposition: attachment; filename="${filename}"`);
      lines.push("Content-Transfer-Encoding: base64");
      lines.push("");
      lines.push(wrapBase64Lines(att.contentBase64 || ""));
      lines.push("");
    }

    lines.push(`--${boundaryMixed}--`);
    lines.push("");
  }

  const raw = lines.join("\r\n");
  return toBase64Url(Buffer.from(raw, "utf8"));
}

