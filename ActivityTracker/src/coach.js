import {h,sheet} from './ui.js';
import {planToActivity} from './coach-plan.js';
import {nextQuestion,chooseAnswer,canSuggest,suggestPlan} from './coach-rules.js';

export function newHabitFlow({save,manual}) {
 const choice=sheet('Create a habit',`<p>How would you like to set it up?</p><div class="coach-actions"><button type="button" data-guide>Help me practise this habit</button><button type="button" data-manual>Set up myself</button></div><p class="muted">Choose from practical options. Guided setup runs here, without AI or an external service.</p>`,()=>{});
 choice.form.querySelector('[data-manual]').onclick=()=>{choice.close();manual(save);};
 choice.form.querySelector('[data-guide]').onclick=()=>{choice.close();openCoach({save,manual});};
}
export function openCoach({save,manual}) {
 const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='sheet coach-sheet';dialog.setAttribute('aria-label','Help me practise this habit');
 dialog.innerHTML=`<div class="sheet-content"><header><h2>Help me practise this habit</h2><button type="button" data-close aria-label="Close guided setup">&times;</button></header><p class="muted">Choose what fits you. Questions adapt to your answers. Your choices stay in this window until you approve a habit.</p><div data-content></div><p class="error" role="alert"></p><p data-status role="status"></p><button type="button" class="text-button" data-manual>Set up myself instead</button></div>`;
 document.body.append(dialog);
 const content=dialog.querySelector('[data-content]'),error=dialog.querySelector('.error'),status=dialog.querySelector('[data-status]');
 let answers={},history=[],reviewing=false,creating=false,created=false;
 const id=crypto.randomUUID();
 const close=()=>{if(creating)return;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});};
 function rewind(index){answers={...history[index].before};history=history.slice(0,index);reviewing=false;render();}
 function render(){
  error.textContent='';
  if(reviewing){renderReview();return;}
  const question=nextQuestion(answers);
  if(!question){reviewing=true;renderReview();return;}
  content.innerHTML=`<h3 tabindex="-1" data-question>${h(question.prompt)}</h3>${question.why?`<p class="muted">${h(question.why)}</p>`:''}<div class="coach-options">${question.options.map(o=>`<button type="button" data-choice="${h(o.value)}">${h(o.label)}</button>`).join('')}</div><div class="coach-actions"><button type="button" data-back ${history.length?'':'disabled'}>Go back</button><button type="button" data-suggest ${canSuggest(answers)?'':'disabled'}>Suggest a plan now</button></div>${historyMarkup()}`;
  content.querySelector('[data-question]').focus({preventScroll:true});
 }
 function historyMarkup(){return history.length?`<details class="coach-history"><summary>Review or change my answers (${history.length})</summary>${history.map((entry,i)=>`<button type="button" data-rewind="${i}"><span>${h(entry.prompt)}</span><strong>${h(entry.label)}</strong></button>`).join('')}</details>`:'';}
 function renderReview(){
  const result=suggestPlan(answers),p=result.plan,days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  content.innerHTML=`<h3 tabindex="-1" data-question>Your proposed habit</h3><p class="muted">Nothing has been saved. Check the plan, change any answer, or adjust details in the manual editor.</p><div class="coach-plan"><strong>${h(p.name)}</strong><dl><dt>Practice</dt><dd>${h(p.habit_type==='maintain'?p.boundary:p.habit_type==='replace'?`${p.unwanted_behavior} - ${p.replacement}`:p.tracking==='done'?'Mark practice done':p.daily_goal?`${p.daily_goal} ${p.unit} on scheduled days`:`Record ${p.unit}, without a daily goal`)}</dd><dt>Days</dt><dd>${p.applicable_days.map(d=>days[d]).join(', ')}</dd><dt>When / where</dt><dd>${h([p.plan_when,p.plan_where].filter(Boolean).join(' / ')||'Not chosen yet')}</dd>${p.small_step?`<dt>Preparation step</dt><dd>${h(p.small_step)} (records Started only)</dd>`:''}${result.preparation?`<dt>Prepare for next time</dt><dd>${h(result.preparation)}</dd>`:''}</dl></div>${result.reasons.length?`<h4>Why this approach</h4><ul>${result.reasons.map(r=>`<li>${h(r)}</li>`).join('')}</ul>`:''}${result.unresolved.length?`<div class="coach-unresolved"><strong>Still provisional</strong><ul>${result.unresolved.map(r=>`<li>${h(r)}</li>`).join('')}</ul></div>`:''}<div class="coach-actions"><button type="button" data-create class="primary">Create habit</button><button type="button" data-continue>${nextQuestion(answers)?'Continue the questions':'Change my last answer'}</button><button type="button" data-adjust>Adjust in manual editor</button></div>${historyMarkup()}`;
  content.querySelector('[data-question]').focus({preventScroll:true});
 }
 content.onclick=async event=>{
  const button=event.target.closest('button');if(!button||creating||created)return;
  try{
   if(button.hasAttribute('data-choice')){
    const value=button.dataset.choice,question=nextQuestion(answers);
    if(question.id==='fit'){
     if(value==='back')rewind(history.length-1);
     if(value==='manual'){close();manual(save);}
     if(value==='general'){answers={habit:'general'};history=[];render();}
     return;
    }
    if(question.id==='reduce'&&value==='back'){content.querySelector('.coach-history').open=true;return;}
    history.push({before:{...answers},prompt:question.prompt,label:question.options.find(o=>o.value===value).label});
    answers=chooseAnswer(answers,value);render();
   }else if(button.hasAttribute('data-rewind'))rewind(Number(button.dataset.rewind));
   else if(button.hasAttribute('data-back')&&history.length)rewind(history.length-1);
   else if(button.hasAttribute('data-suggest')){reviewing=true;render();}
   else if(button.hasAttribute('data-continue')){if(nextQuestion(answers)){reviewing=false;render();}else rewind(history.length-1);}
   else if(button.hasAttribute('data-adjust')){const r=suggestPlan(answers);const draft={...planToActivity(r.plan),icon:r.icon};close();manual(save,draft);}
   else if(button.hasAttribute('data-create')){
    const r=suggestPlan(answers),row={...planToActivity(r.plan,id),icon:r.icon};creating=true;
    dialog.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Creating your habit...';
    try{await save(row);created=true;creating=false;close();}
    finally{creating=false;if(dialog.isConnected){dialog.querySelectorAll('button').forEach(b=>b.disabled=false);status.textContent='';}}
   }
  }catch(e){error.textContent=e.message||'Could not save. Please try again.';}
 };
 dialog.querySelector('[data-close]').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.querySelector('[data-manual]').onclick=()=>{if(!creating){close();manual(save);}};
 dialog.showModal();render();
 return {dialog,close};
}
