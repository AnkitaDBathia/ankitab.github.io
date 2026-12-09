// All values interpolated into markup must pass through escapeHTML.
export const escapeHTML = (value = "") =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const h = escapeHTML;
export const symbols = {
  mantra: "📿",
  lotus: "🪷",
  diya: "🪔",
  om: "🕉️",
  peace: "🕊️",
  forgiveness: "🤍",
  kindness: "💗",
  reflection: "🪞",
  journal: "📓",
  sunrise: "🌅",
  yoga: "🧘",
  exercise: "🏋️",
  running: "🏃",
  cycling: "🚴",
  swimming: "🏊",
  sleep: "🛌",
  food: "🥗",
  fruit: "🍎",
  cooking: "🍳",
  medicine: "💊",
  music: "🎵",
  art: "🎨",
  study: "🎓",
  work: "💼",
  prayer: "🙏",
  gardening: "🌱",
  cleaning: "🧹",
  money: "💰",
  target: "🎯",
  gratitude: "🌻",
  water: "◉",
  book: "▤",
  sun: "☀",
  leaf: "❧",
  moon: "☾",
  walk: "↟",
  heart: "♡",
  pencil: "✎",
  sparkles: "✧",
};
export const icon = (name) =>
  `<span aria-hidden="true">${symbols[name] || symbols.sparkles}</span>`;
export const button = (label, action, id = "", cls = "") =>
  `<button type="button" class="${h(cls)}" data-action="${h(action)}" data-id="${h(id)}">${h(label)}</button>`;
export const options = (values, selected) =>
  values
    .map((v) => {
      const [value, label] = Array.isArray(v) ? v : [v, v];
      return `<option value="${h(value)}" ${String(value) === String(selected) ? "selected" : ""}>${h(label)}</option>`;
    })
    .join("");
export const input = (label, name, value = "", type = "text", attrs = "") =>
  `<label class="field">${h(label)}<input name="${h(name)}" type="${h(type)}" value="${h(value)}" ${attrs}></label>`;
export const select = (label, name, values, value = "", attrs = "") =>
  `<label class="field">${h(label)}<select name="${h(name)}" ${attrs}>${options(values, value)}</select></label>`;
export const textarea = (label, name, value = "") =>
  `<label class="field">${h(label)}<textarea name="${h(name)}" maxlength="10000">${h(value)}</textarea></label>`;
export const checkbox = (label, name, checked) =>
  `<label class="check"><input name="${h(name)}" type="checkbox" ${checked ? "checked" : ""}>${h(label)}</label>`;
export const valueOf = (form, name) =>
  form.elements.namedItem(name)?.value ?? "";
export const checked = (form, name) =>
  form.elements.namedItem(name)?.checked ?? false;
export const numberOrNull = (v) => (v === "" ? null : Number(v));
export function fieldControl(f, value) {
  const label = f.label + (f.required ? " *" : "");
  const name = `value-${f.id}`;
  if (f.type === "boolean") return checkbox(label, name, value === true);
  if (f.type === "select")
    return select(
      label,
      name,
      [["", "Choose…"], ...f.options],
      value,
      f.required ? "required" : "",
    );
  if (f.type === "multiline")
    return `<label class="field">${h(label)}<textarea name="${h(name)}" maxlength="10000" ${f.required ? "required" : ""}>${h(value)}</textarea></label>`;
  return input(
    label,
    name,
    value ?? "",
    ["number", "duration"].includes(f.type)
      ? "number"
      : f.type === "date"
        ? "date"
        : "text",
    `${f.required ? "required" : ""} step="any" ${f.min !== null ? `min="${h(f.min)}"` : ""} ${f.max !== null ? `max="${h(f.max)}"` : ""}`,
  );
}
export function readValues(form, fields) {
  return Object.fromEntries(
    fields.map((f) => {
      const raw = valueOf(form, `value-${f.id}`);
      return [
        f.id,
        f.type === "boolean"
          ? checked(form, `value-${f.id}`)
          : ["number", "duration"].includes(f.type) && raw !== ""
            ? Number(raw)
            : raw,
      ];
    }),
  );
}
export function sheet(title, content, onSave) {
  const previous = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.className = "sheet";
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<div class="sheet-content"><header><h2>${h(title)}</h2><button type="button" data-close aria-label="Close dialog">×</button></header><form>${content}<p class="error" role="alert"></p></form></div>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  let busy = false;
  const close = () => {
    if (busy) return;
    dialog.close();
    dialog.remove();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  };
  dialog.querySelector("[data-close]").onclick = close;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) close();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    const buttons = [...dialog.querySelectorAll("button")];
    const states = buttons.map((b) => b.disabled);
    buttons.forEach((b) => (b.disabled = true));
    const submitter =
      e.submitter ??
      form.querySelector('button[type="submit"], button.primary');
    const label = submitter?.textContent;
    if (submitter) submitter.textContent = "Saving...";
    form.querySelector(".error").textContent = "";
    try {
      await onSave(form, e.submitter);
      busy = false;
      close();
    } catch (error) {
      form.querySelector(".error").textContent = error.message;
    } finally {
      busy = false;
      buttons.forEach((b, i) => (b.disabled = states[i]));
      if (submitter) submitter.textContent = label;
    }
  });
  dialog.showModal();
  return { form, dialog, close };
}
export function notify(message, undo) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  const timeout = setTimeout(() => toast.remove(), 3000);
  if (undo) {
    const action = document.createElement("button");
    action.type = "button";
    action.textContent = "Undo";
    action.onclick = async () => {
      clearTimeout(timeout);
      action.disabled = true;
      action.textContent = "Undoing...";
      try {
        await undo();
        toast.remove();
      } catch {
        action.disabled = false;
        action.textContent = "Retry undo";
        toast.firstChild.textContent = "Could not undo. ";
      }
    };
    toast.append(" ", action);
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.textContent = "Dismiss";
    dismiss.onclick = () => { clearTimeout(timeout); toast.remove(); };
    toast.append(dismiss);
  }
  document.body.append(toast);
}

// Optional routine cues are current guidance, not goal or completion settings.
export const habitPlanFields = (row) =>
  input("When? (optional)", "plan_when", row?.plan_when, "text", 'maxlength="200" placeholder="e.g. After dinner or at 9 pm"') +
  input("Where? (optional)", "plan_where", row?.plan_where, "text", 'maxlength="200" placeholder="e.g. At my bedside"');
export const readHabitPlan = (form) => ({
  plan_when: valueOf(form, "plan_when").trim(),
  plan_where: valueOf(form, "plan_where").trim(),
});
export const habitPlan = (row) => {
  const parts = [row?.plan_when, row?.plan_where].filter(value => value?.trim());
  return parts.length ? `<small class="habit-plan">${parts.map(h).join(' &middot; ')}</small>` : '';
};

// Reconcile existing nodes on same-page updates. No scroll reset or restoration.
const viewKey = node => {
  if (node.nodeType !== 1) return null;
  const d = node.dataset;
  return node.id || d.viewKey || (d.panel ? `panel:${d.panel}` : null) ||
    (d.action ? `action:${d.action}:${d.id ?? ''}:${d.amount ?? ''}:${d.outcome ?? ''}` : null) ||
    (node.name ? `${node.tagName}:${node.name}` : null);
};
function patchChildren(parent, next) {
  let cursor = parent.firstChild;
  for (const desired of [...next.childNodes]) {
    const key = viewKey(desired);
    let current = cursor;
    if (key && viewKey(current ?? {}) !== key)
      current = [...parent.childNodes].find(node => viewKey(node) === key);
    if (!current || current.nodeType !== desired.nodeType ||
        current.nodeName !== desired.nodeName || viewKey(current) !== key) {
      parent.insertBefore(desired.cloneNode(true), cursor);
      continue;
    }
    if (current !== cursor) parent.insertBefore(current, cursor);
    patchNode(current, desired);
    cursor = current.nextSibling;
  }
  while (cursor) { const nextNode = cursor.nextSibling; cursor.remove(); cursor = nextNode; }
}
function patchNode(current, desired) {
  if (current.nodeType !== 1) {
    if (current.nodeValue !== desired.nodeValue) current.nodeValue = desired.nodeValue;
    return;
  }
  // Expanded details belong to the user, including balance history and More menus.
  const keepOpen = current.tagName === 'DETAILS';
  for (const attr of [...current.attributes])
    if (!(keepOpen && attr.name === 'open') && !desired.hasAttribute(attr.name)) current.removeAttribute(attr.name);
  for (const attr of desired.attributes)
    if (!(keepOpen && attr.name === 'open') && current.getAttribute(attr.name) !== attr.value) current.setAttribute(attr.name, attr.value);
  patchChildren(current, desired);
  if (current.tagName === 'INPUT') {
    if (current.type === 'checkbox' || current.type === 'radio') current.checked = desired.checked;
    else if (current !== current.ownerDocument.activeElement && current.value !== desired.value) current.value = desired.value;
  }
  if (current.tagName === 'SELECT' && current.value !== desired.value) current.value = desired.value;
}
export function updateView(root, markup, samePage = false) {
  const template = root.ownerDocument.createElement('template');
  template.innerHTML = markup;
  if (samePage) patchChildren(root, template.content);
  else root.replaceChildren(template.content);
}
