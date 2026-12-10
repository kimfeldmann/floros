# Floros implementation specification
## Public pilot reliability, component architecture and maintainability

**Version 1.0 · 26 November 2026 · English · Implementation handoff**

**Baseline:** [kimfeldmann/floros at 72caae43](https://github.com/kimfeldmann/floros/tree/72caae43dadf019e5f9a4a810fa1680cf30c6881). **Companion:** [Floros technical audit](https://chatgpt.com/library?file_id=libfile_7cb10a5affcc81919c064a5e7db7c9f6&account_id=personal). This specification is usable independently of the audit.

### 1. Outcome and constraints

A resident can save several ideas, resume an email submission, and share a link that opens the intended published idea. A curator can edit one GeoJSON file, catch a bad edit before publication and roll back independently. A developer can change a screen, translation or export format and test the affected contract without tracing unrelated map code.

Keep static hosting, native HTML/CSS/JavaScript, browser ES modules, vendored Leaflet 1.9.4 for this refactor, and the manually edited public file at its existing relative URL, `entries.geojson`. Development-only browser testing and CI tools are compatible with a zero-build production site. Keep relative asset paths working when the site is hosted below a domain subdirectory. Preserve existing published numeric IDs, the `#e/<id>` link format, existing drafts and local participation state, both languages, mobile drawing and the manual review workflow. No framework migration, shared participation backend, automated email delivery or DOGEstonia integration is required.

The audited tree contains four tracked files. Its 3,130-line index.html owns almost all application behaviour. Local HTTP delivery and script syntax passed. A conversion check preserved all six source geometries but lost five seed flags and one group. Persistence, tooltip and permalink defects were traced through source; the audit environment lacked a working Chromium executable. Establish browser evidence during implementation. If the target branch has advanced, compare the affected behaviour first and retain fixes already present.

### 2. Target ownership and file layout

Paths below are recommended. The ownership and behavioural contracts are acceptance requirements. Keep modules small enough to understand by feature; a single-purpose function need not become a separate file.

| Location | Responsibility and contract |
|---|---|
| index.html, styles/app.css | Semantic page shell, responsive layout, modal/drawer styling, and font definitions. Keep existing visual identity, stage glyphs and navigation. |
| src/main.js | Bootstrap via a relative module script. Capture requested selection, load public and local records, mount views, resolve initial route once, then subscribe to user actions. Surface load failures at the appropriate boundary. |
| src/entries.js | Validate and normalize public records; convert GeoJSON coordinates in both directions; own ID and place-group indexes. Pure functions can be tested without a DOM. |
| src/drafts.js | Read, validate and persist plain local records. Preserve legacy keys or migrate compatibly. Expose save outcomes to the form and handle local votes, follows and comments with the same storage failure policy. |
| src/map.js, src/navigation.js | Map owns all Leaflet objects and the ID-to-anchor lookup. Navigation owns the selected entry and URL writes. A layer may refer to an ID; a persisted entry may contain only serializable data. |
| src/views/ | Separate entry card, submission form, index and feed where responsibility is distinct. Views render data and report user intent. Constructing a card or refreshing a list must have no navigation or persistence side effects. |
| src/review.js, src/exports.js | Review builds one curator message for either entry point. Exports select an authorized dataset and serialize by format. Share the public feature encoder. |
| src/i18n/, vendor/leaflet/, entries.geojson | Stable translation keys and separate EN/ET catalogues; vendored dependency and notices; canonical public data file at the site root. |
| tests/, README.md, .github/workflows/ | Small contract suite, browser journeys, curator runbook and automated quality checks. Name individual files according to the chosen test runner. |

### 3. Functional and technical requirements

#### R01 · Safe rendering throughout the map

Treat entry text, IDs, imported GeoJSON and local drafts as external input. Supply Leaflet with a DOM element whose textContent contains the title for both normal tooltips and grouped tooltip updates. Render resident text as text in cards, tags, comments, feed, index and search. Validate IDs once and assign them with DOM properties or dataset where possible. Keep curated markup and icons distinct from resident text. Review remaining HTML-string renderers for dynamic values; document any intentionally trusted template inputs.

**Accept** when a title containing ordinary angle brackets, quotation marks and ampersands is displayed literally in each relevant view, including a grouped marker, and continues to work with search and selection. Locate tests at the rendering boundary. Record hosting CSP as an additional deployment control if available.

#### R02 · Durable drafts and reliable local participation

Serialize a defined set of draft fields. Keep layers, event handlers and view objects outside that representation. Prepare the next durable value, attempt the write, then update the in-memory collection, clear the form and display the receipt only after success. On a quota, blocked-storage or serialization error, retain the editable form and explain how to retry. For votes, comments and follows, report unsuccessful persistence accurately. Validate parsed storage shapes in addition to catching invalid JSON. Preserve recoverable legacy data and avoid silently resetting all local records because one item is malformed.

Keep compatibility with scc-contributions, scc-comments, scc-votes, scc-watchlist and the saved language/onboarding preferences. Handle stale tabs explicitly: merge independent additions safely or detect a conflict and retain unsaved edits for retry. Ensure a local ID cannot silently replace a published item or attach a vote/comment to the wrong idea.

**Accept** when two sequential drafts and a third after reload all survive with their original fields. Run fixtures from the old storage format and simulate a write failure. Two tabs saving different drafts must retain both, or the conflicting tab must receive an actionable conflict while retaining its draft.

#### R03 · Stable selection and permalinks

Read the incoming fragment before any redraw. Resolve it after the dataset and group indexes are ready. Only a deliberate selection may update the entry URL. Opening a grouped sibling must select that sibling's content at the shared anchor, including when it was never an anchor itself. Retain the current map/list navigation and ensure a stale layer cannot open an unrelated card after a filter change. For an unknown or unavailable ID, show an understandable state and preserve map usability. Offer a recipient-facing public link only for a published entry.

**Accept** by opening fresh URLs for first, middle and last entries, a non-anchor group member and an unknown ID. Verify the selected card's ID and title, not only the URL. Search, redraw and initial popup construction must leave the selection untouched. Check a copied link in a fresh browser context with no local drafts.

#### R04 · Public data contract and geospatial integrity

Document a schema or equivalent executable validator for FeatureCollection, unique safe-integer ID, geometry type, finite coordinates and valid geographic ranges, required field types, stage values, kind, dates and curated tags. Specify defaults for legacy records, including the existing initiative-without-status rule. Declare the current category fallback and handle new categories consistently across map, index, feed and export. Preserve the GeoJSON longitude/latitude convention at the file boundary.

Define Point, LineString and Polygon support explicitly. Enforce geometry-specific vertex counts and ring closure. Either preserve interior rings or reject them with a precise message until supported. Reject unsupported shapes explicitly. A curator's validation failure identifies feature ID or array position and the failing field. At runtime distinguish a missing/unreadable ledger, invalid record and rendering failure. Keep valid neighbouring features accessible where their identity remains unambiguous; surface incomplete data to the visitor.

District assignment currently uses the first coordinate and simplified district boundaries; submission uses a wider bounding rectangle. Document what each test establishes. For this low-complexity pilot the recommended default is **anchor district**. Label it accordingly in views and downloads, and show the outside-district case. If the project requires every intersected district, approve that semantic change separately. A rectangle alone cannot substantiate an exact administrative-boundary claim.

**Accept** with current fixtures and cases for duplicate ID, missing geometry, invalid stage, swapped/out-of-range coordinates detectable by the declared bounds, short line, polygon with hole, unknown category, legacy initiative and cross-district line. Verify axis order on known Tallinn coordinates and document the result when reversing a line's vertices.

#### R05 · Public exports, provenance and spreadsheet safety

Select published records before district filtering or serialization. A public download must be identical across visitors with different local drafts. Preserve seed, group, ID, geometry and supported public properties, including kind, category, status, dates, title, description, kind-specific details and tags. Treat seed as provenance of a published curator draft; pending is the private review state of a resident submission. Keep email, votes, comments, follows and browser-only state out of public files. If private backup is offered, give it a separate explicit action, filename, provenance and contact-field policy.

Define the field contract for each format. GeoJSON must support a lossless round trip for supported public semantics; documented legacy defaults may normalize representation. CSV may flatten fields, but expose relevant provenance and label any omissions. Escape CSV delimiters, quotes and line breaks. Apply a spreadsheet-safe text policy to formula-looking values, including after leading whitespace/control characters, without changing canonical GeoJSON text.

**Accept** when the six baseline geometries, five seed flags and group of ID 102 survive a GeoJSON round trip, and a tagged fixture preserves its actual tags. Compare public downloads before and after saving a local idea with contact details. Compare all-district and single-district exports. Open a safe formula-looking text fixture in the supported spreadsheet client and verify literal display.

#### R06 · One review handoff and consistent lifecycle language

Both “send now” and “send later” must call the same builder with the same saved draft. Preserve tags, geometry, category, contact field, and the proposal climate rationale or initiative schedule as applicable. Keep private reviewer contact in the email body and use the public property allowlist for the attached/pasteable feature. Preserve clipboard/webmail alternatives and require the contributor to initiate sending. A local save establishes only device persistence; receipt text must reflect what the application knows.

Track review state independently of the four-stage real-world lifecycle. An initiative can already be active while its submission still awaits curator verification. Derive labels in receipt, popup, index, feed and exports from the same rules. Mark illustrative events as samples. Describe the current status and latest recorded movement accurately; the existing single moved date cannot support a claim of complete history. For this release, revise that claim unless a separate event-history feature is approved.

**Accept** by comparing immediate and resumed review packages for a tagged proposal and a tagged initiative after reload. Verify review email contains the supplied contact and public feature excludes it. Trace a pending initiative into publication and through two movement updates. At every step, the UI must distinguish review, activity stage, samples and recorded history.

#### R07 · Localization and accessible participation

Extract English and Estonian interface strings into separate catalogues with stable semantic keys such as review.send. Use explicit parameters for variable content. Keep the globe selector and saved language preference; set the document language correctly. Translate dynamic labels, validation and storage errors, modals, status badges, tooltips, placeholders and accessible names. Render community-authored titles, descriptions and comments verbatim. Run key and parameter parity checks in CI. Retain the documented native-review status of the existing Estonian copy until it has been reviewed.

Give dialogs accessible names, move focus inside on opening, support keyboard dismissal where appropriate and restore focus to the invoker. Preserve the textual index as a map alternative. Check the complete keyboard journey, including choosing a location. Where pointer-only drawing blocks contribution, supply an accessible equivalent for the supported geometry, such as coordinate entry. Verify mobile drawer, save/undo/cancel and receipt flows after extraction.

**Accept** by changing an English label while leaving its key intact, switching languages, and confirming that the Estonian label still resolves. Test an authored title identical to an English UI phrase. Run keyboard-only review and contribution checks and record native-language review separately from technical key coverage.

#### R08 · Scale search and rendering proportionately

Build ID and group indexes once per dataset change. Reuse group membership during search, routing and popup navigation. Apply visibility filters to indexed entries, retain the correct visible anchor, and create popup DOM and handlers on demand. Invalidate derived data when a relevant record changes. Avoid a new infrastructure dependency for search.

**Accept** by comparing baseline and revised behaviour with the six real records and approximately 1,000 synthetic records including groups. On the same browser/device record dataset size, input sequence, repeated input-to-map-update timings and popup/group construction counts. Ordinary typing must not rebuild the full group index or construct one popup per visible entry. Confirm equivalent search results and grouped selection. Record measurements before setting any further performance budget.

#### R09 · Privacy, dependencies and operation

Explain at point of entry which data stays on the device, what enters a review email, and which fields become public. Minimize retention of contact data while keeping resumed review functional; provide a clearly scoped device-clear action and explain its effect. Describe external tile requests and the limits of local votes/comments. Limit privacy and hosting claims to verified behaviour.

Identify the vendored Leaflet release, source, checksum and upgrade procedure. Document required notices and provenance for Leaflet, icons, embedded fonts, district boundaries and public data. Account for default image paths referenced by Leaflet CSS; ship assets used by enabled features or document unused defaults. Have the maintainer confirm actual code/data reuse terms before presenting the existing licence plan as an effective licence. Record deployment headers, rollback ownership and any unknowns in the runbook.

**Accept** when another curator can follow README instructions to serve the site over HTTP, validate and publish an edit, verify the release and roll it back. Include how to correct or withdraw a record and verify the result. Check data-load and tile-failure messages independently. Verify the main workflows on the intended static hosting layout.

### 4. Automated checks and release evidence

Use lightweight development tooling. Provide one documented local command for data/catalogue validation and one for the browser suite; use those same commands in GitHub Actions. Run checks on proposed changes to code, data or translations. Configure a working test browser in CI. A skipped browser run must be visible and cannot count as a pass.

| Check | Required evidence |
|---|---|
| Contract tests | Valid baseline, invalid mixed fixture, legacy normalization, coordinate round trip, provenance, literal spreadsheet fields, locale key/parameter parity. |
| Browser journey A | Submit twice, reload, resume review, confirm the two handoffs match, save again. Simulate storage failure and retain editable content. |
| Browser journey B | Cold public permalink and grouped sibling open the requested record. Filter/search redraw retains the URL. Private draft has no misleading public share action. |
| Browser journey C | Compare exports across clean and draft-bearing contexts. Check public/private field boundaries, district selection, tags and seed/group preservation. |
| Rendering and accessibility | Literal titles in both tooltip paths, English/Estonian controls, authored text preserved, keyboard focus restoration, mobile contribution smoke. |
| Release evidence | Tested commit, commands, browser/version, fixture sizes, results and unresolved limitations. Attach the performance comparison and curator smoke result. |

### 5. Delivery sequence and definition of done

1. **Phase A — stabilize the participation path.** Establish current fixtures and failing regression checks. Implement R01–R06 in behaviour-sized changes, extracting only the boundaries needed for each fix. Introduce CI early. Exit when resident save/share/review and public exports pass in a real browser, including legacy data.
2. **Phase B — finish component extraction and pilot handoff.** Complete shell/styles, screens and EN/ET extraction. Finish accessibility, indexed search, dependency inventory, operations guide and measurements. Re-run Phase A on the final layout and intended static host. Present maintainer decisions on district semantics, effective licences and language review explicitly.

**Done** means the curator can release and reverse a data change, the developer can change one view or label with automated feedback, and the resident can save, reopen and share the intended published idea. The final change summary must map R01–R09 to tests or documented manual evidence and distinguish outstanding owner decisions from passing engineering checks.
