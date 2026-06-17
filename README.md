# Chrome Enable Paste Restorer

Chrome Enable Paste Restorer is a minimal Manifest V3 extension that restores normal paste behavior on pages that try to block pasting into editable fields.

The extension runs a content script at `document_start` in all frames. It intercepts paste-related events before page handlers can cancel them, only when the event target is an editable field, and does not request clipboard permissions.

## Load The Extension

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Choose "Load unpacked".
4. Select the `paste-restorer` directory from this repository.

## Verify

Run the automated Chromium test:

```bash
./scripts/test-paste-restorer.sh
```

The test first proves the fixture page blocks paste without the extension, then loads the unpacked extension and verifies paste works for `input`, `textarea`, and `contenteditable` fields.

## Similar Projects

- [imunizaga/chrome-enable-paste](https://github.com/imunizaga/chrome-enable-paste)
- [minnukota381/enable-copy-paste-chrome-extension](https://github.com/minnukota381/enable-copy-paste-chrome-extension)
