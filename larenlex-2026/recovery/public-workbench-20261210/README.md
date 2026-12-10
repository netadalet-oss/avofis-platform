# Production public workbench response snapshot — 2026-12-10

Source deployment: dpl_B3T2VVzTH695eUttPJLvcT68Vfjn. Both avofis.com and www.avofis.com alias readbacks point to that deployment. HTTP 200 on both home, form workspace and capabilities; HTTP 200 for workbench JS, export JS and CSS. Project-domain registration for www remains on the older project; attempted add returned HTTP 409 domain_already_in_use. No alias or domain deletion.

These four files preserve the UTF-8 response text received from the live public endpoints, not an asserted byte-identical copy of Vercel internal source or a complete deployable backup. Public config, credentials, response headers, user records, original root index and private sources are excluded. Existing source and publication labels unchanged.

| HTTP source | Response string length | Git blob SHA |
|---|---:|---|
| https://avofis.com/formlar | 3844 | d53ac30869095b9a5100aa303c99fbf88bed58f8 |
| https://avofis.com/workbench.mjs | 16298 | b6b3068896a5f656e5f169e3a7304371da9b1926 |
| https://avofis.com/workbench-export.mjs | 3450 | 5eeadece8053dabb8fc19b1f159ebab476302672 |
| https://avofis.com/workbench.css | 2851 | 9f6a1d8e9459bcca19f7b5c12e4074129401b4c7 |

New Node test checks source reconstruction, replacement of only nonblank slots, invalid template rejection, DOCX ZIP entry CRC32, central directory, A4 dimensions, draft warning, XML escaping, Turkish/long text and SHA-256. Test command: `node --test larenlex-2026/recovery/public-workbench-20261210/export-regression.test.mjs`. CI status must be read back; no browser, PDF or Java integration claim follows from these tests. No production deployment is requested by this commit.
