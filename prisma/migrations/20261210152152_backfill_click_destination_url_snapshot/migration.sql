UPDATE "click_logs" AS cl
SET "destinationUrl" = sld."destinationUrl"
FROM "short_link_domains" AS sld
WHERE cl."shortLinkDomainId" = sld."id"
  AND cl."destinationUrl" IS NULL;