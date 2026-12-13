import {RULES, combineCertaintyFactors} from "./KnowledgeBase.js";

export class InferenceEngine {
  constructor() { this.segmentBelief = "SAFE"; }
  evaluate(state) {
    const fired = RULES.filter(rule => rule.when(state)).sort((a,b)=>b.priority-a.priority);
    const actions = [...new Set(fired.map(rule=>rule.then))];
    const byAction = {};
    fired.forEach(rule => (byAction[rule.then] ??= []).push(rule.cf));
    const confidence = Object.fromEntries(Object.entries(byAction).map(([key, values])=>[key,combineCertaintyFactors(values)]));
    // Non-monotonic belief revision with hysteresis: enter UNSAFE at 85, recover below 60.
    const previousBelief = this.segmentBelief;
    if (state.stress >= 85 || state.anomaly) this.segmentBelief = "UNSAFE";
    else if (state.stress < 60 && !state.anomaly) this.segmentBelief = "SAFE";
    const revision = previousBelief === this.segmentBelief ? null : `${previousBelief} → ${this.segmentBelief}`;
    // Predicate-style constraint validation, not a general FOPL theorem prover.
    const constraints = [
      {name:"Pier stress below critical threshold", valid:state.stress < 85},
      {name:"No active injected pier anomaly", valid:!state.anomaly},
      {name:"Wind below extreme threshold", valid:state.wind < 90}
    ];
   let recommendedSpeed = 80;

// Use the highest-priority fired speed rule.
const speedRule = fired.find(rule =>
  ["SPEED_40", "SPEED_60"].includes(rule.then)
);

if (speedRule) {
  recommendedSpeed = speedRule.then === "SPEED_40" ? 40 : 60;
}
    if (this.segmentBelief === "UNSAFE") recommendedSpeed = Math.min(recommendedSpeed,30);
    return {fired,actions,confidence,belief:this.segmentBelief,revision,constraints,recommendedSpeed};
  }
  reset() { this.segmentBelief = "SAFE"; }
}
