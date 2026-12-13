
import {
  PolynomialRegression,
  KNNClassifier,
  estimateStressScore
} from "./MLModel.js";

import { FuzzyController } from "./FuzzyController.js";
import { InferenceEngine } from "./InferenceEngine.js";

const $ = id => document.getElementById(id);

const controls = [
  "density",
  "axle",
  "vibration",
  "wind",
  "temperature"
];

const mlCongestion = new PolynomialRegression();
const knn = new KNNClassifier();
const fuzzy = new FuzzyController();
const engine = new InferenceEngine();

const state = {
  anomaly: false,
  convoy: false
};

let vehicleEntities = [];
let vehicleSignature = "";
let previousFrameTime = 0;

const lanes = [-6.2, -2.05, 2.05, 6.2];

function readInputs() {
  return {
    density: Number($("density").value),
    axle: Number($("axle").value),
    vibration: Number($("vibration").value),
    wind: Number($("wind").value),
    temperature: Number($("temperature").value),
    anomaly: state.anomaly
  };
}

function addTrace(text, type = "") {
  const div = document.createElement("div");
  div.className = `trace-item ${type}`;
  div.textContent = text;
  $("explanation").append(div);
}


function setPierColor(stress, anomaly) {
  const piers = [
    "pierA",
    "pierB",
    "pierC",
    "pierD",
    "pierE",
    "pierF"
  ];

  // Different support sections experience different simulated loads.
  const loads = [0.90, 0.95, 1.00, 1.05, 1.10, 1.15];

  piers.forEach((id, index) => {
    const pier = $(id);

    let localStress = stress * loads[index];

    // Simulate a fault on the third pillar.
    if (anomaly && index === 2) {
      localStress = 100;
    }

    let color = "#22c55e";

    if (localStress >= 65) {
      color = "#ef4444";
    } else if (localStress >= 40) {
      color = "#facc15";
    }

    pier.setAttribute("color", color);
  });
}


// Create one complete vehicle with its own moving parent entity.
function createVehicle(isTruck, laneIndex, startZ) {
  const root = document.createElement("a-entity");

  const x = lanes[laneIndex];

  root.setAttribute("position", `${x} 4.45 ${startZ}`);

  const body = document.createElement("a-box");

  body.setAttribute(
    "position",
    isTruck ? "0 0.32 0" : "0 0.27 0"
  );

  body.setAttribute("width", isTruck ? 1.35 : 1.05);
  body.setAttribute("height", isTruck ? 0.72 : 0.55);
  body.setAttribute("depth", isTruck ? 3.0 : 1.9);
  body.setAttribute("color", isTruck ? "#e0a34c" : "#3189c4");

  root.appendChild(body);

  // Vehicle cabin.
  const cabin = document.createElement("a-box");

  cabin.setAttribute(
    "position",
    isTruck ? "0 0.83 -0.45" : "0 0.58 -0.2"
  );

  cabin.setAttribute("width", isTruck ? 1.05 : 0.78);
  cabin.setAttribute("height", isTruck ? 0.48 : 0.34);
  cabin.setAttribute("depth", isTruck ? 1.0 : 0.7);
  cabin.setAttribute("color", isTruck ? "#f5d08b" : "#b9e0f5");

  root.appendChild(cabin);

  // Four visible wheels.
  const wheelPositions = [
    "-0.58 0.16 -0.9",
    "0.58 0.16 -0.9",
    "-0.58 0.16 0.9",
    "0.58 0.16 0.9"
  ];

  wheelPositions.forEach(position => {
    const wheel = document.createElement("a-cylinder");

    wheel.setAttribute("position", position);
    wheel.setAttribute("rotation", "0 0 90");
    wheel.setAttribute("radius", "0.19");
    wheel.setAttribute("height", "0.14");
    wheel.setAttribute("color", "#20252b");

    root.appendChild(wheel);
  });

  $("vehicles").appendChild(root);

  vehicleEntities.push({
    root,
    x,
    z: startZ,
    speed: isTruck ? 3.2 : 5.2,
    isTruck
  });
}

// Rebuild only when the required vehicle count changes.
// This prevents slider adjustments from constantly resetting the vehicles.
function updateVehicles(density) {
  const normalCount = density === 0
    ? 0
    : Math.min(14, Math.max(1, Math.round(density / 8)));

  const truckCount = state.convoy ? 4 : 0;

  const signature = `${normalCount}-${truckCount}`;

  if (signature === vehicleSignature) {
    return;
  }

  vehicleEntities.forEach(vehicle => vehicle.root.remove());

  vehicleEntities = [];
  vehicleSignature = signature;

  // Ordinary traffic.
  for (let i = 0; i < normalCount; i++) {
    const startZ = -21 + (i * (42 / Math.max(normalCount, 1)));
    const laneIndex = i % 4;

    createVehicle(false, laneIndex, startZ);
  }

  // Four heavy trucks, one in each lane.
  if (state.convoy) {
    const truckPositions = [22, 15, 8, 1];

    truckPositions.forEach((position, index) => {
      createVehicle(true, index, position);
    });
  }
}

// Keep vehicles moving continuously along the elevated highway.
function animateVehicles(timestamp) {
  if (!previousFrameTime) {
    previousFrameTime = timestamp;
  }

  const delta = Math.min(
    (timestamp - previousFrameTime) / 1000,
    0.05
  );

  previousFrameTime = timestamp;

  vehicleEntities.forEach(vehicle => {
    vehicle.z -= vehicle.speed * delta;

    // Return the vehicle to the road entrance after it reaches the end.
    if (vehicle.z < -23) {
      vehicle.z = 23;
    }

    vehicle.root.setAttribute(
      "position",
      `${vehicle.x} 4.45 ${vehicle.z}`
    );
  });

  requestAnimationFrame(animateVehicles);
}

function updateSign(speed) {
  $("signTextLeft").setAttribute("value", String(speed));
  $("signTextRight").setAttribute("value", String(speed));
}

function updateTollPlaza(symbolic, congestion, stress, wind) {
  const closedCount =
    symbolic.belief === "UNSAFE"
      ? 2
      : congestion >= 85 || stress >= 75 || wind >= 90
        ? 1
        : 0;

  const laneIds = [
    "laneStatus1",
    "laneStatus2",
    "laneStatus3",
    "laneStatus4"
  ];

  const lightIds = [
    "laneLight1",
    "laneLight2",
    "laneLight3",
    "laneLight4"
  ];

  const barrierIds = [
    "barrier1",
    "barrier2",
    "barrier3",
    "barrier4"
  ];

  laneIds.forEach((id, index) => {
    const closed = index >= 4 - closedCount;

    const card = $(id);

    card.className = `lane-status ${closed ? "closed" : "open"}`;

    card.querySelector("span").textContent =
      closed ? "CLOSED" : "OPEN";

    card.querySelector("small").textContent =
      closed ? "Barrier lowered" : "Barrier raised";

    $(lightIds[index]).setAttribute(
      "color",
      closed ? "#e34f5d" : "#38c987"
    );

    $(barrierIds[index]).setAttribute(
      "color",
      closed ? "#e34f5d" : "#e8e8e8"
    );

    $(barrierIds[index]).setAttribute(
      "rotation",
      closed ? "0 0 0" : "0 0 -68"
    );
  });

  const badge = $("plazaStatusBadge");

  badge.className = `badge ${closedCount ? "danger" : "safe"}`;

  badge.textContent = closedCount
    ? `${closedCount} LANE${closedCount > 1 ? "S" : ""} CLOSED`
    : "ALL LANES OPEN";
}

function runAssessment() {
  const input = readInputs();

  const congestion = mlCongestion.predict(input.density);

  const stressEstimate = estimateStressScore(
    input.axle,
    input.vibration,
    input.wind,
    input.anomaly
  );

  const knnResult = knn.predict(
    input.axle,
    input.vibration
  );

  const stress = Math.max(
    stressEstimate,
    knnResult.label === "HIGH"
      ? 75
      : knnResult.label === "MEDIUM"
        ? 48
        : 0
  );

  const fuzzyResult = fuzzy.infer(congestion, stress);

  const symbolic = engine.evaluate({
    ...input,
    stress
  });

  let speed = Math.min(
    fuzzyResult.speed,
    symbolic.recommendedSpeed
  );

  if (input.density >= 80 || input.wind >= 90) {
    speed = Math.min(speed, 40);
  }

  if (symbolic.belief === "UNSAFE") {
    speed = Math.min(speed, 30);
  }

  $("densityOut").value = `${input.density}%`;
  $("axleOut").value = `${input.axle} tonnes`;
  $("vibrationOut").value = `${input.vibration}%`;
  $("windOut").value = `${input.wind} m/s`;
  $("temperatureOut").value = `${input.temperature} °C`;

  $("congestionValue").textContent =
    `${Math.round(congestion)}%`;

  $("stressValue").textContent = knnResult.label;
  $("speedValue").textContent = speed;
  $("safetyValue").textContent = symbolic.belief;

  $("trafficAssessment").textContent =
    congestion >= 70
      ? "High simulated congestion detected. Consider reducing speed and managing traffic flow."
      : congestion >= 40
        ? "Moderate simulated congestion. Monitor traffic conditions."
        : "Traffic conditions are within the lower simulated congestion range.";

  $("structureAssessment").textContent =
    symbolic.belief === "UNSAFE"
      ? "The simulated segment is marked UNSAFE. An anomaly or critical stress condition is active."
      : `Estimated stress score is ${Math.round(stress)}/100; k-NN classifies the condition as ${knnResult.label.toLowerCase()}.`;

  $("actionAssessment").textContent =
    symbolic.belief === "UNSAFE"
      ? "Apply the simulated emergency response and inspect the affected structure."
      : `Recommended simulated speed is ${speed} km/h. Review the active alerts before taking action.`;

  const risk =
    symbolic.belief === "UNSAFE"
      ? "danger"
      : congestion >= 70 || stress >= 60 || input.wind >= 75
        ? "warning"
        : "safe";

  const badge = $("riskBadge");

  badge.className = `badge ${risk}`;

  badge.textContent =
    risk === "danger"
      ? "STRUCTURAL ALERT"
      : risk === "warning"
        ? "CAUTION"
        : "NORMAL";

  updateSign(speed);

  updateTollPlaza(
    symbolic,
    congestion,
    stress,
    input.wind
  );
setPierColor(stress, input.anomaly);
  updateVehicles(input.density);

$("explanation").innerHTML = "";
  addTrace(
    `Inputs: density ${input.density}%, axle load ${input.axle} t, vibration ${input.vibration}%, wind ${input.wind} m/s, temperature ${input.temperature} °C.`
  );

  addTrace(
    `Polynomial regression estimated congestion at ${Math.round(congestion)}%.`
  );

  addTrace(
    `k-NN classified axle/vibration pattern as ${knnResult.label} (neighbour vote confidence ${Math.round(knnResult.confidence * 100)}%).`
  );

  addTrace(
    `Illustrative continuous structural stress score: ${Math.round(stress)}/100.`
  );

  addTrace(
    `Fuzzy controller memberships: congestion HIGH ${fuzzyResult.memberships.congestion.high.toFixed(2)}, stress HIGH ${fuzzyResult.memberships.stress.high.toFixed(2)}.`
  );

  symbolic.fired.forEach(rule => {
    addTrace(
      `${rule.id}: ${rule.explain} Consequent: ${rule.then}; CF ${rule.cf.toFixed(2)}.`,
      "rule"
    );
  });

  if (!symbolic.fired.length) {
    addTrace(
      "No special production rule fired; normal operating assumptions remain."
    );
  }

  symbolic.constraints.forEach(c => {
    addTrace(
      `Constraint check — ${c.name}: ${c.valid ? "PASS" : "FLAGGED"}.`,
      c.valid ? "" : "alert"
    );
  });

  if (symbolic.revision) {
    addTrace(
      `Belief revision: ${symbolic.revision}. New evidence changed the system's previous belief.`,
      "alert"
    );
  }

  addTrace(
    `Final recommendation: ${speed} km/h. The safety-first decision uses the more conservative fuzzy/symbolic recommendation.`,
    "alert"
  );
}

function setScenario(name) {
  if (name === "traffic") {
    $("density").value = 90;
    $("axle").value = 25;
    $("vibration").value = 30;
    $("wind").value = 15;

    state.anomaly = false;
    state.convoy = false;
  }

  if (name === "wind") {
    $("density").value = 35;
    $("wind").value = 100;
    $("axle").value = 20;
    $("vibration").value = 25;

    state.anomaly = false;
    state.convoy = false;
  }

  if (name === "structure") {
    $("density").value = 30;
    $("axle").value = 55;
    $("vibration").value = 95;

    $("wind").value = 20;

    state.anomaly = true;
    state.convoy = false;
  }

  runAssessment();
}

// Slider controls.
controls.forEach(id => {
  $(id).addEventListener("input", runAssessment);
});

// Spawn four heavy trucks.
$("convoyBtn").addEventListener("click", () => {
  state.convoy = true;

  $("axle").value = 55;

  $("vibration").value = Math.max(
    65,
    Number($("vibration").value)
  );

  runAssessment();
});

// Inject structural anomaly.
$("anomalyBtn").addEventListener("click", () => {
  state.anomaly = true;
  runAssessment();
});

// Reset everything.
$("resetBtn").addEventListener("click", () => {
  controls.forEach((id, index) => {
    $(id).value = [35, 18, 22, 15, 28][index];
  });

  state.anomaly = false;
  state.convoy = false;

  engine.reset();

  runAssessment();
});

// Quick scenarios.
document.querySelectorAll("[data-scenario]").forEach(btn => {
  btn.addEventListener("click", () => {
    setScenario(btn.dataset.scenario);
  });
});

// Clickable bridge piers.
document.querySelectorAll(".pier").forEach((p, index) => {
  p.addEventListener("click", () => {
    state.anomaly = true;

    runAssessment();

    addTrace(
      `Pier ${index + 1} clicked: simulated structural anomaly injected.`,
      "alert"
    );
  });
});

// Start the simulation.
runAssessment();

// Start continuous vehicle animation.
requestAnimationFrame(animateVehicles);
