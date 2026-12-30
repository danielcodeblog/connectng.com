<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:html="http://www.w3.org/TR/REC-html40"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="en">
      <head>
        <title>Connect Up — XML Sitemap</title>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
        <style type="text/css">
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: #09090b;
            color: #e4e4e7;
            margin: 0;
            padding: 32px 20px;
            line-height: 1.5;
          }
          .wrap {
            max-width: 960px;
            margin: 0 auto;
          }
          .header {
            display: flex;
            align-items: center;
            gap: 14px;
            margin-bottom: 24px;
            padding-bottom: 20px;
            border-bottom: 1px solid #27272a;
          }
          .brand-icon {
            width: 44px;
            height: 44px;
            border-radius: 10px;
            flex-shrink: 0;
          }
          h1 {
            margin: 0;
            font-size: 22px;
            font-weight: 700;
            color: #ffffff;
          }
          .subtitle {
            margin: 4px 0 0;
            font-size: 13px;
            color: #a1a1aa;
          }
          .badge {
            display: inline-block;
            margin-left: 8px;
            padding: 2px 8px;
            border-radius: 6px;
            background: rgba(234, 179, 8, 0.14);
            color: #facc15;
            font-size: 11px;
            font-weight: 600;
            vertical-align: middle;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            background: #111114;
            border: 1px solid #27272a;
            border-radius: 12px;
            overflow: hidden;
          }
          th {
            text-align: left;
            padding: 12px 16px;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #a1a1aa;
            background: #18181b;
            border-bottom: 1px solid #27272a;
          }
          td {
            padding: 12px 16px;
            font-size: 13px;
            border-bottom: 1px solid #1f1f24;
            word-break: break-word;
          }
          tr:last-child td {
            border-bottom: none;
          }
          tr:hover td {
            background: #17171c;
          }
          a {
            color: #facc15;
            text-decoration: none;
          }
          a:hover {
            text-decoration: underline;
          }
          .muted {
            color: #a1a1aa;
            font-variant-numeric: tabular-nums;
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="header">
            <img class="brand-icon" src="/favicon.svg" alt="Connect Up" width="44" height="44" />
            <div>
              <h1>
                Connect Up Sitemap
                <span class="badge">
                  <xsl:choose>
                    <xsl:when test="sitemap:sitemapindex">Index</xsl:when>
                    <xsl:otherwise><xsl:value-of select="count(sitemap:urlset/sitemap:url)" /> URLs</xsl:otherwise>
                  </xsl:choose>
                </span>
              </h1>
              <p class="subtitle">
                Canonical search engine sitemap for <a href="https://connectupp.com/">connectupp.com</a>
              </p>
            </div>
          </div>

          <xsl:if test="sitemap:sitemapindex">
            <table>
              <thead>
                <tr>
                  <th>Child Sitemap</th>
                  <th>Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:sitemapindex/sitemap:sitemap">
                  <tr>
                    <td>
                      <a href="{sitemap:loc}">
                        <xsl:value-of select="sitemap:loc" />
                      </a>
                    </td>
                    <td class="muted">
                      <xsl:value-of select="sitemap:lastmod" />
                    </td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </xsl:if>

          <xsl:if test="sitemap:urlset">
            <table>
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Images</th>
                  <th>Change Freq</th>
                  <th>Priority</th>
                  <th>Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:urlset/sitemap:url">
                  <tr>
                    <td>
                      <a href="{sitemap:loc}">
                        <xsl:value-of select="sitemap:loc" />
                      </a>
                    </td>
                    <td class="muted">
                      <xsl:value-of select="count(image:image)" />
                    </td>
                    <td class="muted">
                      <xsl:value-of select="sitemap:changefreq" />
                    </td>
                    <td class="muted">
                      <xsl:value-of select="sitemap:priority" />
                    </td>
                    <td class="muted">
                      <xsl:value-of select="sitemap:lastmod" />
                    </td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </xsl:if>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
