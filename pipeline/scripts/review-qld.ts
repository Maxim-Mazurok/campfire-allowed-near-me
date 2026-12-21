import { readFileSync } from "node:fs";
import type { PersistedSnapshot } from "../../shared/contracts.js";
import { dueReviews } from "../state-providers/qld/review-queue.js";

const snapshot: PersistedSnapshot = JSON.parse(readFileSync("web/public/forests-snapshot.json", "utf8"));
if (!snapshot.forests.some(p => p.state === "QLD")) throw Error("Snapshot has no Queensland sites");
const pages = dueReviews(snapshot.forests, process.argv.includes("--all") ? Infinity : Date.now());
console.log(JSON.stringify(pages, null, 2));
