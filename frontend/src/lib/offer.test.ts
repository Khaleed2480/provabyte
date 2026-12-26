import { expect, test } from "vitest";
import { offerRisks } from "@/lib/offer";
import type { Milestone } from "@/types";

const offer = (arbiter: string, ...windows: number[]) => ({ arbiter, milestones: windows.map((reviewWindow) => ({ reviewWindow }) as Milestone) });

test("a normal offer raises nothing", () => {
  expect(offerRisks(offer("OURS", 86_400, 432_000), "OURS")).toMatchObject({ unknownArbiter: false, shortReview: false });
});
test("a friend posing as the arbiter is noticed, also when ours cannot be read", () => {
  expect(offerRisks(offer("FRIEND", 86_400), "OURS").unknownArbiter).toBe(true);
  expect(offerRisks(offer("OURS", 86_400), null).unknownArbiter).toBe(true);
});
test("one short review among long ones is noticed", () => {
  expect(offerRisks(offer("OURS", 432_000, 60), "OURS")).toMatchObject({ shortReview: true, shortestReview: 60 });
});
