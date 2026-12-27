-- The home map frames the first entries of the list: the three far from the rest (Navtlughi, Isani, Gldani) go to the end, so the first screen shows one compact group.
UPDATE "listed_places" SET "sort" = "sort" + 100 WHERE "source" = 'google_maps' AND "name" IN ('Room 33', 'Game House', 'Metaroom');
