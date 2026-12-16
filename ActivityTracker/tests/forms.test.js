import { beforeEach, afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from 'node:fs';
import { Window } from "happy-dom";
import { sheet } from "../src/ui.js";
import {
  entryForm,
  advancedActivityForm as activityForm,
  itemForm,
} from "../src/forms.js";
let window;
beforeEach(() => {
  window = new Window({ url: "http://localhost:5173/" });
  globalThis.document = window.document;
});
afterEach(async () => {
  delete globalThis.document;
  await window.happyDOM.close();
});
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
it('scrolls only for section navigation, never for quick-add taps inside the active section', () => {
 const root=document.createElement('div');document.body.append(root);
 root.innerHTML='<div class="practice-layout" data-section="build"><nav class="practice-index"><button data-section="build"><small>Build</small></button></nav><details data-panel="build"><summary>Habits</summary><button data-action="increment-item"><span>+3</span></button></details></div>';
 const panel=root.querySelector('details');let scrolls=0;
 panel.scrollIntoView=()=>{scrolls++;};
 // Exercise the actual delegated handler without starting authentication or network requests.
 const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 const handler=source.slice(source.indexOf("root.addEventListener('click',event=>{"),source.indexOf('function render()'));
 assert.ok(handler.includes('scrollIntoView'));
 new Function('root','window',handler)(root,window);
 root.querySelector('[data-action] span').click();
 assert.equal(scrolls,0);assert.equal(panel.open,false);
 root.querySelector('summary').click();assert.equal(scrolls,0);
 root.querySelector('nav small').click();
 assert.equal(scrolls,1);assert.equal(panel.open,true);
});
const quantity = {
  id: "quantity",
  label: "Quantity",
  type: "number",
  required: true,
  default_value: 1,
  position: 0,
  options: [],
  min: 1,
  max: 1000,
};
const activity = {
  id: "a",
  name: "Reading",
  seed_key: "reading",
  unit: "pages",
  fields: [quantity],
  quantity_field_id: "quantity",
  presets: [1, 2, 5],
  item_based: true,
};
const items = [{ id: "b", name: "A book", archived: false }];
function submit(form, button = form.querySelector('button[type="submit"]')) {
  form.dispatchEvent(
    new window.SubmitEvent("submit", {
      bubbles: true,
      cancelable: true,
      submitter: button,
    }),
  );
}
describe("Native dialog interactions", () => {
  it("blocks duplicate submission while saving", async () => {
    let calls = 0,
      release;
    const pending = new Promise((resolve) => (release = resolve));
    const { form } = sheet(
      "Save",
      '<button type="submit">Save</button>',
      async () => {
        calls++;
        await pending;
      },
    );
    submit(form);
    submit(form);
    assert.equal(calls, 1);
    release();
    await tick();
    assert.equal(document.querySelector("dialog"), null);
  });
  it("preserves entered values and permits retry after failure", async () => {
    let calls = 0;
    const { form } = sheet(
      "Save",
      '<input name="notes" value="Keep this"><button type="submit">Save</button>',
      async () => {
        calls++;
        if (calls === 1) throw new Error("Connection lost");
      },
    );
    submit(form);
    await tick();
    assert.equal(form.elements.namedItem("notes").value, "Keep this");
    assert.equal(form.querySelector(".error").textContent, "Connection lost");
    submit(form);
    await tick();
    assert.equal(calls, 2);
    assert.equal(document.querySelector("dialog"), null);
  });
  it("saves selected-book preset with local date converted to UTC", async () => {
    let payload;
    entryForm(
      activity,
      items,
      [],
      "2026-10-21",
      "Asia/Kolkata",
      async (row) => {
        payload = row;
      },
    );
    const form = document.querySelector("form");
    form.elements.namedItem("time").value = "00:00";
    submit(form, form.querySelector('[data-preset="5"]'));
    await tick();
    assert.equal(payload.item_id, "b");
    assert.equal(payload.values.quantity, 5);
    assert.equal(payload.occurred_at, "2026-10-20T18:30:00.000Z");
    assert.ok(payload.id);
  });
  it("validates custom fields before writing", async () => {
    let saved = false;
    entryForm(activity, items, [], "2026-10-21", "Asia/Kolkata", async () => {
      saved = true;
    });
    const form = document.querySelector("form");
    form.elements.namedItem("value-quantity").value = "-1";
    submit(form, form.querySelector("button:not([data-preset])"));
    await tick();
    assert.equal(saved, false);
    assert.ok(document.querySelector("dialog"));
    assert.ok(form.querySelector(".error").textContent);
  });
  it("edits a historical entry using its saved fields", async () => {
    let result;
    const edit = {
      id: "log",
      item_id: "b",
      occurred_at: "2026-10-20T18:30:00Z",
      values: { quantity: 2 },
      field_snapshot: [quantity],
    };
    entryForm(
      { ...activity, fields: [] },
      items,
      [],
      "2026-10-21",
      "Asia/Kolkata",
      async (row, id) => {
        result = { row, id };
      },
      edit,
    );
    const form = document.querySelector("form");
    form.elements.namedItem("value-quantity").value = "7";
    submit(form);
    await tick();
    assert.equal(result.id, "log");
    assert.equal(result.row.values.quantity, 7);
    assert.equal(result.row.activity_id, undefined);
  });
  it("creates configurable activity fields through the editor", async () => {
    let result;
    activityForm(async (row) => {
      result = row;
    });
    const form = document.querySelector("form");
    form.elements.namedItem("name").value = "Walking";
    const label = form.querySelector('[name$="-label"]');
    label.value = "Steps";
    const id = label.name.slice(7, -6);
    form.elements.namedItem("quantity").value = id;
    submit(form);
    await tick();
    assert.equal(result.name, "Walking");
    assert.equal(result.fields[0].label, "Steps");
    assert.equal(result.quantity_field_id, id);
  });
  it("clears a removed dropdown default and saves a replacement option", async () => {
    let result;
    const type = {
      ...quantity,
      id: "type",
      label: "Type",
      type: "select",
      options: ["General", "Gentle", "Guided"],
      default_value: "General",
      min: null,
      max: null,
    };
    activityForm(
      async (row) => {
        result = row;
      },
      {
        ...activity,
        name: "Meditation",
        fields: [type],
        quantity_field_id: null,
        presets: [],
      },
    );
    const form = document.querySelector("form");
    const choices = form.elements.namedItem("config-type-options");
    const defaultControl = form.elements.namedItem("config-type-default");
    assert.equal(defaultControl.tagName, "SELECT");
    assert.equal(defaultControl.value, "General");
    choices.value = "Twin Heart\nGentle\nGuided";
    choices.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(defaultControl.value, "");
    assert.ok(![...defaultControl.options].some((o) => o.value === "General"));
    defaultControl.value = "Twin Heart";
    submit(form);
    await tick();
    assert.equal(result.fields[0].default_value, "Twin Heart");
    assert.deepEqual(result.fields[0].options, [
      "Twin Heart",
      "Gentle",
      "Guided",
    ]);
  });
  it("keeps an existing dropdown default when adding another option", async () => {
    let result;
    const type = {
      ...quantity,
      id: "type",
      label: "Type",
      type: "select",
      options: ["General"],
      default_value: "General",
      min: null,
      max: null,
    };
    activityForm(
      async (row) => {
        result = row;
      },
      { ...activity, fields: [type], quantity_field_id: null, presets: [] },
    );
    const form = document.querySelector("form");
    const choices = form.elements.namedItem("config-type-options");
    choices.value = "General\nTwin Heart";
    choices.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(
      form.elements.namedItem("config-type-default").value,
      "General",
    );
    submit(form);
    await tick();
    assert.equal(result.fields[0].default_value, "General");
  });
  it("saves book metadata and goal", async () => {
    let result;
    itemForm(activity, async (row) => {
      result = row;
    });
    const form = document.querySelector("form");
    form.elements.namedItem("name").value = "My book";
    form.elements.namedItem("author").value = "An author";
    form.elements.namedItem("goal").value = "200";
    form.elements.namedItem("status").value = "Reading";
    submit(form, form.querySelector("button.primary"));
    await tick();
    assert.equal(result.name, "My book");
    assert.equal(result.goal, 200);
    assert.equal(result.status, "Reading");
  });
});

it("edits and clears an item's routine cues without changing its goal", async () => {
 let saved;
 itemForm(activity, async row => { saved=row; }, {id:'b',name:'Book',goal:9,goal_period:'daily',plan_when:'After dinner',plan_where:'Desk'});
 const form=document.querySelector('dialog form');
 assert.equal(form.elements.plan_when.value,'After dinner');
 form.elements.plan_when.value='  At 9 pm  ';
 form.elements.plan_where.value='';
 submit(form);await tick();
 assert.equal(saved.plan_when,'At 9 pm');assert.equal(saved.plan_where,'');assert.equal(saved.goal,9);
});

it("saves and clears custom item quick-add amounts", async () => {
 let saved;
 itemForm(activity, async row => {saved=row;}, {id:'b',name:'Long mantra',goal:108,quick_amounts:[3,5,7]});
 let form=document.querySelector('dialog form');
 assert.equal(form.elements.quick_amounts.value,'3, 5, 7');
 form.elements.quick_amounts.value='4, 6';submit(form);await tick();
 assert.deepEqual(saved.quick_amounts,[4,6]);assert.equal(saved.goal,108);
 itemForm(activity, async row => {saved=row;}, {...saved,id:'b'});
 form=document.querySelector('dialog form');form.elements.quick_amounts.value='';submit(form);await tick();
 assert.deepEqual(saved.quick_amounts,[]);
});

it("updates counters in place without replacing unaffected nodes or scrolling", async () => {
 const {updateView}=await import('../src/ui.js');
 const root=document.createElement('div');document.body.append(root);
 const markup=(count,extra='')=>`<main><details data-panel="build" open><summary>Build</summary><article data-view-key="a"><strong>${count}</strong><button data-action="increment-item" data-id="a" data-amount="3">+3</button>${extra}</article><article data-view-key="b">Unchanged</article></details></main>`;
 updateView(root,markup(4));
 const main=root.querySelector('main'),panel=root.querySelector('details'),button=root.querySelector('button'),other=root.querySelector('[data-view-key="b"]');
 panel.open=false;button.focus();
 window.scrollTo=()=>{throw new Error('Must not restore scroll');};
 updateView(root,markup(7,'<small>2 to go</small>'),true);
 assert.equal(root.querySelector('main'),main);assert.equal(root.querySelector('details'),panel);
 assert.equal(root.querySelector('button'),button);assert.equal(document.activeElement,button);
 assert.equal(root.querySelector('[data-view-key="b"]'),other);assert.equal(panel.open,false);
 assert.equal(root.querySelector('strong').textContent,'7');assert.equal(root.querySelector('small').textContent,'2 to go');
 updateView(root,markup(9),true);assert.equal(root.querySelector('small'),null);
 updateView(root,'<main>Different page</main>',false);assert.notEqual(root.querySelector('main'),main);
});
it("keeps keyed cards and details when reordering and updates completion controls", async()=>{
 const {updateView}=await import('../src/ui.js');
 const root=document.createElement('div');document.body.append(root);
 updateView(root,'<article data-view-key="a"><details><summary>More</summary>History</details><button data-action="mark-done" data-id="a">Mark done</button></article><article data-view-key="b">B</article>');
 const a=root.firstChild,b=root.lastChild,details=root.querySelector('details'),button=root.querySelector('button');details.open=true;
 updateView(root,'<article data-view-key="b">B</article><article data-view-key="a"><details><summary>More</summary>History updated</details><button data-action="mark-done" data-id="a" disabled>Done</button></article>',true);
 assert.equal(root.firstChild,b);assert.equal(root.lastChild,a);assert.equal(details.open,true);
 assert.equal(root.querySelector('button'),button);assert.equal(button.disabled,true);assert.equal(button.textContent,'Done');
 updateView(root,'<article data-view-key="b">B</article>',true);assert.equal(root.children.length,1);assert.equal(root.firstChild,b);
});
