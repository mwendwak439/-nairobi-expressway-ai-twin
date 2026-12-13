const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const tri = (x, a, b, c) => x <= a || x >= c ? 0 : x === b ? 1 : x < b ? (x-a)/(b-a) : (c-x)/(c-b);

export class FuzzyController {
  membership(value, type) {
    const sets = {
      low: tri(value, -25, 0, 50),
      medium: tri(value, 20, 50, 80),
      high: tri(value, 50, 100, 125)
    };
    return sets[type];
  }
  infer(congestion, stress) {
    const c = {
      low:this.membership(congestion,"low"),
      medium:this.membership(congestion,"medium"),
      high:this.membership(congestion,"high")
    };
    const s = {
      low:this.membership(stress,"low"),
      medium:this.membership(stress,"medium"),
      high:this.membership(stress,"high")
    };
    // Rule consequents are representative speed recommendations.
    const rules = [
  {fire:Math.min(c.low,s.low), speed:80, label:"low congestion + low stress"},
  {fire:Math.min(c.medium,s.low), speed:65, label:"moderate congestion"},
  {fire:Math.max(c.high,s.medium), speed:50, label:"high congestion or medium stress"},
  {fire:s.high, speed:35, label:"high stress"}
];
    const denominator = rules.reduce((sum,r)=>sum+r.fire,0);
    const speed = denominator ? rules.reduce((sum,r)=>sum+r.fire*r.speed,0)/denominator : 80;
    return {speed:Math.round(clamp(speed,30,80)), memberships:{congestion:c,stress:s}, rules};
  }
}
