// Shared contract: model output never becomes a database row without validation.
const text = (maxLength) => ({type:'string', maxLength});
export const planSchema = {
  type:'object', additionalProperties:false,
  properties:{
    name:text(100), habit_type:{type:'string',enum:['build','maintain','replace']},
    tracking:{type:'string',enum:['done','quantity']}, unit:text(40),
    daily_goal:{type:['number','null'],exclusiveMinimum:0,maximum:1000000},
    description:text(2000), small_step:text(200), plan_when:text(200), plan_where:text(200),
    applicable_days:{type:'array',items:{type:'integer',minimum:0,maximum:6},minItems:1,maxItems:7},
    boundary:text(2000), unwanted_behavior:text(2000), replacement:text(2000),
  },
};
planSchema.required=Object.keys(planSchema.properties);
export const coachSchema={type:'object',additionalProperties:false,properties:{
  message:{type:'string',minLength:1,maxLength:2500},
  plan:{anyOf:[planSchema,{type:'null'}]},
},required:['message','plan']};
export function validatePlan(input) {
  if(!input || typeof input!=='object') throw new Error('Please review the suggested plan.');
  const p={};
  for(const [key,schema] of Object.entries(planSchema.properties)) {
    const value=input[key];
    if(schema.type==='string') {
      if(typeof value!=='string' || value.length>(schema.maxLength??100)) throw new Error(`Check ${key.replaceAll('_',' ')}.`);
      p[key]=value.trim();
      if(schema.enum && !schema.enum.includes(p[key])) throw new Error('Choose a supported habit and tracking type.');
    }
  }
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
export function validateCoachReply(value) {
  if(!value || typeof value.message!=='string' || !value.message.trim() || value.message.length>2500) throw new Error('The coach response could not be read. Please try again.');
  return {message:value.message.trim(),plan:value.plan===null?null:validatePlan(value.plan)};
}
