import {input,textarea,select,checkbox,valueOf,checked,sheet} from './ui.js';
import {validateCoachReply,validatePlan,planToActivity} from './coach-plan.js';

export function newHabitFlow({save,manual,ask,available=true}) {
 const choice=sheet('Create a habit',`<p>How would you like to set it up?</p>
 <div class="coach-actions"><button type="button" data-guide ${available?'':'disabled'}>Help me practise this habit</button><button type="button" data-manual>Set up myself</button></div>
 <p class="muted">Guided setup explores what will work in your life before creating anything.${available?'':' Sign in to use guided setup.'}</p>`,()=>{});
 choice.form.querySelector('[data-manual]').onclick=()=>{choice.close();manual(save);};
 choice.form.querySelector('[data-guide]').onclick=()=>{choice.close();openCoach({save,manual,ask});};
}
export function openCoach({save,manual,ask}) {
 const dialog=document.createElement('dialog');dialog.className='sheet coach-sheet';
 dialog.setAttribute('aria-label','Help me practise this habit');
 dialog.innerHTML=`<div class="sheet-content"><header><h2>Help me practise this habit</h2><button type="button" data-close aria-label="Close conversation">&times;</button></header>
 <p class="muted">An AI conversation to help you shape a practical approach. Your replies are sent to OpenAI. My Journey keeps this conversation only while this window is open; only the habit you approve is saved.</p>
 <section data-chat><div class="coach-messages" role="log" aria-live="polite" aria-label="Conversation"></div>
 <form data-reply>${textarea('Your reply','reply','')}<div class="coach-actions"><button class="primary" type="submit">Send</button><button type="button" data-suggest>Suggest a plan now</button><button type="button" data-review hidden>Review suggested habit</button></div></form></section>
 <section data-review-panel hidden></section><p class="error" role="alert"></p><p data-status role="status"></p>
 <button type="button" class="text-button" data-manual>Set up myself instead</button></div>`;
 document.body.append(dialog);
 let messages=[],proposal=null,busy=false,creating=false,created=false;
 const id=crypto.randomUUID(); // Reused after a save timeout to avoid creating a second habit.
 const list=dialog.querySelector('.coach-messages'),form=dialog.querySelector('[data-reply]'),error=dialog.querySelector('.error'),status=dialog.querySelector('[data-status]');
 const review=dialog.querySelector('[data-review-panel]'),reviewButton=dialog.querySelector('[data-review]');
 function bubble(role,text){const el=document.createElement('p');el.className=`coach-message coach-${role}`;const label=document.createElement('small');label.textContent=role==='user'?'You':'Coach';el.append(label,document.createTextNode(text));list.append(el);list.scrollTop=list.scrollHeight;}
 bubble('assistant','What habit would you like to practise, and what feels difficult about doing it regularly?');
 function close(){if(creating)return;dialog.close();dialog.remove();}
 dialog.querySelector('[data-close]').onclick=close;
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 dialog.querySelector('[data-manual]').onclick=()=>{if(creating)return;close();manual(save);};
 function setBusy(value){busy=value;form.querySelectorAll('button,textarea').forEach(b=>b.disabled=value);reviewButton.disabled=value;status.textContent=value?'Thinking about your reply...':'';}
 async function send(action){
  if(busy)return;
  const typed=valueOf(form,'reply').trim();
  if(action==='continue'&&!typed){error.textContent='Write a reply first.';return;}
  const content=typed||(messages.length?'Please suggest a manageable plan based on our conversation.':'Please help me decide how to practise the habit I have in mind.');
  if(content.length>4000){error.textContent='Please keep this reply under 4,000 characters.';return;}
  const candidate=[...messages,{role:'user',content}];
  if(candidate.length>60 || JSON.stringify({action,messages:candidate}).length>30000){error.textContent='This conversation is getting long. Review your proposal or use manual setup.';return;}
  error.textContent='';setBusy(true);
  try {
   const result=validateCoachReply(await ask({action,messages:candidate}));
   if(!dialog.isConnected)return;
   messages=[...candidate,{role:'assistant',content:result.message+(result.plan?`\nSuggested plan: ${JSON.stringify(result.plan)}`:'')}];
   bubble('user',content);bubble('assistant',result.message);
   // A correction invalidates the old proposal until the coach provides a revised one.
   proposal=result.plan;reviewButton.hidden=!proposal;
   form.elements.reply.value='';form.elements.reply.focus({preventScroll:true});
  } catch(e){if(dialog.isConnected)error.textContent=e.message||'Could not connect. Please try again.';}
  finally {if(dialog.isConnected)setBusy(false);}
 }
 form.onsubmit=event=>{event.preventDefault();void send('continue');};
 dialog.querySelector('[data-suggest]').onclick=()=>void send('suggest');
 reviewButton.onclick=()=>showReview();
 function showReview(){
  if(!proposal||busy)return;
  const p=proposal;error.textContent='';dialog.querySelector('[data-chat]').hidden=true;review.hidden=false;
  review.innerHTML=`<h3>Review your habit</h3><p class="muted">Change anything here. Nothing is saved until you choose Create habit.</p><form data-plan>
  ${input('Habit name','name',p.name,'text','required maxlength="100"')}
  ${select('Habit type','habit_type',[['build','Build a positive habit'],['maintain','Maintain a boundary'],['replace','Replace a response']],p.habit_type)}
  ${textarea('Your approach','description',p.description)}
  <div data-build>${select('Track','tracking',[['done','Done / not done'],['quantity','A quantity']],p.tracking)}
  <div data-quantity>${input('What are you counting?','unit',p.unit,'text','maxlength="40"')}${input('Daily target (optional)','daily_goal',p.daily_goal,'number','min="0.01" max="1000000" step="any"')}</div>
  ${input('Small starting step (preparation only)','small_step',p.small_step,'text','maxlength="200"')}</div>
  <div data-maintain>${textarea('Boundary','boundary',p.boundary)}</div>
  <div data-replace>${textarea('Trigger or unwanted behaviour','unwanted_behavior',p.unwanted_behavior)}${textarea('Healthier replacement','replacement',p.replacement)}</div>
  ${input('When? (optional)','plan_when',p.plan_when,'text','maxlength="200"')}${input('Where? (optional)','plan_where',p.plan_where,'text','maxlength="200"')}
  <fieldset><legend>Applicable days</legend><div class="habit-days">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,i)=>checkbox(label,`day-${i}`,p.applicable_days.includes(i))).join('')}</div></fieldset>
  <div class="coach-actions"><button type="submit" class="primary">Create habit</button><button type="button" data-back>Keep discussing</button></div></form>`;
  const planForm=review.querySelector('form');
  function update(){const type=valueOf(planForm,'habit_type');for(const key of ['build','maintain','replace'])planForm.querySelector(`[data-${key}]`).hidden=type!==key;planForm.querySelector('[data-quantity]').hidden=valueOf(planForm,'tracking')!=='quantity';}
  function read(){const type=valueOf(planForm,'habit_type'),quantity=type==='build'&&valueOf(planForm,'tracking')==='quantity';return validatePlan({
   ...Object.fromEntries(['name','description','small_step','plan_when','plan_where','boundary','unwanted_behavior','replacement'].map(key=>[key,valueOf(planForm,key)])),
   habit_type:type,tracking:quantity?'quantity':'done',unit:quantity?valueOf(planForm,'unit'):'',daily_goal:quantity&&valueOf(planForm,'daily_goal')!==''?Number(valueOf(planForm,'daily_goal')):null,
   applicable_days:[0,1,2,3,4,5,6].filter(i=>checked(planForm,`day-${i}`)),
  });}
  planForm.onchange=update;update();
  planForm.querySelector('[data-back]').onclick=()=>{
   try{proposal=read();messages.push({role:'user',content:`I adjusted the draft to: ${JSON.stringify(proposal)}. I want to discuss it further, not save yet.`});}
   catch { /* An incomplete draft can be discussed without blocking the conversation. */ }
   review.hidden=true;dialog.querySelector('[data-chat]').hidden=false;form.elements.reply.focus({preventScroll:true});
  };
  planForm.onsubmit=async event=>{
   event.preventDefault();if(creating||created)return;error.textContent='';
   try {
    const row=planToActivity(read(),id);creating=true;
    dialog.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Creating your habit...';
    await save(row);created=true;creating=false;close();
   } catch(e){error.textContent=e.message||'Could not save. Try again.';}
   finally{creating=false;if(dialog.isConnected){dialog.querySelectorAll('button').forEach(b=>b.disabled=false);status.textContent='';}}
  };
 }
 dialog.showModal();form.elements.reply.focus();
 return {dialog,close};
}
