UPDATE "short_link_domains" AS sld
SET "destinationUrl" = 'https://' || d."domain" || '/'
FROM "domains" AS d
WHERE sld."domainId" = d."id"
  AND sld."destinationUrl" = '/';