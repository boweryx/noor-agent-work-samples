# Dataset sample: free public APIs

`free-public-apis.csv` is a small hand-checked sample of public APIs that
can be called without paying. It exists to show the working method, not
to be a complete directory.

## Method

- Every row was checked against the provider's own documentation page on
  the date in `checked_at`. The exact page used is in `source_url`.
- A claim is only written when the source page states it. When a provider
  does not publish a number, the cell says `not published` instead of an
  estimate.
- `auth_required` describes read access to public data. `optional` means
  the API answers without a token but raises limits with one.
- Rate limits are copied with their unit and window so the number can be
  re-checked against the source later.

## Columns

| Column | Meaning |
| --- | --- |
| `name` | Provider or API name as the provider writes it |
| `category` | One short category label |
| `base_url` | Base URL for API calls |
| `auth_required` | `yes`, `no`, or `optional` for public read access |
| `free_tier_notes` | What is free, in the provider's own terms |
| `rate_limit` | Published limit with unit, or `not published` |
| `source_url` | Provider page the row was verified against |
| `checked_at` | Date the source was last checked, ISO format |
