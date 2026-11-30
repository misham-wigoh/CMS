# Living Test Catalog — Sample Consumer App

Specification of test suites validating client utilities, API communication, and ProseMirror rich-text rendering for the Ledger CMS sample consumer application.

---

## 1. Test Suite Directory Layout

```
/Users/deepak/Desktop/CMS/examples/sample-consumer-app/tests/
├── TEST_CASES.md                      # This living catalog
├── lib/
│   └── cms-client.test.ts            # URL formatting, auth header, error handling, parameter encoding
└── components/
    └── rich-text-view.test.tsx       # ProseMirror AST parsing, marks, headings, lists, link sanitization
```

---

## 2. Test Cases Specification

### Suite: `tests/lib/cms-client.test.ts`
- **TC-CLI-01**: Resolves base URL with fallback to `http://localhost:3000` and strips trailing slashes.
- **TC-CLI-02**: `getDeliveryApiKey()` extracts API key from `process.env.LEDGER_DELIVERY_API_KEY`.
- **TC-CLI-03**: `fetchBlogPosts()` attaches `Authorization: Bearer <key>` and encodes limit/cursor/include query parameters.
- **TC-CLI-04**: `fetchBlogPostBySlug()` properly URI-encodes special characters in slugs.
- **TC-CLI-05**: Returns `null` on 404 responses instead of throwing uncaught exceptions.
- **TC-CLI-06**: Throws actionable configuration error when API key is completely missing.

### Suite: `tests/components/rich-text-view.test.tsx`
- **TC-RTV-01**: Renders empty fallback message when doc is undefined or invalid.
- **TC-RTV-02**: Renders paragraph elements with proper classes.
- **TC-RTV-03**: Maps heading levels (1 to 6) to corresponding semantic HTML tags (`<h1>` - `<h6>`).
- **TC-RTV-04**: Applies inline formatting marks (bold, italic, strike, code).
- **TC-RTV-05**: Sanitizes unsafe link hrefs (`javascript:...` or `data:...` fallback to `#`).
- **TC-RTV-06**: Renders bullet and ordered lists recursively without crashing.
