(() => {
  "use strict";

  if (globalThis.__pasteRestorerInstalled) {
    return;
  }
  globalThis.__pasteRestorerInstalled = true;

  const nonTextInputTypes = new Set([
    "button",
    "checkbox",
    "color",
    "file",
    "hidden",
    "image",
    "radio",
    "range",
    "reset",
    "submit"
  ]);

  const eventOptions = { capture: true, passive: false };

  function closestElement(target) {
    if (target instanceof Element) {
      return target;
    }
    if (target instanceof Node) {
      return target.parentElement;
    }
    return null;
  }

  function isEditableTarget(target) {
    const element = closestElement(target);
    if (!element) {
      return false;
    }

    const editable = element.closest("input, textarea, [contenteditable], [role='textbox']");
    if (!editable) {
      return false;
    }

    if (editable instanceof HTMLInputElement) {
      return !editable.disabled && !editable.readOnly && !nonTextInputTypes.has(editable.type);
    }

    if (editable instanceof HTMLTextAreaElement) {
      return !editable.disabled && !editable.readOnly;
    }

    return editable.isContentEditable || editable.getAttribute("role") === "textbox";
  }

  function isPasteShortcut(event) {
    return (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "v";
  }

  function shieldFromPageHandlers(event) {
    if (!isEditableTarget(event.target)) {
      return;
    }

    if (event.type === "keydown" && !isPasteShortcut(event)) {
      return;
    }

    if (event.type === "beforeinput" && event.inputType !== "insertFromPaste") {
      return;
    }

    event.stopImmediatePropagation();
  }

  for (const target of [window, document]) {
    target.addEventListener("keydown", shieldFromPageHandlers, eventOptions);
    target.addEventListener("paste", shieldFromPageHandlers, eventOptions);
    target.addEventListener("beforeinput", shieldFromPageHandlers, eventOptions);
  }
})();
