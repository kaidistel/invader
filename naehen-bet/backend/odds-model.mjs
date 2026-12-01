// Empirical decimal quote estimator for virtual-only NÄHEN BET.
// Inputs must come from verified, comparable historical park observations.
// session = independent park day; weight = similarity/recency assigned server-side.
// Closed rides and missing observations must be excluded before estimation.
// No odds are returned for inadequate effective sample sizes.
// The output is an estimate, not a guarantee of calibration.
export function estimateMarket(observations, options, {minSamples=30, margin=0.05}={}) {
  if (!Array.isArray(observations)||!Array.isArray(options)||options.length<2||new Set(options).size!==options.length||!Number.isFinite(margin)||margin<0||margin>0.15) throw new Error("Invalid market");
  const valid=observations.filter(o=>options.includes(o.outcome)&&Number.isFinite(o.weight)&&o.weight>0&&typeof o.session==="string"&&o.session.length);
  const sessions=new Map();
  for(const o of valid){const bucket=sessions.get(o.session)||[];bucket.push(o);sessions.set(o.session,bucket)}
  const counts=Object.fromEntries(options.map(o=>[o,0]));let total=0,squared=0;
  for(const bucket of sessions.values()){
    const sum=bucket.reduce((n,o)=>n+o.weight,0),weight=Math.max(...bucket.map(o=>o.weight));
    for(const o of bucket)counts[o.outcome]+=weight*o.weight/sum;
    total+=weight;squared+=weight*weight;
  }
  const effective=squared?total*total/squared:0;
  if(effective<minSamples)return {status:"insufficient_data",sessions:sessions.size,effectiveSamples:effective,options:[]};
  const probs=options.map(o=>(counts[o]/total*effective+0.5)/(effective+0.5*options.length));
  return {status:"estimated",sessions:sessions.size,effectiveSamples:effective,options:options.map((outcome,i)=>({outcome,probability:probs[i],fairDecimal:Math.round(100/probs[i])/100,decimal:Math.max(1.01,Math.floor(100/(probs[i]*(1+margin)))/100)}))};
}
