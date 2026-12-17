import {it,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
import {openCoach,newHabitFlow} from '../src/coach.js';
import {profiles,nextQuestion,chooseAnswer,canSuggest,suggestPlan} from '../src/coach-rules.js';
import {planToActivity} from '../src/coach-plan.js';
import {validateActivity} from '../src/lib.js';
import {createGuestStore} from '../src/guest.js';
const tick=()=>new Promise(r=>setTimeout(r,0));
let window;
afterEach(async()=>{if(window){await window.happyDOM.close();window=null;delete globalThis.document;}});
function dom(){window=new Window();globalThis.document=window.document;}
// Walk the actual question graph, not a fabricated final answer object.
function journey(picks={},fallback=0){let a={},trace=[];for(let i=0;i<32;i++){
 const question=nextQuestion(a);if(!question)return {answers:a,trace,result:suggestPlan(a)};
 assert.notEqual(question.id,'fit');const choices=question.options.filter(o=>!['none','back'].includes(o.value));
 const value=picks[question.id]??choices[fallback%choices.length].value;
 assert.ok(choices.some(o=>o.value===value),`${question.id}: ${value}`);trace.push(question);a=chooseAnswer(a,value);
 }throw new Error('Question loop did not terminate');}
const base={habit:'meditate',purpose:'care',experience:'sometimes'};
it('uses combined fatigue, timing and capacity answers to select follow-ups',()=>{
 const packed=nextQuestion({...base,obstacle:'tired',time:'evening',capacity:'packed'});
 assert.match(packed.prompt,/mornings are packed/);assert.ok(!packed.options.some(o=>o.value==='earlier'));
 const room=nextQuestion({...base,obstacle:'tired',time:'evening',capacity:'room'});
 assert.ok(room.options.some(o=>o.value==='earlier'));
 const a=journey({habit:'meditate',obstacle:'tired',time:'evening',capacity:'packed',adjust:'break',anchor:'lunch'});
 assert.equal(a.result.plan.plan_when,'After lunch');assert.ok(a.result.reasons.some(r=>r.includes('packed')));
 const b=journey({habit:'meditate',obstacle:'tired',time:'evening',capacity:'room',adjust:'earlier',anchor:'breakfast'});
 assert.equal(b.result.plan.plan_when,'After breakfast');assert.ok(b.result.reasons.some(r=>r.includes('morning opening')));
});
it('distinguishes forgetting, getting started, uncertainty and variable routines',()=>{
 const forget=journey({habit:'read',obstacle:'forget'}),start=journey({habit:'read',obstacle:'starting',startBlock:'setup'});
 assert.ok(forget.trace.find(q=>q.id==='anchor').prompt.includes('remind'));
 assert.ok(!forget.trace.some(q=>q.id==='startBlock'));assert.ok(start.trace.some(q=>q.id==='startBlock'));
 assert.ok(start.trace.find(q=>q.id==='cue').why.includes('setup'));
 const unsure=journey({habit:'journal',obstacle:'unsure',recall:'unknown',experiment:'starting'});
 assert.ok(unsure.trace.some(q=>q.id==='experiment'));assert.ok(unsure.result.reasons.some(r=>r.includes('uncertain')));
 const varying=journey({habit:'walk',obstacle:'irregular',variation:'meal',anchor:'lunch'});
 assert.equal(varying.result.plan.plan_when,'After lunch');assert.ok(varying.result.reasons.some(r=>r.includes('routine varies')));
});
it('adapts mantra quantities to repetition effort and asks about conflicting commitments',()=>{
 const long=nextQuestion({habit:'mantra',mantra:'gip',length:'long',purpose:'spiritual',experience:'new',obstacle:'forget',time:'morning',anchor:'prayer',place:'prayer'});
 assert.equal(long.id,'size');assert.ok(long.options.some(o=>o.value==='5'));assert.ok(!long.options.some(o=>o.value==='27'));
 const p=journey({habit:'meditate',obstacle:'tired',time:'evening',capacity:'packed',adjust:'fewer',size:'30',sizeCheck:'smaller',schedule:'daily',frequencyCheck:'fewer'});
 assert.ok(p.trace.some(q=>q.id==='sizeCheck'));assert.ok(p.trace.some(q=>q.id==='frequencyCheck'));
 assert.equal(p.result.plan.daily_goal,2);assert.deepEqual(p.result.plan.applicable_days,[1,3,5]);
});
it('does not convert an earlier wake wish into a plan to reduce rest',()=>{
 const j=journey({habit:'wake',obstacle:'late',rest:'protect',sleepApproach:'morning',sleepReady:'no',clock:'22:00'});
 assert.equal(j.result.plan.name,'Evening wind-down');assert.equal(j.result.plan.plan_when,'At 22:00');
 assert.match(j.result.reasons[0],/room for rest/);
 const s=journey({habit:'sleep',rest:'protect',sleepApproach:'phone',clock:'21:30'});
 assert.equal(s.result.plan.name,'Evening wind-down');
});
it('labels incomplete proposals and refuses missing boundary or replacement decisions',()=>{
 assert.equal(canSuggest({}),false);assert.equal(canSuggest({habit:'boundary'}),false);assert.equal(canSuggest({habit:'replace',trigger:'bored'}),false);
 const result=suggestPlan({habit:'read'});assert.equal(result.plan.daily_goal,null);assert.equal(result.plan.plan_when,'');assert.ok(result.unresolved.length>=4);
 assert.throws(()=>chooseAnswer({},'invented'));assert.equal(nextQuestion({habit:'none'}).id,'fit');assert.equal(canSuggest({habit:'none'}),false);
});
it('produces valid plans across every profile and varied complete answer paths',()=>{
 for(const habit of Object.keys(profiles))for(let variation=0;variation<8;variation++){
  const j=journey({habit},variation);const row=planToActivity(j.result.plan,'draft');validateActivity(row);
  assert.ok(j.trace.length<24);assert.ok(j.result.reasons.every(r=>typeof r==='string'));
  assert.ok(j.trace.every(q=>q.options.length>1&&q.options.some(o=>o.value==='none')));
  assert.equal(row.user_id,undefined);assert.equal(row.balance_enabled,false);
 }
});
it('saves generated build, boundary and replacement habits with the existing guest store',async()=>{
 dom();const store=createGuestStore(window.localStorage);await store.load();
 for(const habit of ['meditate','boundary','replace']){
  const j=journey({habit});const row=planToActivity(j.result.plan,crypto.randomUUID());
  const saved=await store.save('activities',row);assert.equal(saved.name,row.name);assert.equal(saved.habit_type,row.habit_type);
 }
});
it('offers guided and manual setup without requiring a signed-in AI account',()=>{
 dom();let manual=0;newHabitFlow({save:()=>{},manual:()=>manual++});
 assert.equal(document.querySelector('[data-guide]').disabled,false);document.querySelector('[data-manual]').click();assert.equal(manual,1);
});
it('guided flow has selectable answers only and saves solely after approval',async()=>{
 dom();const saved=[];const {dialog}=openCoach({save:async row=>saved.push(row),manual:()=>{}});
 assert.equal(dialog.querySelector('textarea,input'),null);
 dialog.querySelector('[data-choice="read"]').click();dialog.querySelector('[data-suggest]').click();
 assert.match(dialog.textContent,/Still provisional/);assert.equal(saved.length,0);
 dialog.querySelector('[data-create]').click();dialog.querySelector('[data-create]').click();await tick();
 assert.equal(saved.length,1);assert.equal(saved[0].daily_goal,null);assert.equal(dialog.isConnected,false);
});
it('changing an earlier answer discards dependent choices and recomputes the path',()=>{
 dom();const {dialog}=openCoach({save:()=>{},manual:()=>{}});
 for(const value of ['meditate','care','sometimes','tired','evening','packed'])dialog.querySelector(`[data-choice="${value}"]`).click();
 assert.match(dialog.querySelector('[data-question]').textContent,/mornings are packed/);
 dialog.querySelector('[data-rewind="3"]').click();dialog.querySelector('[data-choice="forget"]').click();
 assert.ok(dialog.querySelector('[data-choice="morning"]'));dialog.querySelector('[data-choice="morning"]').click();
 assert.match(dialog.querySelector('[data-question]').textContent,/remind/);assert.ok(!dialog.querySelector('[data-choice="packed"]'));
});
it('None fit and review controls never save or force a recommendation',()=>{
 dom();let manual=0;const {dialog}=openCoach({save:()=>{throw new Error('Must not save');},manual:()=>manual++});
 dialog.querySelector('[data-choice="none"]').click();assert.match(dialog.textContent,/will not guess/);
 dialog.querySelector('[data-choice="back"]').click();assert.ok(dialog.querySelector('[data-choice="meditate"]'));
 dialog.querySelector('[data-choice="none"]').click();dialog.querySelector('[data-choice="general"]').click();
 dialog.querySelector('[data-suggest]').click();dialog.querySelector('[data-adjust]').click();assert.equal(manual,1);
});
it('retains the creation ID for retries and closes without saving on cancel',async()=>{
 dom();const ids=[];let ui=openCoach({save:async row=>{ids.push(row.id);if(ids.length===1)throw new Error('Offline');},manual:()=>{}});
 ui.dialog.querySelector('[data-choice="read"]').click();ui.dialog.querySelector('[data-suggest]').click();
 ui.dialog.querySelector('[data-create]').click();await tick();assert.match(ui.dialog.textContent,/Offline/);
 ui.dialog.querySelector('[data-create]').click();await tick();assert.equal(ids[0],ids[1]);
 ui=openCoach({save:()=>{throw new Error('Must not save');},manual:()=>{}});ui.close();assert.equal(document.querySelector('dialog'),null);
});
it('has no AI transport, model schema or API credential requirements in the guide',()=>{
 for(const file of ['coach.js','coach-rules.js','coach-plan.js']){
  const source=readFileSync(new URL('../src/'+file,import.meta.url),'utf8');assert.doesNotMatch(source,/fetch\(|functions\.invoke|OPENAI_API_KEY|HABIT_COACH_MODEL|validateCoachReply/);
 }
 const data=readFileSync(new URL('../src/data.js',import.meta.url),'utf8');assert.doesNotMatch(data,/askHabitCoach|functions\.invoke/);
});

it('responds to fading motivation with compatible support, and treats exhaustion separately',()=>{
 const j=journey({habit:'mantra',obstacle:'motivation',motivationCause:'bored',support:'enjoy',supportDetail:'space'});
 assert.match(j.result.plan.description,/peaceful, comfortable/);
 assert.ok(!j.trace.find(q=>q.id==='supportDetail').options.some(o=>/show|snack|music/i.test(o.label)));
 const tired=journey({habit:'yoga',obstacle:'motivation',motivationCause:'tired'});
 assert.ok(tired.trace.some(q=>q.id==='capacity'));
 assert.ok(!tired.trace.some(q=>q.id==='support'));
 const skip=journey({habit:'read',obstacle:'motivation',motivationCause:'results',support:'skip'});
 assert.ok(!skip.trace.some(q=>q.id==='supportDetail'));
 assert.doesNotMatch(skip.result.plan.description,/Your chosen support/);
 const commit=journey({habit:'walk',obstacle:'motivation',motivationCause:'bored',support:'commit',supportDetail:'buddy'});
 assert.match(commit.result.plan.description,/Agree a realistic practice time/);
});
