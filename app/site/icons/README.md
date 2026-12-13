# Icons served beside @grafana/ui's

`@grafana/ui` ships a subset of Grafana's icons (`dist/public/img/icons`); Grafana serves
the rest from its own build. The site copies that subset next to the Grafana demo and adds
these, which the Honeycomb panel uses and the subset lacks:

- `unicons/expand-arrows-alt.svg`, `unicons/compress-arrows.svg`, `unicons/globe.svg`: from
  [grafana/grafana](https://github.com/grafana/grafana/tree/main/public/img/icons/unicons)
  `public/img/icons/unicons/`, which Grafana licenses under Apache-2.0 (see its
  `LICENSING.md`); the icons are from [Unicons](https://iconscout.com/unicons) by IconScout.
- `mono/circle-mono.svg`: a filled circle, drawn for this site.
