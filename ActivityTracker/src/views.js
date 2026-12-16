import { typeOf, outcomeLabel, habitDay, configurationAt, dayConfiguration, measurementTotals, scheduled, habitSummary } from "./habits.js";
import { boundaryCard } from "./habit-ui.js";
import { supportsMood, favouritesFirst, searchLogs } from "./journal.js";
import {
  completionOnly,
  quickDoneValues,
  latestCompletion,
  goalProgress,
  quickAmounts,
} from "./tracking.js";
import { guestMode as defaultGuestMode } from "./mode.js";
import { formatInTimeZone } from "date-fns-tz";
import { completed, localDay, moveDay, total } from "./lib.js";
import { habitPlan, h, icon, button, input, select } from "./ui.js";
const empty =
  '<div class="empty"><h3>A fresh page in your journey</h3><p>No entries here yet. Every small step counts.</p></div>';
const cardIcon = (a) =>
  `<span class="activity-icon ${h(a.icon)}">${icon(a.icon)}</span>`;

export function smallStepAction(activity,item,daily) {
  const step=(item??activity).small_step;
  if(!step||activity.archived||item?.archived||typeOf(activity)!=='build'||(!item&&activity.item_based)) return '';
  const entry=daily.find(l=>l.entry_type==='started'&&l.activity_id===activity.id&&(l.item_id??null)===(item?.id??null));
  const done=!item&&completed(daily,activity.id);
  if(done) return '';
  return `<div class="small-step"><small>${h(step)}</small>${entry?`<span>Started</span>${button('Undo','undo-log',entry.id,'text-button')}`:`<button type="button" data-action="small-step" data-id="${h(item?.id??activity.id)}">Did my small step</button>`}</div>`;
}
export function activityAction(activity, daily, cls = "primary", compact = false) {
  return smallStepAction(activity,null,daily)+normalActivityAction(activity,daily,cls,compact);
}
function normalActivityAction(activity, daily, cls = "primary", compact = false) {
  if(typeOf(activity)!=="build") return button("Record outcome", "entry", activity.id, cls);
  if (quickDoneValues(activity)) {
    const done = completed(daily, activity.id);
    const latest = latestCompletion(daily, activity.id);
    if (compact) {
      const extra = `${latest?.id && supportsMood(activity) ? button("Mood", "edit-log", latest.id, "text-button") : ""}${done ? button("+ Log again", "entry", activity.id, "text-button") : completionOnly(activity) ? "" : button("Add details", "entry", activity.id, "text-button")}`;
      return `<div class="row-actions"><button type="button" class="${h(cls)} ${done ? "is-done" : ""}" data-action="mark-done" data-id="${h(activity.id)}" ${done ? "disabled" : ""}>${done ? "Done" : "Mark done"}</button>${latest?.id ? button("Undo", "undo-log", latest.id, "text-button") : ""}${extra ? `<details class="row-more"><summary aria-label="More actions for ${h(activity.name)}">More</summary><div>${extra}</div></details>` : ""}</div>`;
    }
    return `<div class="completion-actions"><button type="button" class="${h(cls)} ${done ? "is-done" : ""}" data-action="mark-done" data-id="${h(activity.id)}" ${done ? "disabled" : ""}>${done ? "Done" : "Mark done"}</button>${latest?.id && supportsMood(activity) ? button("Mood", "edit-log", latest.id, "text-button") : ""}${latest?.id ? button("Undo", "undo-log", latest.id, "text-button") : ""}${done ? button("+ Log again", "entry", activity.id, "text-button") : completionOnly(activity) ? "" : button("Add details", "entry", activity.id, "text-button")}</div>`;
  }
  return button(
    activity.seed_key === "water"
      ? "+ Add 1 glass"
      : `+ Log ${activity.name.toLowerCase()}`,
    activity.seed_key === "water" ? "water" : "entry",
    activity.id,
    cls,
  );
}

function favouriteButton(item) {
  return `<button type="button" class="text-button" data-action="favourite-item" data-id="${h(item.id)}" aria-pressed="${!!item.favourite}" aria-label="${item.favourite ? "Unpin" : "Pin"} ${h(item.name)}">${item.favourite ? "&#9733;" : "&#9734;"}</button>`;
}
export function balancePanel(activity,item,data) {
  if (!(item??activity).balance_enabled || !activity.quantity_field_id) return '';
  const matches=l=>l.activity_id===activity.id && (l.item_id??null)===(item?.id??null);
  const deposits=data.logs.filter(l=>l.entry_type!=="started"&&matches(l)), usages=(data.usages??[]).filter(matches);
  const amount=l=>Number(l.values[l.quantity_field_id]??0);
  const lifetime=deposits.reduce((s,l)=>s+amount(l),0),available=lifetime-usages.reduce((s,l)=>s+amount(l),0);
  const id=item?.id??activity.id;
  return `<div class="balance-counter"><div class="balance-inline"><strong>Available: ${h(available)}</strong>${!activity.archived&&!item?.archived?`<button type="button" data-action="balance-add" data-id="${h(id)}">Add other</button><button type="button" data-action="balance-use" data-id="${h(id)}" ${available<=0?'disabled':''}>Use</button>`:''}</div><details><summary>Balance details</summary><strong>Lifetime: ${h(lifetime)}</strong>${[...deposits,...usages].sort((a,b)=>b.occurred_at.localeCompare(a.occurred_at)).map(l=>`<div>${h(localDay(l.occurred_at,data.settings.timezone))} &middot; ${l.entry_type==='used'?'Used':'Added'} ${h(amount(l))}</div>`).join('')||'<small>No transactions yet</small>'}</details></div>`;
}

// Preparation is progress, but never completion. Quantity-only habits without
// a target remain in progress because there is no completion threshold.
export function panelState(activity, item, logs, progress = null) {
  const entries=logs.filter(l=>l.activity_id===activity.id&&(!item||l.item_id===item.id));
  if(progress?.remaining===0) return 'complete';
  if(!progress&&!item&&quickDoneValues(activity)&&completed(entries,activity.id)) return 'complete';
  if(progress?.value>0||entries.some(l=>l.entry_type==='started')||
    (activity.quantity_field_id?total(entries,activity.id,item?.id)>0:completed(entries,activity.id))) return 'started';
  return 'idle';
}
const panelLabel = state => state==='complete'?'&#10003; Completed':state==='started'?'In progress':'';

export function targetSummary(activity, item, data, day, showLog = false) {
  const bank=(item?habitPlan(item):'')+balancePanel(activity,item,data)+(item?smallStepAction(activity,item,data.logs.filter(l=>habitDay(l,data.settings.timezone)===day)):"" );
  const daily=data.logs.filter(l=>habitDay(l,data.settings.timezone)===day);
  const canLog=!activity.archived && !item?.archived;
  const unavailable=()=>`<div class="target-summary" data-view-key="target-${h(item?.id ?? activity.id)}"><small>${h(item?.name??activity.name)}</small><small class="muted">Historical target unavailable</small>${bank}</div>`;
  if(Array.isArray(data.revisions)) {
    const cfg=dayConfiguration(data,activity,day);
    if(!cfg) return item||activity.daily_goal||bank?unavailable():'';
    activity={...activity,...cfg,archived:activity.archived};
    if(item) {
      let previous=cfg.items?.find(i=>i.id===item.id);
      if(!previous) {
        // An activity's earlier log may predate this item. Prefer the item's own
        // recorded settings, then the dated revision, never today's settings for past dates.
        const own=data.logs.filter(l=>l.activity_id===activity.id&&l.item_id===item.id&&habitDay(l,data.settings.timezone)===day&&l.habit_snapshot?.items?.some(i=>i.id===item.id))
          .sort((a,b)=>(a.created_at??a.occurred_at).localeCompare(b.created_at??b.occurred_at)||a.id.localeCompare(b.id))[0];
        previous=(own?.habit_snapshot??configurationAt(data,activity,day))?.items?.find(i=>i.id===item.id);
      }
      if(!previous) return unavailable();
      item={...item,...previous,archived:!canLog};
    }
  }
  const progress = goalProgress(
    activity,
    item,
    data.logs,
    day,
    data.settings.timezone,
  );
  if (!progress) return bank ? `<div data-progress="${panelState(activity,item,daily)}" class="target-summary" data-view-key="target-${h(item?.id ?? activity.id)}"><small>${h(item?.name??activity.name)}</small>${bank}</div>` : "";
  const status=panelState(activity,item,daily,progress);
  return `<div class="target-summary" data-progress="${status}" data-view-key="target-${h(item?.id ?? activity.id)}"><small>${showLog && item && activity.seed_key === "mantra" ? favouriteButton(item) : ""}${item ? `${h(item.name)} - ` : ""}${progress.daily ? "Daily" : "Overall"} target: ${progress.value.toLocaleString()} / ${progress.goal.toLocaleString()} ${h(activity.quantity_field_id ? activity.unit : "entries")}</small><div class="target-action"><strong>${status==='complete'?'&#10003; ':''}${h(progress.text)}</strong>${showLog && item && !item.archived && !activity.archived ? `<div class="quick-amounts">${quickAmounts(progress.goal, progress.remaining, item.quick_amounts).map(amount => `<button type="button" class="target-log" data-action="increment-item" data-id="${h(item.id)}" data-amount="${amount}" aria-label="Add ${amount} to ${h(item.name)}">+${amount}${amount === progress.remaining ? " to finish" : ""}</button>`).join("")}</div>` : ""}</div><progress aria-label="${h(item?.name ?? activity.name)} target" max="${progress.goal}" value="${Math.max(0, Math.min(progress.goal, progress.value))}"></progress>${bank}</div>`;
}
function cardTargets(activity, data, day) {
  return (
    targetSummary(activity, null, data, day) +
    favouritesFirst(data.items)
      .filter((i) => i.activity_id === activity.id && !i.archived && (i.goal || i.balance_enabled || i.small_step || i.plan_when || i.plan_where))
      .map((i) => targetSummary(activity, i, data, day, true))
      .join("")
  );
}

function dashboard(data, state, active, daily) {
  const { day } = state;
  const panel = (key, title, count, body, open = true) => `<details class="habit-panel" data-panel="${h(key)}" ${(state.panels?.[key] ?? open) ? 'open' : ''}><summary><strong>${h(title)}</strong><span>${h(count)}</span></summary>${body}</details>`;
  const buildRow = a => {
    const done = !!quickDoneValues(a), count = daily.filter(l=>l.activity_id===a.id&&l.entry_type!=="started").length;
    const metric = done ? (completed(daily,a.id)?'Done':daily.some(l=>l.activity_id===a.id&&l.entry_type==='started')?'Started':'Not yet') : `${a.quantity_field_id?total(daily,a.id):count} ${a.quantity_field_id?a.unit:'entries'}`;
    const targets = cardTargets(a,data,day);
    const cfg=Array.isArray(data.revisions)?dayConfiguration(data,a,day):a;
    const status=a.item_based?'idle':panelState(a,null,daily,cfg?goalProgress({...a,...cfg},null,data.logs,day,data.settings.timezone):null);
    const heading = `<div class="habit-row-heading">${cardIcon(a)}<div><a href="#activity/${h(a.id)}"><strong>${h(a.name)}</strong></a><small>${h(metric)}${!a.item_based&&status!=='idle'?` ? ${panelLabel(status)}`:''}${!scheduled(configurationAt(data,a,day)??a,day)?' · Not scheduled':''}</small>${habitPlan(a)}</div></div>`;
    const actions = activityAction(a,daily,'card-action',true);
    if (a.item_based && targets) return `<article class="habit-row item-habit" data-view-key="habit-${h(a.id)}"><div class="habit-row-top">${heading}${actions}</div>${panel(`items-${a.id}`,a.seed_key==='mantra'?'Mantras and quick add':'Items and targets',`${data.items.filter(i=>i.activity_id===a.id&&!i.archived&&i.goal).length} targets`, `<div class="item-target-grid">${targets}</div>`)}</article>`;
    return `<article class="habit-row" data-progress="${status}" data-view-key="habit-${h(a.id)}"><div class="habit-row-top">${heading}${actions}</div>${targets}</article>`;
  };
  const labels={build:'Build · Positive habits',maintain:'Maintain · Healthy boundaries',replace:'Replace · Healthier choices'};
  const sections=Object.entries(labels).filter(([type])=>active.some(a=>typeOf(a)===type));
  const art=`<aside class="practice-art" aria-label="Your practice"><div class="practice-art-inner"><span class="eyebrow">ONE SMALL STEP</span><div class="practice-drawing" aria-hidden="true"><svg viewBox="0 0 200 230" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path class="art-build" d="M39 191 Q25 171 41 145 Q60 133 83 146 Q94 170 79 193 Q58 203 39 191 Z M94 188 Q80 160 98 131 Q127 118 155 137 Q174 159 160 194 Q126 205 94 188 Z M50 126 Q40 105 52 83 Q73 72 93 86 Q104 109 91 131 Q69 139 50 126 Z M103 115 Q93 86 105 57 Q129 43 151 59 Q163 85 150 111 Q127 123 103 115 Z"/><g class="art-maintain"><path d="M53 191 V91 Q100 44 147 91 V191 M38 191 H162 M71 191 V108 Q100 80 129 108 V191"/><path d="M90 134 L100 145 L118 121"/></g><g class="art-replace"><path d="M51 160 Q27 99 76 76 M65 65 L79 75 L68 91 M146 79 Q180 139 130 164 M142 174 L128 165 L140 151 M99 165 V112 Q65 112 67 89 Q101 84 99 123 Q98 92 133 96 Q137 125 99 130"/></g></svg></div><strong class="art-caption art-build">Build a little.<br>Grow every day.</strong><strong class="art-caption art-maintain">Make room for<br>what matters.</strong><strong class="art-caption art-replace">A different choice.<br>A new direction.</strong><p>Progress, at your pace.</p></div></aside>`;
  return `<div class="practice-layout"><nav class="practice-index" aria-label="Habit sections">${sections.map(([type],i)=>`<button type="button" data-section="${type}"><small>0${i+1}</small>${h(type==='build'?'Build':type==='maintain'?'Maintain':'Replace')}</button>`).join('')}</nav><div class="practice-content"><div class="dashboard-toolbar"><span class="journey-mark" aria-hidden="true"><i></i><i></i><i></i></span><span><strong>${active.filter(a=>daily.some(l=>l.activity_id===a.id)).length} / ${active.length}</strong> habits recorded</span><div><a href="#activities">Manage habits</a>${button('+ Habit','create-activity')}</div></div>${Object.entries(labels).filter(([type])=>active.some(a=>typeOf(a)===type)).map(([type,label])=>{
    const habits=active.filter(a=>typeOf(a)===type);
    if(type==='build') habits.sort((a,b)=>Number(!!a.item_based)-Number(!!b.item_based));
    return panel(type,label,`${habits.length} habits`, `<div class="${type==='build'?'habit-rows':'boundary-rows'}">${habits.map(a=>type==='build'?buildRow(a):boundaryCard(a,data,day,true)).join('')}</div>`);
  }).join('')}${!active.length?'<p class="muted">Create a habit to get started.</p>':''}${panel('recent','Recent entries',daily.length,`<a href="#history">View history</a><section class="panel">${logList(daily.slice(0,5),data)}</section>`,false)}</div>${art}</div>`;
}

export function logList(logs, data) {
  return logs.length
    ? `<div class="log-list">${[...logs]
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .map((log) => {
          const a = data.activities.find((a) => a.id === log.activity_id);
          const item = data.items.find((i) => i.id === log.item_id);
          return `<article class="log-row">${cardIcon(a)}<div class="grow"><strong>${h(item?.name ?? a.name)}</strong><p>${h(
            [...(log.field_snapshot ?? [])]
              .filter(
                (f) =>
                  log.values[f.id] !== undefined && log.values[f.id] !== "",
              )
              .map(
                (f) =>
                  `${f.label}: ${typeof log.values[f.id] === "boolean" ? (log.values[f.id] ? "Yes" : "No") : log.values[f.id]}`,
              )
              .join(" · "),
          )}</p>${log.entry_type==='started'?`<p><strong>Started</strong> - ${h(log.small_step_snapshot)}</p>`:''}${log.outcome ? `<p><strong>${h(outcomeLabel(log.outcome))}</strong>${log.habit_note ? ` - ${h(log.habit_note)}` : ""}</p>` : ""}${log.mood || log.mood_note ? `<p>${h([log.mood,log.mood_note].filter(Boolean).join(" - "))}</p>` : ""}<small>${h(formatInTimeZone(log.occurred_at, log.habit_timezone ?? data.settings.timezone, "MMM d, yyyy · HH:mm"))} · ${h(a.name)}</small></div>${log.entry_type!=='started'?`<button class="icon-button" data-action="edit-log" data-id="${h(log.id)}" aria-label="Edit ${h(a.name)} entry">✎</button>`:''}<button class="icon-button danger" data-action="delete-log" data-id="${h(log.id)}" aria-label="Delete ${h(a.name)} entry">×</button></article>`;
        })
        .join("")}</div>`
    : empty;
}
export function renderView(data, state, email, guestMode = defaultGuestMode) {
  const { page, day, filter, itemFilter, showArchived } = state;
  const today = localDay(new Date(), data.settings.timezone);
  const daily = data.logs.filter(l=>habitDay(l,data.settings.timezone)===day);
  const active = data.activities
    .filter((a) => !a.archived && a.show_on_dashboard !== false)
    .sort((a, b) => a.position - b.position);
  const detail = page.startsWith("activity/")
    ? data.activities.find((a) => a.id === page.slice(9))
    : undefined;
  const titles = {
    dashboard: "Small actions. Real change.",
    activities: "The things that matter.",
    history: "Your days, remembered.",
    reports: "See how far you’ve come.",
    settings: "Make this space yours.",
  };
  const dates = `<div class="date-nav">${button("‹", "previous-day")}<input aria-label="Journal date" type="date" data-change="day" value="${h(day)}">${button("›", "next-day")}${day !== today ? button("Today", "today") : ""}</div>`;
  const nav = [
    ["dashboard", "My day", "▦"],
    ["activities", "Activities", "◇"],
    ["history", "History", "◷"],
    ["reports", "Insights", "▥"],
    ["settings", "Settings", "⚙"],
  ];
  let content = "";
  if (page === "dashboard") content = dashboard(data, state, active, daily);
  if (page === "activities")
    content = `<div class="section-heading"><label class="check"><input type="checkbox" data-change="archived" ${showArchived ? "checked" : ""}> Show archived</label>${button("＋ Create activity", "create-activity", "", "primary")}</div><section class="panel">${data.activities
      .filter((a) => showArchived || !a.archived)
      .sort((a, b) => a.position - b.position)
      .map(
        (a) =>
          `<div class="log-row">${cardIcon(a)}<a class="grow" href="#activity/${h(a.id)}"><strong>${h(a.name)}${a.archived ? " · Archived" : ""}</strong><p>${h(a.description)}</p></a>${button("Configure", "configure", a.id)}${button(a.archived ? "Restore" : "Archive", "archive-activity", a.id)}</div>`,
      )
      .join("")}</section>`;
  if (detail) {
    const a = detail;
    content = `${habitPlan(a)}<div class="detail-summary"><div class="panel stat"><small>SELECTED DAY</small><strong>${quickDoneValues(a) ? (completed(daily, a.id) ? "Done" : "Not yet") : a.quantity_field_id ? total(daily, a.id) : daily.filter((l) => l.activity_id === a.id && l.entry_type!=="started").length} <span>${quickDoneValues(a) ? "" : h(a.quantity_field_id ? a.unit : "entries")}</span></strong>${completed(daily, a.id) ? "✓ Completed" : ""}</div><div class="panel stat"><small>ALL TIME</small><strong>${a.quantity_field_id ? total(data.logs, a.id) : data.logs.filter((l) => l.activity_id === a.id && l.entry_type!=="started").length} <span>${h(a.quantity_field_id ? a.unit : "entries")}</span></strong></div></div>${targetSummary(a, null, data, day)}<div class="section-heading">${button("Configure activity", "configure", a.id)}${a.archived ? "<span>Archived</span>" : activityAction(a, daily, "primary")}</div>`;
    if(typeOf(a)!=="build") content = `${boundaryCard(a,data,day)}${button("Configure habit","configure",a.id)}`;
    if (a.item_based)
      content += `<div class="section-heading"><h2>${a.seed_key === "reading" ? "Your bookshelf" : a.seed_key === "mantra" ? "Your mantras" : "Your items"}</h2>${button("＋ Add item", "add-item", a.id)}</div><section class="panel">${
        favouritesFirst(data.items)
          .filter((i) => i.activity_id === a.id)
          .map(
            (i) =>
              `<article class="item-row"><div class="grow">${a.seed_key === "mantra" ? favouriteButton(i) : ""}<strong>${h(i.name)}</strong><p>${h([i.author, i.archived ? "Archived" : a.seed_key === "reading" ? i.status : "", i.description].filter(Boolean).join(" · "))}</p><small>${total(daily, a.id, i.id)} today · ${total(data.logs, a.id, i.id)} ${h(a.unit)} all time</small>${targetSummary(a, i, data, day)}</div>${!i.archived && !a.archived ? button("Log", "entry-item", i.id) : ""}${button("Edit", "edit-item", i.id)}${button(i.archived ? "Restore" : "Archive", "archive-item", i.id)}</article>`,
          )
          .join("") || empty
      }</section>`;
    content += `<div class="section-heading"><h2>Activity history</h2>${a.item_based ? select("Filter item", "item-filter", [["", "All items"], ...data.items.filter((i) => i.activity_id === a.id).map((i) => [i.id, i.name])], itemFilter, 'data-change="item-filter"') : ""}</div><p class="muted">All dates</p><section class="panel">${logList(
      data.logs.filter(
        (l) =>
          l.activity_id === a.id && (!itemFilter || l.item_id === itemFilter),
      ),
      data,
    )}</section>`;
  }
  if (page === "history")
    content = `<div class="section-heading"><h2>Your recorded moments</h2>${button(state.searchOpen ? "Close search" : "Search", "toggle-search")}${select("Activity", "activity-filter", [["", "All activities"], ...data.activities.map((a) => [a.id, a.name])], filter, 'data-change="filter"')}</div>${state.searchOpen ? `<form data-form="history-search" class="history-search"><input type="search" name="query" aria-label="Search history" placeholder="Activity, mantra, book or notes" value="${h(state.searchQuery ?? "")}"><button type="submit">Search all dates</button></form><p class="muted">${state.searchQuery ? "Results across all dates" : "Enter a search to look across all dates"}</p>` : ""}<section class="panel">${logList(
      (state.searchOpen && state.searchQuery ? searchLogs(data.logs, data, state.searchQuery) : daily).filter((l) => !filter || l.activity_id === filter),
      data,
    )}</section>`;
  if (page === "reports") content = reports(data, state);
  if (page === "settings")
    content = `<div class="settings-grid"><section class="panel padded"><h2>Your preferences</h2><p class="muted">${guestMode ? "Temporary guest journal - stored only in this browser" : `Signed in as ${h(email)}`}</p><form data-form="settings">${input("Your name", "display_name", data.settings.display_name, "text", 'required maxlength="100"')}${input("Timezone (IANA name)", "timezone", data.settings.timezone, "text", 'required list="timezones"')}<datalist id="timezones">${["Asia/Kolkata", "UTC", "Europe/London", "America/New_York", "Asia/Singapore"].map((z) => `<option>${z}</option>`).join("")}</datalist>${select(
      "Appearance",
      "appearance",
      [
        ["system", "Follow device"],
        ["light", "Light"],
        ["dark", "Dark"],
      ],
      data.settings.appearance,
    )}<p role="alert" class="error"></p><button class="primary">Save preferences</button></form></section><section class="panel padded"><h2>Make it your own</h2><p>Create activities, configure entry fields, or update your yoga and meditation types.</p>${button("＋ Create activity", "create-activity")}<p><a href="#activities">Manage existing activities →</a></p></section></div>`;
  if (page === "settings" && !guestMode && data.canCreateAccounts)
    content += `<section class="panel padded"><h2>Accounts</h2><p>Create a private account for someone you choose. A recovery email is optional.</p>${button("Create account", "create-account", "", "primary")}</section>`;
  if (!content)
    content =
      '<div class="empty"><h2>Page not found</h2><a href="#dashboard">Return to My day</a></div>';
  return `<div class="app"><aside class="sidebar"><a class="brand" href="#dashboard"><span>❧</span> My Journey</a><div class="sidebar-caption">YOUR EVERYDAY, WITH INTENTION</div><nav>${nav.map(([id, label, symbol]) => `<a href="#${id}" class="${page === id || (id === "activities" && detail) ? "selected" : ""}"><span aria-hidden="true">${symbol}</span>${label}</a>`).join("")}</nav><div class="sidebar-bottom"><div class="daily-note">❧<p>Little by little,<br>a little becomes a lot.</p></div><div class="profile"><span class="avatar">${h(data.settings.display_name[0])}</span><div class="grow"><strong>${h(data.settings.display_name)}</strong><small>One day at a time</small></div>${guestMode ? "" : button("Sign out", "signout")}</div></div></aside><div class="workspace"><header class="topbar"><span>YOUR EVERYDAY PRACTICE</span><div><span class="private-dot"></span>${guestMode ? "Guest journal" : "Private space"} ${button("Refresh", "refresh")}${guestMode ? "" : button("Sign out", "signout", "", "mobile-signout")}</div></header><main class="${page === "dashboard" ? "dashboard-main" : ""}">${guestMode ? `<p class="guest-notice" role="status">Temporary guest mode: entries are saved only in this browser, not Supabase. Clearing browser data removes them. Anyone using this browser profile can access them.</p>` : ""}<div class="error-banner" role="alert" hidden data-error></div><div class="page-heading"><div><span class="eyebrow">MAKE SPACE FOR YOURSELF</span><h1>${h(detail?.name ?? titles[page] ?? "Your journey")}</h1><p>${h(detail?.description ?? (page === "dashboard" ? formatInTimeZone(`${day}T12:00:00Z`, "UTC", "EEEE, MMMM d, yyyy") : "One small step at a time."))}</p></div>${page === "dashboard" || page === "history" || detail ? dates : ""}</div>${day !== today && (page === "dashboard" || detail || page === "history") ? `<p class="date-notice" role="status">Viewing ${h(day)} - entries will be saved for this date. ${button("Back to today", "today")}</p>` : ""}${content}<footer>Made for your everyday. ❧ One small step at a time.</footer></main></div></div>`;
}
function reports(data, state) {
  const period=state.period??7;
  const end=[state.reportEnd??state.day,localDay(new Date(),data.settings.timezone)].sort()[0];
  const start=period===365?`${end.slice(0,4)}-01-01`:period===0?`${end.slice(0,7)}-01`:moveDay(end,1-period);
  const days=[];
  for(let day=start;day<=end;day=moveDay(day,1)) days.push(day);
  const logs=data.logs.filter(l=>l.entry_type!=='used'&&habitDay(l,data.settings.timezone)>=start&&habitDay(l,data.settings.timezone)<=end);
  const activities=data.activities.filter(a=>!a.archived||logs.some(l=>l.activity_id===a.id));
  const bucket=day=>period===365?day.slice(0,7):day;
  const buckets=[...new Set(days.map(bucket))];
  const practiced=new Set(logs.map(l=>l.activity_id)).size;
  const cards=activities.map(a=>{
    const own=logs.filter(l=>l.activity_id===a.id), type=typeOf(a);
    const measured=measurementTotals(own,a), quantity=a.quantity_field_id&&measured.length<=1;
    const done=!!quickDoneValues(a);
    const unit=type==='maintain'?'achieved boundaries':type==='replace'?'successful replacements':done?'completed days':quantity?(measured[0]?.unit??a.unit):'entries';
    const chart=buckets.map(key=>{
      const rows=own.filter(l=>l.entry_type!=="started"&&bucket(habitDay(l,data.settings.timezone))===key);
      const value=type!=='build'?rows.filter(l=>['achieved','replaced'].includes(l.outcome)).length:done?new Set(rows.filter(l=>completed([l],a.id)).map(l=>habitDay(l,data.settings.timezone))).size:quantity?total(rows,a.id):rows.length;
      const range=days.filter(day=>bucket(day)===key);
      const progress=habitSummary({...data,logs:own},a,range);
      const missed=rows.some(l=>['not_achieved','not_replaced'].includes(l.outcome));
      const status=type==='replace'?(missed?'Mixed / missed':value>0?'Replaced':rows.length?'N/A':'No entry'):progress.achieved>0?'Done':missed?'Missed':progress.practised>0?'Partial':progress.started>0?'Started':rows.length?'Not done':progress.unknown===range.length?'Unknown':progress.applicable===0?'Off day':'No entry';
      return {key,value,status,label:period===365?(type==='replace'?`${progress.successes} replaced`: `${progress.achieved} goals`):status};
    });
    const sum=chart.reduce((n,p)=>n+p.value,0),max=Math.max(1,...chart.map(p=>p.value));
    const summary=habitSummary({...data,logs},a,days);
    const headline=done?`Done on ${sum} ${sum===1?"day":"days"}`:type==='maintain'?`Boundary kept ${sum} ${sum===1?"time":"times"}`:type==='replace'?`${sum} successful replacements`:`${sum.toLocaleString()} ${unit}`;
    const completion=type==='replace'?`${summary.incomplete} not replaced`:summary.goalDays?`${summary.achieved} / ${summary.goalDays} daily goals reached`:type==='maintain'?`${summary.achieved} / ${summary.recorded} recorded days achieved`:`${summary.practised} days with progress`;
    const startNote=summary.started?`${summary.started} ${summary.started===1?'day':'days'} with a small step. `:'';
    const details=type==='maintain'||type==='replace'?`${own.filter(l=>['not_achieved','not_replaced'].includes(l.outcome)).length} ${type==='maintain'?'not achieved':'not replaced'}; ${own.filter(l=>l.outcome==='not_applicable').length} not applicable`:measured.length>1?'Measurements changed: chart shows entry counts.':`${new Set(own.map(l=>habitDay(l,data.settings.timezone))).size} ${new Set(own.map(l=>habitDay(l,data.settings.timezone))).size===1?"day":"days"} recorded`;
    return `<article class="insight-card"><header>${cardIcon(a)}<a href="#activity/${h(a.id)}">${h(a.name)}</a></header><div class="insight-result"><strong>${h(headline)}</strong><span>${h(completion)}</span></div><div class="insight-bars labeled-bars" role="list" aria-label="${h(a.name)}: ${h(unit)} by ${period===365?'month':'day'}">${chart.map(p=>`<div class="labeled-column" role="listitem" aria-label="${h(p.key)}: ${p.value} ${h(unit)}, ${h(p.status)}"><strong class="bar-value">${p.value}</strong><div class="bar-track"><span class="bar-fill ${p.status==='Done'||p.status==='Replaced'?'bar-done':p.status==='Missed'||p.status==='Not done'?'bar-missed':'bar-partial'}" style="height:${100*p.value/max}%"></span>${p.value===0?'<i class="bar-zero"></i>':''}</div><time datetime="${h(p.key)}">${h(formatInTimeZone(`${p.key}${period===365?'-01':''}T12:00:00Z`,'UTC',period===365?'MMM':'dd MMM'))}</time><small class="bar-status">${h(p.label)}</small></div>`).join('')}</div><small class="insight-explanation">${h(startNote+details)}${summary.missing?` ? ${summary.missing} scheduled days without an entry`:''}${summary.unknown?` ? ${summary.unknown} days with unknown historical targets`:''}</small></article>`;
  });
  return `<div class="report-controls">${select('Period','period',[[7,'Week - last 7 days'],[0,'Month - to date'],[365,'Year - to date']],period,'data-change="period"')}${input('Ending on','report-end',end,'date','data-change="report-end"')}</div><div class="insight-overview"><strong>${practiced} / ${activities.length} habits recorded</strong><span>${logs.length} entries</span><span>${h(start)} to ${h(end)}</span></div><p class="insight-note muted">Values and dates are shown on every bar. Green = achieved; amber = progress; red = recorded miss. No entry means unrecorded. Year view shows monthly totals; each chart has its own scale.</p><div class="insight-grid">${cards.join('')||'<p>No habits yet.</p>'}</div><details class="insight-records"><summary>Detailed records (${logs.length})</summary>${logList(logs,data)}</details><details><summary>Weekly reflection</summary>${button('Reflect on this week','reflection')}</details>`;
}
export function authView(mode) {
  return `<main class="auth-page"><section class="auth-intro"><div class="brand">❧ My Journey</div><span class="eyebrow">SMALL STEPS. MEANINGFUL DAYS.</span><h1>A little progress,<br>every day.</h1><p>A quiet place for your everyday rituals.<br>Drink water. Turn a page. Find your balance.</p><div class="auth-art" aria-hidden="true">✧ ❧ ◌</div><small>Your journey is yours alone.</small></section><section class="auth-form"><span class="eyebrow">WELCOME TO YOUR SPACE</span><h2>${mode === "recovery" ? "Choose a new password" : mode === "reset" ? "A fresh start" : "Welcome back"}</h2><p class="muted">Make time for the things that matter to you.</p><form data-form="auth">${mode !== "recovery" ? input(mode === "reset" ? "Recovery email" : "Username or email", "email", "", mode === "reset" ? "email" : "text", mode === "reset" ? 'required autocomplete="email"' : 'required autocomplete="username" autocapitalize="none" spellcheck="false"') : ""}${mode !== "reset" ? input("Password", "password", "", "password", `required autocomplete="${mode === "recovery" ? "new-password" : "current-password"}" ${mode === "recovery" ? 'minlength="12"' : ""}`) : ""}<button class="primary wide">${mode === "recovery" ? "Update password" : mode === "reset" ? "Send recovery link" : "Sign in to My Journey"}</button><p role="status" data-auth-message></p></form>${mode !== "recovery" ? button(mode === "reset" ? "Back to sign in" : "Forgot your password?", "auth-mode", "", "text-button") : ""}<p class="small muted">Accounts are created by the administrator. Email is optional; without one, ask the administrator to reset a forgotten password.</p></section></main>`;
}
