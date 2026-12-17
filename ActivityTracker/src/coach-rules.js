// Deterministic, local guidance. Every recommendation is traceable to selections.
import {validatePlan} from './coach-plan.js';
const opt=(value,label)=>({value,label});
const options=rows=>rows.map(([value,label])=>opt(value,label));
const q=(id,prompt,rows,why='')=>({id,prompt,why,options:[...options(rows),opt('none','None of these fit')]});
export const profiles={
 meditate:{name:'Meditation',unit:'minutes',sizes:[2,5,10,30],step:'Sit in my practice spot',prep:'Leave my practice seat ready',icon:'lotus'},
 mantra:{name:'Mantra chanting',unit:'chants',sizes:[1,3,9,27],step:'Take my mala or counter in hand',prep:'Return my mala or counter to my prayer seat',icon:'mantra'},
 read:{name:'Reading',unit:'pages',sizes:[1,2,5,10],step:'Open my book',prep:'Leave my book and bookmark within reach',icon:'book'},
 journal:{name:'Journaling',unit:'sentences',sizes:[1,3,5],step:'Open my journal',prep:'Leave my journal open with a pen',icon:'journal'},
 yoga:{name:'Yoga',unit:'minutes',sizes:[2,5,15,30],step:'Put on my yoga clothes',prep:'Set out my clothes and mat beforehand',icon:'yoga'},
 walk:{name:'Walking',unit:'minutes',sizes:[5,10,15,30],step:'Put on my walking shoes',prep:'Keep my shoes by the door',icon:'walk'},
 wake:{name:'Wake up consistently',unit:'',step:'Set out what I need for the morning',prep:'Prepare my morning essentials before bedtime',icon:'sunrise'},
 sleep:{name:'Evening wind-down',unit:'',step:'Put my phone at its charging spot',prep:'Prepare a quiet place and reading material',icon:'sleep'},
 boundary:{name:'Phone-free time',type:'maintain',unit:'',prep:'Choose a place to leave my phone',icon:'peace'},
 replace:{name:'Respond differently to scrolling urges',type:'replace',unit:'',prep:'Keep my chosen alternative ready',icon:'reflection'},
 general:{name:'My daily practice',unit:'',step:'Prepare the materials for my practice',prep:'Leave the materials ready for next time',icon:'sparkles'},
};
const timing=[['morning','Morning'],['break','A break during the day'],['evening','Evening'],['variable','My day varies']];
const schedules=[['daily','Every day'],['weekdays','Monday to Friday'],['mwf','Monday, Wednesday and Friday'],['tuesat','Tuesday and Saturday'],['weekend','Saturday and Sunday'],['unsure','Not sure yet']];
const daySets={daily:[0,1,2,3,4,5,6],weekdays:[1,2,3,4,5],mwf:[1,3,5],tuesat:[2,6],weekend:[0,6]};
const boundaries={meals:'Keep meals phone-free',bed:'Keep the last 30 minutes before bed phone-free',study:'Keep my phone away during a study or work session'};
const replacements={breathe:'Pause and take three slow breaths',read:'Read one paragraph',stand:'Stand up and take a short break',water:'Put the phone down and drink some water'};
export function enjoymentOptions(habit) {
 return habit==='walk'?[['friend','Walk with a friend'],['route','Choose a route I enjoy']]:
 ['mantra','meditate','yoga'].includes(habit)?[['space','Use a peaceful, comfortable practice space'],['company','Arrange quiet practice alongside someone']]:
 habit==='read'?[['book','Choose a book I genuinely want to read'],['space','Use a comfortable reading spot']]:
 [['space','Make the practice setting pleasant'],['company','Practise alongside someone supportive']];
}
export const commitmentOptions=[['buddy','Agree a realistic practice time with someone'],['phone','Arrange to leave my phone outside the practice space'],['block','Set up a website blocker during practice']];
const motivationChoices = a => a.support==='enjoy'?enjoymentOptions(a.habit):commitmentOptions;
export function barrierFor(a){return a.obstacle==='motivation'&&['tired','time'].includes(a.motivationCause)?a.motivationCause:a.obstacle==='unsure'?({forgot:'forget',drained:'tired',busy:'time',delay:'starting'}[a.recall]??a.experiment):a.obstacle;}
export function effectiveTime(a){return ['earlier','break'].includes(a.adjust)?(a.adjust==='earlier'?'morning':'break'):a.time;}
function sizeRows(a){
 const p=profiles[a.habit],hard=['tired','time','starting','target'].includes(barrierFor(a))||a.length==='long';
 const sizes=a.habit==='mantra'&&['long','learning'].includes(a.length)?[1,3,5,9]:p.sizes;
 return [...(sizes??[]).map((n,i)=>[String(n),`${n} ${p.unit}${i===0&&hard?' - smaller starting target':''}`]),['done',a.habit==='yoga'?'Attend my class / mark practice done':'Mark practice done, without counting'],['no_target','Record amounts without a daily target']];
}
export function nextQuestion(a={}) {
 if(Object.values(a).includes('none')) return {id:'fit',prompt:'These choices do not fit your situation. What would help?',why:'We will not guess a plan from an answer that does not fit.',options:options([['back','Go back and reconsider'],['general','Use general practice options'],['manual','Set it up myself']])};
 if(!a.habit)return q('habit','Which habit do you want help practising?',[
 ['meditate','Meditation'],['mantra','Mantra chanting'],['read','Reading'],['journal','Journaling'],['yoga','Yoga'],['walk','Walking'],['wake','Waking earlier or more consistently'],['sleep','Winding down for bed'],['boundary','A boundary around phone use'],['replace','Replacing unwanted scrolling'],['general','Another everyday practice']]);
 const p=profiles[a.habit];if(!p)throw new Error('Choose a supported practice.');
 if(a.habit==='mantra'&&!a.mantra)return q('mantra','Which mantra would you like to practise?',[['gip','GIP'],['navkar','Navkar Mantra'],['gayatri','Gayatri Mantra'],['uvasagram','Uvasagram'],['other','Another mantra - use a general name for now']]);
 if(a.habit==='mantra'&&!a.length)return q('length','How demanding is one repetition of this mantra?',[['short','Short and familiar'],['long','Long or needs sustained attention'],['learning','I am still learning it']], 'A large goal does not necessarily mean large quick-add amounts will help.');
 if(a.habit==='boundary'&&!a.boundary)return q('boundary','Where would a phone boundary help most?',Object.entries(boundaries));
 if(a.habit==='replace'&&!a.trigger)return q('trigger','When does unwanted scrolling tend to start?',[['bored','When I am bored'],['stress','When I want a break from a demanding task'],['notify','When a notification appears'],['automatic','I pick up the phone without thinking']]);
 if(!a.purpose)return q('purpose','What would make this practice worthwhile to you?',
 a.habit==='mantra'?[['spiritual','Nurturing my spiritual practice'],['calm','A moment of calm and attention'],['consistent','Becoming someone who shows up regularly']]:
 ['wake','sleep'].includes(a.habit)?[['calm','A less rushed routine'],['energy','Making room for rest and daily responsibilities'],['consistent','A more consistent routine']]:
 [['calm','More calm or focus'],['care','Taking care of myself'],['learn','Learning and personal growth'],['consistent','Showing up for something that matters'],['unsure','I am still working that out']]);
 if(!a.experience)return q('experience','What is your experience with this habit?',[['new','I am starting fresh'],['sometimes','I practise occasionally'],['restart','I used to be regular and want to return'],['regular','I already practise, but want a more workable routine']]);
 if(!a.obstacle)return q('obstacle',a.habit==='wake'?'What usually gets in the way of getting up when you intend to?':a.experience==='new'?'What seems most likely to get in the way?':'What most often gets in the way?',
 a.habit==='wake'?[['late','I stay up later than intended'],['snooze','I wake up but go back to sleep'],['irregular','My sleep schedule changes'],['tired','I still feel exhausted'],['unsure','I am not sure']]:
 [['motivation','My initial enthusiasm fades'],['forget','I forget'],['tired','I feel exhausted'],['time','My day feels too full'],['starting','I remember, but keep putting it off'],['distraction','I get distracted'],['target','My usual target feels too much'],['irregular','My routine changes from day to day'],['unsure','I am not sure']]);
 if(a.obstacle==='unsure'&&!a.recall)return q('recall','Think of the last opportunity you missed. What happened first?',[['forgot','I only remembered later'],['drained','I remembered but had no energy'],['busy','Something else took the time'],['delay','I kept telling myself I would start later'],['unknown','I cannot identify a pattern yet']]);
 if(a.recall==='unknown'&&!a.experiment)return q('experiment','Which small experiment would you prefer to try first?',[['forget','Make the cue easier to notice'],['starting','Make the first action easier'],['time','Find a place in my existing routine']],'This is an experiment you choose, not a diagnosis of the problem.');
 if(a.obstacle==='motivation'&&!a.motivationCause)return q('motivationCause','What feels different once the initial enthusiasm wears off?', [['bored','The practice feels dull'],['results','I do not notice results yet'],['tired','I run out of energy'],['time','Other responsibilities take over']], 'The next step depends on what is difficult, rather than assuming you need more willpower.');
 const b=barrierFor(a);
 if(a.habit==='wake'||a.habit==='sleep') {
  if(!a.rest)return q('rest',a.habit==='sleep'?'Does your current evening routine leave enough time for rest?':'Would an earlier morning reduce the sleep opportunity you currently have?', a.habit==='sleep'?[['protect','Not reliably'],['enough','Yes, but I want a steadier routine'],['unsure','I am not sure']]:[['protect','Yes, unless I also move bedtime earlier'],['enough','No, I can leave enough time for rest'],['unsure','I am not sure']], 'We should not build the plan around getting less rest.');
  if(a.habit==='sleep'&&!a.sleepApproach)return q('sleepApproach','Which evening change would you like to practise?', [['winddown','Start winding down at a consistent time'],['phone','Put the phone away before winding down'],['calm','Prepare a quiet space for the end of the day']]);
  if(!a.sleepApproach)return q('sleepApproach',a.rest==='enough'?'Which routine would you like to practise first?':'Which approach would make room for rest before changing mornings?',
 [['winddown','Start with a consistent evening wind-down'],['morning','Choose a morning time and prepare an earlier bedtime'],['steady','Keep my current wake time consistent first']], a.obstacle==='late'?'You said bedtime slips later, so the evening routine needs attention too.':'Choose one manageable routine rather than changing everything at once.');
  if(a.sleepApproach==='morning'&&!a.sleepReady)return q('sleepReady','Can you make room for the earlier bedtime needed for that morning?', [['yes','Yes, I can adjust the evening'],['no','Not reliably right now'],['unsure','I need to try the evening routine first']]);
  if(!a.clock)return q('clock',(a.habit==='sleep'||a.sleepApproach==='winddown'||(a.sleepReady&&a.sleepReady!=='yes'))?'When would you like to begin winding down?':'What morning time would you like to practise?',
   (a.habit==='sleep'||a.sleepApproach==='winddown'||(a.sleepReady&&a.sleepReady!=='yes'))?[['21:00','9 pm'],['21:30','9:30 pm'],['22:00','10 pm'],['22:30','10:30 pm'],['current','Use my usual evening time']]:[['06:00','6 am'],['06:30','6:30 am'],['07:00','7 am'],['07:30','7:30 am'],['current','Use my current wake time']], 'These are choices for your routine, not a recommendation to cut sleep.');
 } else {
  if(!a.time)return q('time',b==='tired'?'When do you currently try, or expect, to practise?':'Where in your day could this practice fit?',timing);
  if((b==='tired'||b==='time')&&!a.capacity)return q('capacity',a.time==='evening'?'How much room do mornings usually have?':'How much room does that part of your day actually have?', [['room','Usually a small predictable opening'],['packed','Already packed with responsibilities'],['variable','It varies a lot']], 'This helps us avoid suggesting a time that is already committed.');
  if((b==='tired'||b==='time')&&!a.adjust)return q('adjust',a.time==='evening'&&a.capacity==='packed'?'Evenings are difficult and mornings are packed. Which would be more realistic?':'Which adjustment would you like to try?',
   a.time==='evening'&&a.capacity==='room'?[['earlier','Try the morning opening'],['shorter','Keep evenings, with a smaller practice'],['break','Use an existing daytime break']]:
   [['break','Use an existing daytime break'],['shorter','Keep this time, with a smaller practice'],['fewer','Practise on fewer, chosen days']], 'A smaller commitment is an option, not a judgement about your motivation.');
  if(b==='irregular'&&!a.variation)return q('variation','When your schedule changes, what usually remains dependable?', [['meal','A meal or daily self-care routine'],['break','At least one short break'],['days','Only certain days are predictable'],['unsure','Nothing is consistently predictable']], 'An event-based cue may fit better than a fixed clock time.');
  if(b==='starting'&&!a.startBlock)return q('startBlock','What makes the first moment of starting difficult?', [['setup','Getting everything ready'],['long','It feels like a long commitment'],['unclear','I am unsure what to do first'],['perfect','I wait for the right mood or conditions']]);
  if(b==='distraction'&&!a.distraction)return q('distraction','What tends to interrupt you?', [['phone','Phone or notifications'],['people','People or household tasks'],['search','Searching for the right material'],['switch','Switching between tasks']]);
  if(!a.anchor){const t=effectiveTime(a);if(a.variation==='meal')return q('anchor','Which dependable routine would you like to use?', [['brush','After brushing my teeth'],['breakfast','After breakfast'],['lunch','After lunch'],['dinner','After dinner']]);return q('anchor',b==='forget'?'Which existing event could remind you to start?':'What existing moment can this practice follow?',
   t==='morning'?[['brush','After brushing my teeth'],['breakfast','After breakfast'],['prayer','After morning prayer'],['flex','When I get my first quiet moment']]:
   t==='evening'?[['dinner','After dinner'],['tidy','After the evening tidy-up'],['bed','Before getting ready for bed'],['flex','When I get a quiet moment']]:
   [['lunch','After lunch'],['break','At the start of an existing break'],['home','After returning home'],['flex','At the first suitable break that day']]);}
  if(!a.place)return q('place','Which place is already convenient at that moment?',
   a.habit==='walk'?[['nearby','A familiar route near where I already am'],['home','At home'],['outside','Outside my home']]:
   [['home','A ready spot at home'],['desk','At my desk'],['prayer','At my prayer seat'],['bedside','At my bedside'],['portable','Wherever my chosen break happens']], 'Choose somewhere along your routine, without an extra trip.');
  if(a.habit==='replace'&&!a.replacement)return q('replacement','What response would feel realistic when that urge appears?',Object.entries(replacements),a.trigger==='stress'||b==='tired'?'Keep the alternative gentle and easy to begin.':'Choose something you can actually do at that moment.');
  if(p.sizes&&!a.size)return q('size',b==='target'||a.length==='long'?'What smaller amount would you willingly practise, even on a busy day?':'What amount feels manageable to start with?',sizeRows(a),a.experience==='restart'?'You do not have to restart at your previous maximum.':'This is a starting target you can change later.');
 }
 if(profileNeedsSizeCheck(a)&&!a.sizeCheck)return q('sizeCheck','You chose a larger amount after describing a demanding situation. How would you like to proceed?', [['keep','Keep this amount - it feels realistic to me'],['smaller','Use the smallest amount while I establish the routine']], 'Your preference matters; we will not silently reduce your target.');
 if(!a.schedule)return q('schedule',a.adjust==='fewer'?'Which fewer days would you like to commit to?':'Which days feel realistic?',schedules, a.capacity==='packed'||b==='tired'?'Leave room for responsibilities and recovery; daily is not required.':'Choose days you expect to be available.');
 if(a.adjust==='fewer'&&a.schedule==='daily'&&!a.frequencyCheck)return q('frequencyCheck','You chose fewer days earlier, then selected every day. Which should the plan follow?', [['daily','Keep every day - I have reconsidered'],['fewer','Use Monday, Wednesday and Friday for now']], 'Let us resolve the difference rather than silently choosing for you.');
 if(a.obstacle==='motivation'&&['bored','results'].includes(a.motivationCause)) {
  if(!a.support)return q('support','What would help you keep returning to the practice?', [['enjoy','Make the practice itself more enjoyable'],['commit','Arrange support beforehand'],['skip','Keep my plan simple for now']], a.motivationCause==='results'?'Visible results can take time. Choose support that makes the practice worthwhile now; results are not guaranteed.':'Choose something that fits the practice and does not distract from it.');
  if(a.support!=='skip'&&!a.supportDetail)return q('supportDetail',a.support==='enjoy'?'Which pairing would you enjoy during practice?':'Which arrangement would you willingly make?', [...motivationChoices(a),['skip','None needed for now']], 'This is a plan for you to arrange, not something the app books or enforces.');
 }
 if(!a.cue)return q('cue',b==='forget'?'What visible cue would help you notice the moment?':'What would make the next practice easier to begin?',
  [['ready',p.prep],['note','Place a short reminder where I will see it'],['phone','Put the phone away from the practice spot'],['existing','Use my chosen routine as the cue'],['skip','No extra cue for now']],a.distraction==='phone'?'Putting the phone aside can address the interruption you identified.':a.startBlock==='setup'?'You said setup gets in the way; preparing in advance may help.':'Keep preparation simple enough to repeat.');
 if(!a.small && !p.type)return q('small','Would you like a separate starting-step button?', [['yes',p.step],['no','No - I will record only the actual practice']], 'This records preparation as Started. It never completes the habit or adds to a counter.');
 if(!a.confidence)return q('confidence','Looking at these choices, how does the commitment feel?', [['ready','Manageable - show my plan'],['smaller','Still too much - help me reduce it'],['uncertain','I need to try it before I know']]);
 if(a.confidence==='smaller'&&!a.reduce)return q('reduce','What would you prefer to reduce?',[
 ...(p.sizes?[['amount','Use the smallest practice amount']]:[]),['days','Try only Tuesday and Saturday'],['both',p.sizes?'Reduce both amount and days':'Focus on Tuesday and Saturday'],['back','I want to change an earlier answer']], 'Any reduction is shown for your approval before the habit is created.');
 return null;
}
function profileNeedsSizeCheck(a){const p=profiles[a.habit];return p?.sizes&&Number(a.size)>p.sizes[1]&&(['tired','time','target','starting'].includes(barrierFor(a))||['long','learning'].includes(a.length));}
export function chooseAnswer(answers,value){const question=nextQuestion(answers);if(!question||question.id==='fit'||!question.options.some(o=>o.value===value))throw new Error('Choose one of the available options.');return {...answers,[question.id]:value};}
const anchorText={brush:'After brushing my teeth',breakfast:'After breakfast',prayer:'After morning prayer',dinner:'After dinner',tidy:'After the evening tidy-up',bed:'Before getting ready for bed',lunch:'After lunch',break:'At the start of an existing break',home:'After returning home',flex:'At the first suitable break that day'};
const placeText={home:'A ready spot at home',desk:'At my desk',prayer:'At my prayer seat',bedside:'At my bedside',portable:'Where my chosen break happens',nearby:'A familiar route nearby',outside:'Outside my home'};
export function canSuggest(a){return !!profiles[a.habit]&&!Object.values(a).includes('none')&&(a.habit!=='boundary'||!!a.boundary)&&(a.habit!=='replace'||!!a.replacement);}
export function suggestPlan(a){
 if(!canSuggest(a))throw new Error('Choose the practice and its boundary or replacement first.');
 const profile=profiles[a.habit],b=barrierFor(a),reasons=[],unresolved=[];
 let name=profile.name,tracking=profile.unit?'quantity':'done',unit=profile.unit,daily_goal=null;
 if(a.habit==='mantra')name=({gip:'GIP',navkar:'Navkar Mantra',gayatri:'Gayatri Mantra',uvasagram:'Uvasagram'})[a.mantra]??'Mantra chanting';
 if(a.size==='done'){tracking='done';unit='';}else if(a.size&&a.size!=='no_target')daily_goal=Number(a.size);
 if((['amount','both'].includes(a.reduce)||a.sizeCheck==='smaller')&&profile.sizes){tracking='quantity';unit=profile.unit;daily_goal=profile.sizes[0];reasons.push('You asked for a lighter commitment, so the target uses the smallest offered amount.');}
 const days=['days','both'].includes(a.reduce)?daySets.tuesat:a.frequencyCheck==='fewer'?daySets.mwf:daySets[a.schedule]??daySets.daily;
 if(!daySets[a.schedule])unresolved.push('Days are provisional: every day is selected until you choose a schedule.');
 let when=anchorText[a.anchor]??'',where=placeText[a.place]??'';
 if(a.habit==='wake'||a.habit==='sleep'){
  const winddown=a.habit==='sleep'||a.sleepApproach==='winddown'||(a.sleepReady&&a.sleepReady!=='yes')||!a.sleepApproach;
  name=winddown?'Evening wind-down':a.sleepApproach==='steady'?'Consistent wake time':'Wake at my chosen time';
  when=a.clock==='current'?(winddown?'At my usual evening wind-down time':'At my current wake time'):a.clock?`At ${a.clock}`:'';
  where='At home';
  reasons.push(winddown?'Start with an evening routine that makes room for rest before moving wake time earlier.':'A morning target needs an evening routine that leaves room for rest; this plan does not recommend less sleep.');
  if(!a.clock)unresolved.push('No time selected yet. Choose it before treating this as a specific morning or evening target.');
 }
 if(a.adjust==='earlier')reasons.push('You reported an available morning opening and chose to move practice there.');
 if(a.adjust==='break'&&a.capacity==='packed')reasons.push('Your routine is packed, so you chose an existing daytime break instead of adding a new slot.');
 if(a.adjust==='shorter')reasons.push('You chose to keep the timing and reduce the size of the commitment.');
 if(b==='forget')reasons.push('You identified remembering as the obstacle; the routine cue and visible setup address that.');
 if(b==='starting')reasons.push('You identified difficulty starting; the first action and preparation are intended to lower that barrier.');
 if(b==='distraction')reasons.push('Your plan includes a chosen place and cue to make interruptions easier to manage.');
 if(b==='target'||a.length==='long')reasons.push('A demanding practice does not require a large starting amount; the target reflects your selection.');
 if(a.sizeCheck==='keep')reasons.push('You reviewed the larger target against your constraints and chose to keep it.');
 if(a.frequencyCheck==='fewer')reasons.push('You resolved the schedule mismatch by choosing Monday, Wednesday and Friday.');
 if(a.variation)reasons.push('Your routine varies, so use the selected event as the cue rather than relying on a rigid clock time.');
 if(a.experience==='restart')reasons.push('This is a restart experiment, not a requirement to match your former routine immediately.');
 if(a.confidence==='uncertain')reasons.push('Treat this as a trial and adjust after seeing what actually fits.');
 if(a.recall==='unknown')reasons.push('The obstacle is still uncertain; the plan follows the experiment you selected.');
 if(!a.size&&profile.sizes)unresolved.push('No amount chosen: record actual quantities without a daily target for now.');
 if(!when)unresolved.push('When is not chosen yet.');if(!where)unresolved.push('Where is not chosen yet.');
 if(!a.obstacle)unresolved.push('We have not explored the main obstacle yet.');
 const support=motivationChoices(a).find(([key])=>key===a.supportDetail)?.[1];
 if(support)reasons.push(`Your chosen support: ${support}. Arrange this yourself; the app does not enforce it.`);
 const purpose={spiritual:'Nurture my spiritual practice',calm:'Make room for calm or focus',energy:'Make room for rest and daily responsibilities',care:'Take care of myself',learn:'Learn and grow',consistent:'Show up regularly'}[a.purpose];
 const preparation=a.cue==='ready'?profile.prep:a.cue==='note'?'Place a visible reminder at the chosen spot':a.cue==='phone'?'Put the phone away from the practice spot':a.cue==='existing'?'Use the chosen routine as the cue':'';
 const boundary=boundaries[a.boundary]??'';
 const trigger={bored:'When I reach for my phone out of boredom',stress:'When I reach for scrolling during a demanding task',notify:'When a notification draws me into scrolling',automatic:'When I notice I have opened the phone automatically'}[a.trigger]??'';
 const plan=validatePlan({name,habit_type:profile.type??'build',tracking,unit,daily_goal,
 description:[purpose?`Why: ${purpose}.`:'',preparation?`Prepare: ${preparation}.`:'',...reasons].filter(Boolean).join(' '),
 small_step:a.small==='yes'?profile.step:'',plan_when:when,plan_where:where,applicable_days:[...days],boundary,unwanted_behavior:trigger,replacement:replacements[a.replacement]??''});
 return {plan,reasons,unresolved,preparation,icon:profile.icon};
}
