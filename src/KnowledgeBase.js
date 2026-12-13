// Rule base: transparent IF-THEN rules with heuristic certainty factors.
export const RULES = [
  {id:"R01",priority:100,when:s=>s.stress>=85,then:"STRUCTURAL_UNSAFE",cf:.98,explain:"Structural stress reached the critical threshold."},
  {id:"R02",priority:95,when:s=>s.anomaly,then:"STRUCTURAL_UNSAFE",cf:.99,explain:"A pier anomaly was manually injected."},
  {id:"R03",priority:90,when:s=>s.wind>=90,then:"SPEED_40",cf:.95,explain:"Very strong wind requires a conservative speed recommendation."},
  {id:"R04",priority:85,when:s=>s.wind>=75,then:"SPEED_60",cf:.90,explain:"Strong wind may affect vehicle stability."},
  {id:"R05",priority:85,when:s=>s.density>=80,then:"SPEED_40",cf:.94,explain:"Very high traffic density increases congestion risk."},
  {id:"R06",priority:80,when:s=>s.density>=60,then:"SPEED_60",cf:.88,explain:"High traffic density supports a lower speed recommendation."},
  {id:"R07",priority:80,when:s=>s.axle>=45,then:"HEAVY_LOAD_ALERT",cf:.90,explain:"High axle load requires attention."},
  {id:"R08",priority:75,when:s=>s.vibration>=75,then:"VIBRATION_ALERT",cf:.91,explain:"High vibration requires structural inspection."},
  {id:"R09",priority:70,when:s=>s.temperature>=40,then:"THERMAL_ALERT",cf:.80,explain:"High simulated temperature crosses the configured alert threshold."},
  {id:"R10",priority:50,when:s=>s.density<25 && s.stress<40 && !s.anomaly,then:"NORMAL_OPERATION",cf:.80,explain:"Traffic and structural indicators are within the low-risk simulation range."}
];

export function combineCertaintyFactors(values) {
  if (!values.length) return 0;
  return values.reduce((combined, value) => {
    const cf = Math.max(-1, Math.min(1, value));
    if (combined >= 0 && cf >= 0) return combined + cf * (1 - combined);
    if (combined < 0 && cf < 0) return combined + cf * (1 + combined);
    return (combined + cf) / (1 - Math.min(Math.abs(combined), Math.abs(cf)));
  }, 0);
}
