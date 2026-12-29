// Run with node --test prototype.test.cjs. No browser or install required.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const source = ["icons", "data", "app", "eats", "train"]
  .map((file) =>
    readFileSync(path.join(__dirname, "dist", file + ".js"), "utf8"),
  )
  .join("\n");
function harness() {
  let storage;
  const element = {
    querySelector() {},
    focus() {},
    showModal() {},
    classList: { add() {}, remove() {} },
  };
  const context = vm.createContext({
    document: {
      querySelector: () => element,
      addEventListener() {},
      body: { dataset: {} },
    },
    localStorage: {
      getItem: () => storage,
      setItem: (_, value) => (storage = value),
    },
    structuredClone,
    window: { scrollTo() {} },
    matchMedia: () => ({ matches: true }),
    setInterval() {},
    setTimeout() {},
    clearTimeout() {},
    assert,
  });
  vm.runInContext(source, context);
  return (code) => vm.runInContext(code, context);
}
test("All 24 designs and detail screens render with known handlers", () => {
  harness()(`
 startLog()
 startReview(0)
 actions.start()
 const expected="welcome home memories together settings month year eats map pick solo suggest place log review train routines exercises workout attendance muscles records visit".split(" ")
 const distinct=new Set()
 for (const key of expected){
 page=key;arg=key==='solo'?3:0
 for(let index=0;index<(key==='eats'?3:1);index++){
 eatsTab=index
 const html=pages[key](); distinct.add(html)
 assert.ok(html.includes('<h1>'),key)
 assert.ok(!html.includes('undefined'),key)
 for(const [,name] of html.matchAll(/data-act="([^:"]+)/g))assert.ok(pages[name]||actions[name],name)
 }
 }
 assert.equal(distinct.size,25) // three Eats segments plus the extra visit detail
 `);
});
test("Both people can review one date and solo meals stay out of the other profile", () => {
  harness()(`
 assert.equal(visible().length,6)
 actions.newLog(0)
 actions.saveVisit()
 let id=arg
 actions.star(5);actions.saveReview()
 db.user=0
 assert.equal(visible().length,6)
 startReview(id)
 actions.star(4);actions.saveReview()
 db=restore()
 assert.equal(rating(getVisit(id)),4.5)
 assert.equal(getVisit(id).reviews[1].stars,5)
 assert.equal(getVisit(id).reviews[0].stars,4)
 assert.ok(visible().every(v=>v.solo===null))
 `);
});
test("A reroll changes places when possible and honors filters", () => {
  harness()(`
 actions.startPick();const first=pick;roll()
 assert.notEqual(first,pick)
 source="Both saved";roll()
 assert.equal(pick.id,1)
 cuisine="Taiwanese";roll()
 assert.equal(pick,undefined)
 `);
});
test("Only checked sets contribute to volume and records. Same-day visits count once.", () => {
  harness()(`
 const original=daysFor().size,trained=daysFor().has(offset())
 for(let i=0;i<2;i++){
 actions.start()
 const set=active().blocks[0].sets[0];set.weight=145;set.reps=8
 actions.done(0,0);db=restore()
 assert.ok(active().blocks[0].sets[0].done)
 actions.finish();sheetCallback()
 assert.equal(volume(sessions()[0].sets),1160)
 assert.equal(bestFor(0).weight,145)
 assert.equal(active(),null)
 }
 assert.equal(daysFor().size,original+(trained?0:1))
 assert.equal(monday("2027-01-03"),"2026-12-28")
 assert.equal(monday("2027-01-04"),"2027-01-04")
 `);
});
test("Input is escaped and zero reps cannot be completed", () => {
  harness()(`
 db.names[0]="<b>Test</b>";assert.ok(!pages.home().includes("<b>Test"))
 actions.start()
 active().blocks[0].sets[0].reps=0
 actions.done(0,0)
 assert.equal(active().blocks[0].sets[0].done,false)
 `);
});
