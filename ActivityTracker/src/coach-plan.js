// Validates the local guide's proposal before mapping it into existing habit fields.
const limits={name:100,habit_type:20,tracking:20,unit:40,description:2000,small_step:200,plan_when:200,plan_where:200,boundary:2000,unwanted_behavior:2000,replacement:2000};
export function validatePlan(input) {
  if(!input || typeof input!=='object') throw new Error('Please review the suggested plan.');
  const p={};
  for(const [key,maxLength] of Object.entries(limits)) {
    const value=input[key];
    if(typeof value!=='string'||value.length>maxLength) throw new Error(`Check ${key.replaceAll('_',' ')}.`);
    p[key]=value.trim();
  }
  if(!['build','maintain','replace'].includes(p.habit_type)||!['done','quantity'].includes(p.tracking)) throw new Error('Choose a supported habit and tracking type.');
  if(!p.name) throw new Error('Enter a habit name.');
  if(!Array.isArray(input.applicable_days) || !input.applicable_days.length || input.applicable_days.length>7 || input.applicable_days.some(d=>!Number.isInteger(d)||d<0||d>6)) throw new Error('Choose at least one applicable day.');
  p.applicable_days=[...new Set(input.applicable_days)];
  p.daily_goal=input.daily_goal;
  if(p.daily_goal!==null && (!Number.isFinite(p.daily_goal)||p.daily_goal<=0||p.daily_goal>1000000)) throw new Error('Enter a positive target, or leave it blank.');
  if(p.habit_type!=='build' && (p.daily_goal!==null || p.tracking!=='done')) throw new Error('Boundaries and replacements use outcomes, not quantity goals.');
  if(p.habit_type==='build' && p.tracking==='quantity' && !p.unit) throw new Error('Enter what you are counting.');
  if(p.tracking==='done' && p.daily_goal!==null) throw new Error('Choose quantity tracking to set a numeric goal.');
  if(p.habit_type==='maintain' && !p.boundary) throw new Error('Describe your boundary.');
  if(p.habit_type==='replace' && (!p.unwanted_behavior||!p.replacement)) throw new Error('Describe the trigger and replacement.');
  return p;
}
export function planToActivity(input,id) {
  const p=validatePlan(input),quantity=p.habit_type==='build'&&p.tracking==='quantity';
  const field={id:quantity?'quantity':'completed',label:quantity?p.unit:'Completed',type:quantity?'number':'boolean',required:true,default_value:quantity?1:true,position:0,options:[],min:quantity?0:null,max:null};
  return {id,name:p.name,habit_type:p.habit_type,description:p.description,
    small_step:p.habit_type==='build'?p.small_step:'',plan_when:p.plan_when,plan_where:p.plan_where,
    applicable_days:p.applicable_days,boundary:p.boundary,unwanted_behavior:p.unwanted_behavior,replacement:p.replacement,
    fields:p.habit_type==='build'?[field]:[],quantity_field_id:quantity?'quantity':null,
    unit:quantity?p.unit:'',daily_goal:p.daily_goal,presets:quantity?[1]:[],
    item_based:false,balance_enabled:false,icon:'sparkles',position:5,archived:false,show_on_dashboard:true,category:''};
}
