
import * as cheerio from "cheerio";

export type TrustPositifResult =
  | "ALLOWED"
  | "BLOCKED"
  | "ERROR";

export function parseTrustPositifHtml(
  html: string,
  expectedDomain: string
): TrustPositifResult {
  const $ = cheerio.load(html);

  const rows = $("#daftar-block tbody tr");

  if (rows.length === 0) {
    return "ERROR";
  }

  let matchedStatus: TrustPositifResult = "ERROR";

  rows.each((_, row) => {
    const cells = $(row).find("td");

    if (cells.length < 2) return;

    const domain = $(cells[0]).text().trim().toLowerCase();
    const status = $(cells[1]).text().trim().toLowerCase();

    if (domain !== expectedDomain.toLowerCase()) return;

    if (status === "tidak ada") {
      matchedStatus = "ALLOWED";
    } else if (status === "ada") {
      matchedStatus = "BLOCKED";
    }
  });

  return matchedStatus;
}
