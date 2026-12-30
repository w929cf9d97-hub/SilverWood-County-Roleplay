const fs = require("node:fs");
const path = require("node:path");

const dataDirectory = path.join(__dirname, "..", "data");
const dataFile = path.join(dataDirectory, "state.json");
const initialState = { tickets: {}, giveaways: {}, staffRecords: [] };

function loadState() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, `${JSON.stringify(initialState, null, 2)}\n`, { flag: "wx" });
  }
  const state = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  state.tickets ||= {};
  state.giveaways ||= {};
  state.staffRecords ||= [];
  return state;
}

const state = loadState();

function save() {
  const temporaryFile = `${dataFile}.tmp`;
  fs.writeFileSync(temporaryFile, `${JSON.stringify(state, null, 2)}\n`);
  fs.renameSync(temporaryFile, dataFile);
}

module.exports = { save, state };
