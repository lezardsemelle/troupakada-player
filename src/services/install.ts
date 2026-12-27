import { computed, ref } from "vue";
import { reactiveLocalStorage } from "./localStorage";

/** Pas encore dans les types de TypeScript : seuls Chrome, Edge, Opera et Samsung Internet le connaissent. */
interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Où en est la personne, pour lui donner la marche à suivre de son navigateur. */
export type InstallTarget =
	/** Page ouverte dans une autre appli (Instagram, Facebook...), d'où rien ne peut s'installer */
	| "in-app-ios" | "in-app-android"
	| "ios-safari" | "ios-other"
	| "android-firefox" | "android-chromium"
	| "mac-safari" | "windows-firefox" | "desktop-chromium"
	/** Firefox sur Mac et Linux */
	| "unsupported";

export function getInstallTarget({ userAgent, maxTouchPoints }: Pick<Navigator, "userAgent" | "maxTouchPoints">): InstallTarget {
	// Un iPad se présente comme un Mac ; seul l'écran tactile le trahit
	const isIos = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
	const isAndroid = /Android/.test(userAgent);
	const isInApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|LinkedInApp|; wv\)/.test(userAgent);

	if (isInApp && (isIos || isAndroid))
		return isIos ? "in-app-ios" : "in-app-android";
	if (isIos)
		return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Brave/.test(userAgent) ? "ios-other" : "ios-safari";
	if (isAndroid)
		return /Firefox/.test(userAgent) ? "android-firefox" : "android-chromium";
	if (/Firefox/.test(userAgent))
		return /Windows/.test(userAgent) ? "windows-firefox" : "unsupported";
	if (/Macintosh/.test(userAgent) && !/Chrome|Chromium/.test(userAgent))
		return "mac-safari";
	return "desktop-chromium";
}

export const installTarget = getInstallTarget(navigator);

const isPhoneOrTablet = /^(in-app|ios|android)-/.test(installTarget);

const installPrompt = ref<BeforeInstallPromptEvent>();
const isInstalled = ref(
	matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
);

// À écouter dès le démarrage : le navigateur ne prévient qu'une fois
window.addEventListener("beforeinstallprompt", (event) => {
	event.preventDefault(); // Le bouton du player remplace la bannière du navigateur
	installPrompt.value = event as BeforeInstallPromptEvent;
});
window.addEventListener("appinstalled", () => {
	installPrompt.value = undefined;
	isInstalled.value = true;
});

/** Faux dans l'appli installée, où il n'y a plus rien à proposer. */
export const canInstall = computed(() => !isInstalled.value);

const DISMISSED_KEY = "troupaInstallDismissed";

/** L'invitation de la page Écouter : sur téléphone, ou si l'installation se fait en un clic, tant qu'on ne l'a pas fermée. */
export const showInstallInvite = computed(() => canInstall.value && (isPhoneOrTablet || !!installPrompt.value) && !reactiveLocalStorage[DISMISSED_KEY]);

export function dismissInstallInvite(): void {
	reactiveLocalStorage[DISMISSED_KEY] = "1";
}

/**
 * Ouvre la fenêtre d'installation du navigateur, s'il en a une.
 * @returns false s'il n'en a pas : montrer alors la marche à suivre
 */
export async function promptInstall(): Promise<boolean> {
	const event = installPrompt.value;
	if (!event)
		return false;

	installPrompt.value = undefined; // Ne sert qu'une fois
	await event.prompt();
	return true;
}

/** Vrai tant que la marche à suivre est affichée. */
export const showInstallDialog = ref(false);

export async function install(): Promise<void> {
	if (!await promptInstall())
		showInstallDialog.value = true;
}
