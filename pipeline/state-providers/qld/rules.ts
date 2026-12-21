import reviews from "./reviews.json";
import type { QueenslandRule } from "../../../shared/contracts.js";

// QSpatial permanent feature IDs, not object IDs or approximate name matches.
// The short numbers below are the final four digits of the common PFI prefix.
// Only list sites checked against the linked QPWS page. Unlisted sites stay unknown.
const rules = new Map<string, QueenslandRule>();
const dates: Record<string, string> = reviews;
function add(ids: number[], park: string, path: string, rule: QueenslandRule["rule"]) {
  const url = "https://parks.qld.gov.au/parks/" + path;
  const reviewed = dates[path] ?? "";
  for (const id of ids) {
    const pfi = "11100900000" + id;
    if (rules.has(pfi)) throw new Error("Duplicate Queensland PFI " + pfi);
    rules.set(pfi, { park, url, rule, reviewed });
  }
}

function camps(park: string, slug: string, entries: [number, string, QueenslandRule["rule"]][]) {
  for (const [id, page, rule] of entries) add([id], park, slug + "/camping/" + page, rule);
}

camps("Daintree National Park (CYPAL)", "daintree", [[1154,"noah-beach","NO"]]);
camps("Girramay National Park", "girramay", [[1190,"murray-falls","RING"]]);
camps("Paluma Range National Park", "paluma-range", [
  [1220,"jourama-falls","NO"], [1222,"big-crystal-creek","RING"]
]);
camps("Porcupine Gorge National Park", "porcupine-gorge", [[1226,"pyramid","RING"]]);
camps("Eungella National Park", "eungella", [[1289,"fern-flat","RING"],[1290,"broken-river","RING"]]);
camps("Carnarvon Gorge, Carnarvon National Park", "carnarvon-gorge", [
  [1329,"carnarvon-gorge","NO"], [1331,"big-bend","NO"]
]);
camps("Lake Murphy Conservation Park", "lake-murphy", [[1342,"lake-murphy","RING"]]);
camps("Blackdown Tableland National Park", "blackdown-tableland", [[1361,"munall","RING"]]);
camps("Eurimbula National Park", "eurimbula", [
  [1373,"bustard-head","CONDITIONAL"], [1374,"rodds-peninsula","CONDITIONAL"],
  [1375,"middle-creek","RING"], [1376,"eurimbula-creek","RING"]
]);
camps("Deepwater National Park", "deepwater", [[1377,"middle-rock","RING"], [1378,"wreck-rock","RING"]]);
camps("Kalpowar State Forest", "kalpowar", [[1384,"kalpowar","RING"]]);
camps("Kroombit Tops National Park", "kroombit-tops", [[1385,"griffiths-creek","RING"]]);
camps("Burrum Coast National Park", "burrum-coast", [[1388,"burrum-point","NO"]]);
camps("Wongi State Forest", "wongi", [[1390,"wongi-waterholes","NO"]]);
camps("Amamoor State Forest", "amamoor", [[1475,"cedar-grove","RING"], [1476,"amamoor-creek","RING"]]);
camps("Brooyar State Forest", "brooyar", [[1477,"glastonbury-creek","RING"]]);
camps("Mapleton National Park", "mapleton", [[1478,"gheerulla","NO"]]);
camps("Imbil State Forest", "imbil", [[1482,"charlie-moreland","RING"]]);
camps("Conondale National Park", "conondale", [
  [1484,"booloumba-creek-1","RING"], [1485,"booloumba-creek-3","RING"], [1486,"booloumba-creek-4","RING"]
]);
camps("Beerburrum and Beerwah State Forests", "beerburrum-beerwah", [[1490,"coochin-creek","RING"]]);
camps("Bribie Island National Park and Recreation Area", "bribie-island", [
  [1491,"ocean-beach","RING"], [1492,"lime-pocket","RING"], [1493,"mission-point","RING"],
  [1494,"poverty-creek","RING"], [1496,"gallagher-point","RING"]
]);
camps("D'Aguilar National Park", "daguilar", [
  [1511,"scrub-road-remote","RING"], [1512,"light-line-remote","RING"],
  [1513,"dundas-road-remote","RING"], [1514,"northbrook-mountain-remote","RING"],
  [1515,"lepidozamia-remote","RING"], [1516,"middle-kobble-remote","RING"],
  [1517,"south-kobble-remote","RING"], [1518,"north-kobble-remote","RING"],
  [1519,"england-creek-remote","RING"], [1520,"archer","RING"], [1521,"neurum-creek","RING"]
]);
camps("Benarkin State Forest", "benarkin", [[1522,"clancys","RING"], [1523,"emu-creek","RING"]]);
camps("Bunya Mountains National Park", "bunya-mountains", [
  [1524,"dandabah","NO"], [1525,"westcott","RING"], [1526,"burtons-well","RING"]
]);
camps("Main Range National Park", "main-range", [[1534,"spicers-gap","NO"], [1618,"manna-gum","BBQ"]]);
camps("Sundown National Park", "sundown", [
  [1599,"red-rock-gorge","RING"], [1600,"burrows-waterhole","RING"],
  [1601,"reedy-waterhole","RING"], [1604,"broadwater","BBQ"]
]);
camps("Crows Nest National Park", "crows-nest", [[1614,"crows-nest-falls","BBQ"]]);

// Whole-park restrictions and their specific exceptions.
const moreton = "Moreton Island";
const islandRules = "gheebulum-kunungai-moreton-island/camping";
add([1497,1498,1505], moreton, islandRules, "NO");
add([1499,1500,1501,1502,1503,1504,1506,1507], moreton, islandRules, "CONDITIONAL");
const kgari = "K'gari, Great Sandy National Park";
const permits = "kgari-fraser/camping/camping-permits-and-requirements";
add([1393,1394,1395,1434,1435], kgari, permits, "RING");
add([1391,1392,1397,1398,1400,1401,1402,1403,1404,1405,1407,1408,1409,1410,1412,1413,1414,
  1415,1416,1417,1418,1419,1420,1421,1423,1424,1425,1426,1428,1429,1430,1432,1433,1436,1437,1438,1439],
  kgari, permits, "NO");
add([1443,1444,1445,1446,1447], "Inskip Peninsula Recreation Area",
  "inskip-peninsula/camping/park-specific-conditions", "CONDITIONAL");
const cooloola = "Cooloola Recreation Area, Great Sandy National Park";
add([1449,1450,1451,1452,1453,1455,1456,1457,1458,1459,1460,1461,1462,1463,1464,1465,1466,1467,
  1468,1469,1470,1471,1472,1473,1474,1622], cooloola, "cooloola/visiting-safely", "NO");
add([1448], cooloola, "cooloola/visiting-safely", "CONDITIONAL");
add([1527,1529,1530,1531,1532,1533,1535,1536,1537,1539,1540,1541,1542,1543,1544,1545,1546,1547,1548,
  1549,1550,1551,1552,1553], "Main Range National Park", "main-range/camping", "NO");
add([1572,1573,1574,1575,1576,1577,1578,1580,1582,1583], "Lamington National Park", "lamington/about", "NO");
add([1257,1259,1260,1261,1263,1264,1608,1609,1610,1611,1612],
  "Whitsunday Islands National Park", "whitsunday-islands/camping", "NO");

export function reviewedRule(pfi: string) {
  return rules.get(pfi);
}
