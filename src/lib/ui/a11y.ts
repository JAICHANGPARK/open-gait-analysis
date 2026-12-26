export interface RovingOptions {
	orientation?: 'horizontal' | 'vertical' | 'both';
	rtl?: boolean;
}

const FOCUSABLE_SELECTOR = [
	'a[href]',
	'button:not([disabled])',
	'input:not([disabled]):not([type="hidden"])',
	'select:not([disabled])',
	'textarea:not([disabled])',
	'[tabindex]:not([tabindex="-1"])'
].join(', ');

/**
 * Returns visible, non-disabled focusable elements inside a container.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
	const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
	return nodes.filter((el) => {
		if (el.getAttribute('aria-hidden') === 'true') return false;
		if (el.hasAttribute('hidden')) return false;
		return el.offsetParent !== null || el === document.activeElement;
	});
}

/**
 * Traps Tab/Shift+Tab focus inside a modal dialog, locks background scroll,
 * handles Escape, and restores focus to the trigger element on cleanup.
 */
export function createFocusTrap(container: HTMLElement, onEscape: () => void): () => void {
	const previousFocus = document.activeElement as HTMLElement | null;
	const previousOverflow = document.body.style.overflow;
	document.body.style.overflow = 'hidden';

	const initialFocusables = getFocusableElements(container);
	if (initialFocusables.length > 0) {
		initialFocusables[0].focus();
	} else {
		container.focus();
	}

	const onKeydown = (e: KeyboardEvent) => {
		if (e.key === 'Escape') {
			e.preventDefault();
			onEscape();
			return;
		}
		if (e.key !== 'Tab') return;

		const focusables = getFocusableElements(container);
		if (focusables.length === 0) {
			e.preventDefault();
			container.focus();
			return;
		}

		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		const active = document.activeElement as HTMLElement | null;

		if (e.shiftKey) {
			if (!active || !container.contains(active) || active === first) {
				e.preventDefault();
				last.focus();
			}
		} else {
			if (!active || !container.contains(active) || active === last) {
				e.preventDefault();
				first.focus();
			}
		}
	};

	container.addEventListener('keydown', onKeydown);

	return () => {
		container.removeEventListener('keydown', onKeydown);
		document.body.style.overflow = previousOverflow;
		if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
			previousFocus.focus();
		}
	};
}

/**
 * Computes the next focus index for WAI-ARIA roving tabindex widgets
 * (tablists, radiogroups, toolbars). Pure for direct unit testing.
 */
export function computeRovingIndex(
	currentIndex: number,
	length: number,
	key: string,
	options: RovingOptions = {}
): number | null {
	if (length <= 0) return null;
	const orientation = options.orientation ?? 'horizontal';
	const rtl = options.rtl ?? false;

	const allowHoriz = orientation === 'horizontal' || orientation === 'both';
	const allowVert = orientation === 'vertical' || orientation === 'both';

	if (key === 'Home') return 0;
	if (key === 'End') return length - 1;

	let delta = 0;
	if (allowHoriz && key === 'ArrowRight') delta = rtl ? -1 : 1;
	else if (allowHoriz && key === 'ArrowLeft') delta = rtl ? 1 : -1;
	else if (allowVert && key === 'ArrowDown') delta = 1;
	else if (allowVert && key === 'ArrowUp') delta = -1;
	else return null;

	const base = currentIndex < 0 ? 0 : currentIndex;
	return (base + delta + length) % length;
}

/**
 * Handles Arrow / Home / End keyboard navigation within a tablist or radiogroup.
 */
export function handleRovingKeydown(
	e: KeyboardEvent,
	itemSelector: string,
	orientation: 'horizontal' | 'vertical' | 'both' = 'horizontal'
): void {
	const group = e.currentTarget as HTMLElement | null;
	if (!group) return;

	const items = Array.from(group.querySelectorAll<HTMLElement>(itemSelector)).filter(
		(el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
	);
	if (items.length <= 1) return;

	const currentIndex = items.indexOf(document.activeElement as HTMLElement);
	const rtl =
		getComputedStyle(group).direction === 'rtl' || document.documentElement.dir === 'rtl';
	const nextIndex = computeRovingIndex(currentIndex, items.length, e.key, { orientation, rtl });
	if (nextIndex === null) return;

	e.preventDefault();
	e.stopPropagation();
	const target = items[nextIndex];
	target.focus();
	target.click();
}
