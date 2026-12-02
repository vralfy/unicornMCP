# Confluence module 📚

[← Modules](README.md) · Source: [mods/confluence.ts](../../mods/confluence.ts) · Tests: [test/confluence.test.ts](../../test/confluence.test.ts)

The great library of the kingdom! This stable reads Confluence through REST API v1 with fetch, so the proxy rules apply.

## Configuration

`secrets.json` (required):

```json
"confluence": {
  "server": {
    "baseUrl": "https://confluence.company.com/confluence",
    "username": "user",
    "password": "password"
  }
}
```

| Setup | `baseUrl` | Auth |
| --- | --- | --- |
| Confluence Cloud | `https://<site>.atlassian.net/wiki` | `username` = e-mail, `password` = API token |
| Data Center, basic auth | `https://host/confluence` | `username` / `password` |
| Data Center, personal access token | `https://host/confluence` | `token` (sent as `Bearer`) |

Requests give up after 20 s. Redirects are not followed: a redirect usually means the library has moved, and the error message tells you to update `baseUrl`.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `confluencespace` | `space` (key) | Space |
| `confluencepagecontent` | `pageId` | Page incl. body (storage format) |
| `confluencepagelabels` | `pageId` | Labels |
| `confluencesearch` | `query`, `spaceKey?`, `limit?` (25) | Search with plain words or CQL, e.g. `title ~ "Release" AND type = page` |
| `confluencepagebytitle` | `spaceKey`, `title` | Page with exactly this title |
| `confluencepagechildren` | `pageId` | Child pages |
| `confluencepagecomments` | `pageId` | Comments |
| `confluencepageattachments` | `pageId` | Attachments with media type, size, date and download link |

Every tool also exists as a resource, e.g. `confluence://pagecontent/{pageId}`.
