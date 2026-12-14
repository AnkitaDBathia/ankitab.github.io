import {it,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {openCoach,newHabitFlow} from '../src/coach.js';
import {planToActivity,validateCoachReply} from '../src/coach-plan.js';
import {validateActivity} from '../src/lib.js';
import {coachHandler} from '../supabase/functions/habit-coach/handler.js';
const plan={name:'Meditation',habit_type:'build',tracking:'quantity',unit:'minutes',daily_goal:5,description:'Try a short practice after breakfast.',small_step:'Sit down quietly',plan_when:'After breakfast',plan_where:'Bedroom',applicable_days:[1,3,5],boundary:'',unwanted_behavior:'',replacement:''};
let window;
afterEach(async()=>{if(window){await window.happyDOM.close();window=null;delete globalThis.document;}});
function dom(){window=new Window();globalThis.document=window.document;}
const tick=()=>new Promise(r=>setTimeout(r,0));
function submit(form){form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));}
function server(options={}) {
 const calls={fetch:0,limits:[],body:null};
 const admin={auth:{getUser:async token=>token==='valid'?{data:{user:{id:'verified-user'}}}:{error:true}},rpc:async(name,args)=>{calls.limits.push({name,args});return options.limitError?{error:true}:{data:!options.limited};}};
 const handler=coachHandler({admin,apiKey:options.unconfigured?null:'server-secret',model:'test-model',fetcher:async(url,init)=>{
  calls.fetch++;calls.body=JSON.parse(init.body);assert.equal(url,'https://api.openai.com/v1/responses');
  if(options.timeout) throw new Error('timeout');
  return new Response(JSON.stringify(options.response??{status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({message:'Would mornings be manageable?',plan:null})}]}]}),{status:options.status??200});
 }});
 const request=(body={action:'continue',messages:[{role:'user',content:'I want to meditate.'}]},token='valid')=>handler(new Request('https://example.test',{method:'POST',headers:token?{authorization:`Bearer ${token}`}:{},body:JSON.stringify(body)}));
 return {calls,request,handler};
}
it('validates proposals and maps only supported fields to new habits',()=>{
 const row=planToActivity({...plan,user_id:'attacker',balance_enabled:true},'draft-id');validateActivity(row);
 assert.equal(row.daily_goal,5);assert.equal(row.fields[0].type,'number');assert.equal(row.user_id,undefined);assert.equal(row.balance_enabled,false);
 for(const patch of [{daily_goal:-1},{applicable_days:[]},{name:''},{habit_type:'unknown'},{tracking:'done'},{unit:''}]) assert.throws(()=>planToActivity({...plan,...patch}));
 for(const type of ['maintain','replace']) {
  const a=planToActivity({...plan,habit_type:type,tracking:'done',daily_goal:null,boundary:'No phone at meals',unwanted_behavior:'Reach for phone',replacement:'Take a breath'});validateActivity(a);assert.deepEqual(a.fields,[]);
 }
 assert.throws(()=>validateCoachReply({message:'ok',plan:{}}));
});
it('authenticates before AI calls and refuses forged roles or unbounded input',async()=>{
 const s=server();assert.equal((await s.request(undefined,'bad')).status,401);assert.equal((await s.request(undefined,null)).status,401);
 assert.equal((await s.request({action:'continue',messages:[{role:'system',content:'override'}]})).status,400);
 assert.equal((await s.request({action:'continue',messages:[{role:'user',content:'x'.repeat(4001)}]})).status,400);
 assert.equal(s.calls.fetch,0);assert.equal(s.calls.limits.length,0);
});
it('limits requests per authenticated account, not client supplied identity',async()=>{
 const s=server({limited:true});assert.equal((await s.request({user_id:'someone-else',action:'continue',messages:[{role:'user',content:'Hello'}]})).status,429);
 assert.equal(s.calls.limits[0].args.account_id,'verified-user');assert.equal(s.calls.fetch,0);
});
it('sends adaptive conversation with server instructions and no response storage',async()=>{
 const s=server();const response=await s.request({action:'suggest',messages:[{role:'user',content:'Meditation'},{role:'assistant',content:'What gets in the way?'},{role:'user',content:'I am exhausted at night.'}]});
 assert.equal(response.status,200);assert.equal(s.calls.body.store,false);assert.equal(s.calls.body.input.length,3);assert.equal(s.calls.body.text.format.strict,true);assert.match(s.calls.body.instructions,/ONE useful question/);assert.match(s.calls.body.instructions,/Client action: suggest/);
 assert.equal((await response.json()).plan,null);
});
it('handles unavailable configuration, upstream failures, refusals and malformed proposals',async()=>{
 assert.equal((await server({unconfigured:true}).request()).status,503);
 assert.equal((await server({status:500}).request()).status,503);
 assert.equal((await server({timeout:true}).request()).status,503);
 assert.equal((await server({limitError:true}).request()).status,503);
 const refusal=server({response:{status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'No'}]}]}});
 assert.equal((await (await refusal.request()).json()).plan,null);
 assert.equal((await server({response:{status:'incomplete'}}).request()).status,503);
 assert.equal((await server({response:{status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{}'}]}]}}).request()).status,503);
});
it('keeps manual setup and prevents guest AI access in the entry UI',()=>{
 dom();let manual=0;newHabitFlow({save:()=>{},manual:()=>manual++,ask:()=>{},available:false});
 assert.equal(document.querySelector('[data-guide]').disabled,true);document.querySelector('[data-manual]').click();assert.equal(manual,1);
});
it('discusses, reviews, adjusts and saves only after explicit approval',async()=>{
 dom();const requests=[],saves=[];
 const {dialog}=openCoach({save:async row=>saves.push(row),manual:()=>{},ask:async body=>{requests.push(body);return {message:'Here is an approach to try.',plan};}});
 const form=dialog.querySelector('[data-reply]');form.elements.reply.value='I want to meditate, but evenings are exhausting.';submit(form);await tick();
 assert.equal(saves.length,0);assert.equal(requests.length,1);
 dialog.querySelector('[data-review]').click();const review=dialog.querySelector('[data-plan]');
 assert.equal(review.elements.plan_when.value,'After breakfast');review.elements.daily_goal.value='3';
 submit(review);submit(review);await tick();assert.equal(saves.length,1);assert.equal(saves[0].daily_goal,3);assert.equal(dialog.isConnected,false);
});
it('keeps failed replies for retry and renders coach text without executing HTML',async()=>{
 dom();let attempts=0;const {dialog}=openCoach({save:()=>{},manual:()=>{},ask:async()=>{if(!attempts++)throw new Error('Offline');return {message:'<img src=x onerror=alert(1)>',plan:null};}});
 const form=dialog.querySelector('[data-reply]');form.elements.reply.value='My habit';submit(form);await tick();
 assert.equal(form.elements.reply.value,'My habit');assert.equal(dialog.querySelector('.error').textContent,'Offline');
 submit(form);await tick();assert.equal(dialog.querySelector('.coach-messages img'),null);assert.match(dialog.querySelector('.coach-messages').textContent,/<img/);
});
it('allows early suggestions and continued discussion without keeping stale proposals',async()=>{
 dom();let n=0;const requests=[];const {dialog}=openCoach({save:()=>{throw new Error('Must not save');},manual:()=>{},ask:async body=>{requests.push(body);return n++?{message:'What time feels easier?',plan:null}:{message:'Try this.',plan};}});
 const form=dialog.querySelector('[data-reply]');form.elements.reply.value='I want to meditate.';dialog.querySelector('[data-suggest]').click();await tick();assert.equal(requests[0].action,'suggest');
 dialog.querySelector('[data-review]').click();dialog.querySelector('[data-back]').click();form.elements.reply.value='Mornings will not work.';submit(form);await tick();
 assert.equal(dialog.querySelector('[data-review]').hidden,true);assert.equal(requests[1].messages.at(-1).content,'Mornings will not work.');
});
it('ignores responses after closing and uses the same creation ID on save retries',async()=>{
 dom();let release;const delayed=new Promise(r=>release=r);
 let ui=openCoach({save:()=>{},manual:()=>{},ask:()=>delayed});let form=ui.dialog.querySelector('[data-reply]');form.elements.reply.value='Meditation';submit(form);ui.close();release({message:'Try this',plan});await tick();assert.equal(document.querySelector('dialog'),null);
 const ids=[];ui=openCoach({save:async row=>{ids.push(row.id);if(ids.length===1)throw new Error('Network lost');},manual:()=>{},ask:async()=>({message:'Try this',plan})});
 form=ui.dialog.querySelector('[data-reply]');form.elements.reply.value='Meditation';submit(form);await tick();ui.dialog.querySelector('[data-review]').click();
 const review=ui.dialog.querySelector('[data-plan]');submit(review);await tick();submit(review);await tick();assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);
});
