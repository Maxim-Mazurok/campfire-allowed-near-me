import { describe, expect, it } from "vitest";
import { dueReviews } from "../../pipeline/state-providers/qld/review-queue.js";
import { reviewedRule } from "../../pipeline/state-providers/qld/rules.js";
import { ruleExpiry } from "../../shared/queensland.js";
import { buildForestCardFixture } from "./forest-card-test-fixtures";

describe("QPWS rule reviews", () => {
  it("queues shared pages once, including exceptions, two weeks before expiry", () => {
    const points = [1391, 1393, 9999].map(id => buildForestCardFixture({
      state: "QLD", id: "qld-11100900000" + id
    }));
    const site = reviewedRule("111009000001393")!;
    const due = ruleExpiry(site) - 14 * 86400_000;
    expect(dueReviews(points, due - 1)).toEqual([]);
    const pages = dueReviews(points, due);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.url).toBe(site.url);
    expect(pages[0]?.sites.map(s => s.rule)).toEqual(["NO", "RING"]);
    expect(dueReviews(points, ruleExpiry(site))).toEqual(pages);
  });
});
