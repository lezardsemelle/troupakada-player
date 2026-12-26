import { expect, test } from "vitest";
import { isDraftTune } from "../troupakadaTunes";

test("isDraftTune", () => {
	expect(isDraftTune("BAIAO")).toBe(true);
	expect(isDraftTune("Olodum")).toBe(false);
	expect(isDraftTune("constructor")).toBe(false);
});
