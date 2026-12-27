import { expect, test } from "vitest";
import { getInstallTarget, InstallTarget } from "../install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

test.each<[string, number, InstallTarget]>([
	[`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`, 5, "ios-safari"],
	[`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, 5, "ios-other"],
	[`${IPHONE} FxiOS/145.0 Mobile/15E148 Safari/605.1.15`, 5, "ios-other"],
	[`${IPHONE} Mobile/15E148 Instagram 400.0.0`, 5, "in-app-ios"],
	[MAC, 5, "ios-safari"], // iPad
	[MAC, 0, "mac-safari"],
	[`${ANDROID} Chrome/140.0.0.0 Mobile Safari/537.36`, 5, "android-chromium"],
	[`${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, "android-chromium"],
	["Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36", 5, "in-app-android"],
	["Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0", 5, "android-firefox"],
	["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0", 0, "windows-firefox"],
	["Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0", 0, "unsupported"],
	["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", 0, "desktop-chromium"]
])("%s (%i) : %s", (userAgent, maxTouchPoints, target) => {
	expect(getInstallTarget({ userAgent, maxTouchPoints })).toBe(target);
});
