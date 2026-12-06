"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");

const start = app.indexOf("  let savingRideEdit = false;");
const end = app.indexOf("  async function deleteCurrentDayEntry(", start);
assert.ok(start !== -1 && end > start);
const editCode = app.slice(start, end);
const wiringStart = app.indexOf('    for (const selector of ["#log", "#archiveDetailContent"])');
const wiringEnd = app.indexOf('    $("#allDaysView")?.addEventListener', wiringStart);
assert.ok(wiringStart >= 0 && wiringEnd > wiringStart);
const editWiring = app.slice(wiringStart, wiringEnd);

function domFixture(dayId) {
  function node() {
    return {
      handlers: new Map(), dataset: {}, hidden: false, disabled: false, value: "",
      addEventListener(type, handler) { this.handlers.set(type, handler); },
      async trigger(type, event) { return this.handlers.get(type)?.(event); },
      setAttribute() {}
    };
  }
  const log = node(), detail = node(), editor = node(), form = node();
  const error = node(), cancel = node(), save = node(), name = node(), rideTime = node(), rideWait = node();
  detail.dataset.editArchiveDayId = dayId;
  const elements = { "#log": log, "#archiveDetailContent": detail };
  const dom = {
    editor, log, form, rideTime, rideWait, error, save,
    select: (selector) => elements[selector] || null,
    document: {
      createElement(tag) { assert.equal(tag, "dialog"); return editor; },
      body: { append(value) { assert.equal(value, editor); elements[".rideEditDialog"] = value; } }
    }
  };
  form.elements = { namedItem: (key) => ({ rideTime, rideWait })[key] };
  editor.querySelector = (selector) => ({
    form, "[data-edit-ride-error]": error, "[data-edit-ride-cancel]": cancel, "[data-edit-ride-name]": name
  })[selector];
  form.querySelector = () => save;
  editor.showModal = () => { editor.open = true; };
  editor.close = () => { editor.open = false; void editor.trigger("close"); };
  editor.remove = () => { delete elements[".rideEditDialog"]; };
  return dom;
}

const at = (hours, minutes, seconds = 0) => new Date(2026, 11, 3, hours, minutes, seconds).getTime();
const ride = {
  id: "session-a", parkDayId: "day-a", parkSlug: "europa-park", rideName: "Voltron",
  status: "ridden", startedAt: at(17, 7), endedAt: at(17, 12, 21), duration: 321000,
  priceEuro: 4, type: "single", posted: 10, ticketComboId: "combo", admissionType: "virtual_line", synced: true
};
const day = { id: "day-a", park_slug: "europa-park", started_at: new Date(at(15, 0)).toISOString() };
const closedDay = { ...day, ended_at: new Date(at(22, 0)).toISOString() };
const activeButton = { dataset: { editRideId: ride.id, editRideDay: day.id } };
const archiveButton = { dataset: { ...activeButton.dataset, editRideArchive: "true" } };

function fixture(state = {}) {
  const owner = state.owner ?? null;
  const calls = [];
  const cache = new Map(state.cache || []);
  let postedUpdate;
  const db = state.backend
    ? { from(table) {
      calls.push(["from", table]); return {
        update(payload) { postedUpdate = payload; return this; },
        eq(key, value) { calls.push([key, value]); return this; },
        select(fields) {
          calls.push(["select", fields]);
          return state.response || { data: [{ id: ride.id }] };
        }
      };
    } }
    : null;
  return new Function("day", "ride", "owner", "supa", "cache", "state", "calls", "payload",
    `const $ = state.dom?.select || (() => ({ dataset: { editArchiveDayId: day.id } }));
      const document = state.dom?.document;
      const toast = (message) => cache.set("toast", message);
      const renderAll = () => cache.set("rendered", true);
      const currentUserId = () => owner;
      const isNonRideSession = row => row.rideName === "show";
      const escapeHtml = String, parkStoreKey = (base, slug) => base + ":" + slug;
      const parkDayStartMs = row => Date.parse(row.started_at), parkDayEndMs = row => Date.parse(row.ended_at) || 0;
      const minutesRounded = n => Math.round(n / 60000), venueIsFair = slug => slug === "fair";
      let parkDay = state.archived ? null : day, activeParkSlug = state.activeSlug || day.park_slug;
      let sessions = state.archived ? [] : [ride];
      let parkArchive = state.archived && !state.otherPark ? [{ day, sessions: [ride] }] : [];
      let globalArchiveEntries = state.archived ? [{ day, sessions: [ride] }] : [];
      let finishingQueue = false, savingFairRide = false, savingWinterShow = false, savingDirectRepeat = false;
      const store = { get: (k,d) => cache.get(k) || d, set: (k,v) => cache.set(k,v) };
      const persistLocalState = () => cache.set("persisted", true);
      ${editCode}
      if (state.dom) { ${editWiring} }
      return { editRideButtonHtml, changedRideTimes, saveRideEdit, localRideDateTime,
        data: () => ({ sessions, parkArchive, globalArchiveEntries, cache, calls, payload: payload() }) };`)(
          state.day || day, ride, owner, db, cache, state, calls, () => postedUpdate);
}

(async () => {
  const local = fixture();
  const preserve = local.changedRideTimes(ride, day, "2026-12-03T19:00", "5", false);
  assert.equal(preserve.duration, 321000, "time-only change preserves sub-minute measurement");
  assert.equal(preserve.startedAt, at(18, 54, 39));
  assert.throws(() => local.changedRideTimes(ride, day, "2026-12-03T14:59", "0", false), /innerhalb/);
  assert.throws(() => local.changedRideTimes(ride, closedDay, "2026-12-03T22:01", "0", false), /innerhalb/);
  assert.throws(() => local.changedRideTimes(ride, day, "2026-02-31T19:00", "5", false), /prüfen/);
  assert.throws(() => local.changedRideTimes(ride, day, "2026-12-03T19:00", "-1", false), /ganzen Minuten/);
  assert.throws(() => local.changedRideTimes(ride, day, "2026-12-03T19:00", "", false), /ganzen Minuten/);
  const overnight = local.changedRideTimes(ride, { ...day, ended_at: new Date(at(25, 0)).toISOString() }, "2026-12-04T00:20", "0", false);
  assert.equal(overnight.endedAt, at(24, 20));
  assert.match(local.editRideButtonHtml(ride, day), /data-edit-ride-id="session-a"/);
  assert.match(local.editRideButtonHtml(ride, day, true), /data-edit-ride-archive="true"/);
  assert.equal(local.editRideButtonHtml({ ...ride, status: "waiting" }, day), "");
  assert.equal(local.editRideButtonHtml({ ...ride, rideName: "show" }, day), "");
  assert.equal(await local.saveRideEdit(activeButton, ride, "2026-12-03T17:12", "5"), null, "exact no-op");
  await local.saveRideEdit(activeButton, ride, "2026-12-03T19:00", "0");
  assert.deepEqual(local.data().sessions[0], { ...ride, startedAt: at(19, 0), endedAt: at(19, 0), duration: 0 });
  assert.equal(local.data().cache.get("persisted"), true);

  const backend = fixture({ owner: "owner-a", backend: true, day: { ...day, user_id: "owner-a" } });
  await backend.saveRideEdit(activeButton, ride, "2026-12-03T19:00", "17");
  assert.deepEqual(backend.data().calls, [
    ["from", "queue_sessions"], ["id", ride.id], ["user_id", "owner-a"], ["park_day_id", day.id],
    ["status", "ridden"], ["select", "id"]
  ]);
  assert.deepEqual(backend.data().payload, {
    started_at: new Date(at(18, 43)).toISOString(), ended_at: new Date(at(19, 0)).toISOString(), wait_seconds: 1020
  });
  assert.equal(backend.data().sessions[0].admissionType, "virtual_line");

  const mismatch = fixture({ owner: "owner-a", backend: true, day: { ...day, user_id: "other-owner" } });
  await assert.rejects(mismatch.saveRideEdit(activeButton, ride, "2026-12-03T19:00", "17"), /erneut/);
  assert.deepEqual(mismatch.data().calls, []);
  const missing = fixture({ owner: "owner-a", backend: true, response: { data: [] } });
  await assert.rejects(missing.saveRideEdit(activeButton, ride, "2026-12-03T19:00", "17"), /nicht synchronisiert/);
  assert.deepEqual(missing.data().sessions, [ride]);

  const archiveKey = "naehen:parkArchive:europa-park";
  const archive = fixture({ owner: "owner-a", backend: true, day: closedDay, archived: true,
    otherPark: true, activeSlug: "phantasialand", cache: [[archiveKey, [{ day: closedDay, sessions: [ride] }]]] });
  await archive.saveRideEdit(archiveButton, ride, "2026-12-03T19:00", "15");
  assert.equal(archive.data().globalArchiveEntries[0].sessions[0].duration, 900000);
  assert.equal(archive.data().cache.get(archiveKey)[0].sessions[0].endedAt, at(19, 0));
  assert.equal(archive.data().cache.has("persisted"), false, "cross-venue edit must not persist another active venue");
  assert.deepEqual(local.changedRideTimes({ ...ride, duration: null }, closedDay, "2026-12-03T19:00", "", true),
    { startedAt: at(19, 0), endedAt: at(19, 0), duration: null }, "fair timestamp changes without inventing a queue");
  const dom = domFixture(day.id);
  const ui = fixture({ dom });
  await dom.log.trigger("click", { target: { closest(selector) {
    assert.equal(selector, "[data-edit-ride-id]");
    return activeButton;
  }}});
  assert.equal(dom.editor.open, true);
  assert.equal(dom.rideTime.value, "2026-12-03T17:12");
  assert.equal(dom.rideWait.value, "5");
  dom.rideTime.value = "2026-12-03T14:00";
  await dom.form.trigger("submit", { preventDefault() {} });
  assert.equal(dom.editor.open, true, "invalid values keep editor open");
  assert.match(dom.error.textContent, /innerhalb/);
  dom.rideTime.value = "2026-12-03T19:00";
  dom.rideWait.value = "17";
  await dom.form.trigger("submit", { preventDefault() {} });
  assert.equal(dom.editor.open, false);
  assert.equal(ui.data().sessions[0].duration, 1020000);
  assert.equal(ui.data().cache.get("toast"), "Fahrt korrigiert.");
  assert.equal(ui.data().cache.get("rendered"), true);
  console.log("PASS: ride edit validates, preserves metadata/time precision, scopes cloud writes, and updates active/archive caches");
})().catch(err => { console.error(err); process.exitCode = 1; });
