type BuildRawEmailArgs = {
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string | null;
  references?: string | null;
};

function toBase64Url(input: Buffer): string {
  return input
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function buildRawEmailBase64Url({
  to,
  subject,
  body,
  inReplyTo,
  references,
}: BuildRawEmailArgs): string {
  const lines: string[] = [];

  lines.push(`To: ${to}`);
  lines.push(`Subject: ${subject}`);
  lines.push("MIME-Version: 1.0");
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push("Content-Transfer-Encoding: 7bit");

  if (inReplyTo) lines.push(`In-Reply-To: ${inReplyTo}`);
  if (references) lines.push(`References: ${references}`);

  // Blank line separates headers from body
  lines.push("");
  lines.push(body);
  lines.push("");

  const raw = lines.join("\r\n");
  return toBase64Url(Buffer.from(raw, "utf8"));
}

