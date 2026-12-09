import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ModalDialog} from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';

const A11Y_SCHEMA = 'org.gnome.desktop.a11y.keyboard';
const STICKY_KEYS_ENABLE = 'stickykeys-enable';

const INTERFACE_SCHEMA = 'org.gnome.desktop.interface';
const COLOR_SCHEME_KEY = 'color-scheme';
const MAX_RESULTS_KEY = 'max-results';
const LIGHT_STYLE_CLASS = 'super-launcher-light';

const RESULT_ICON_SIZE = 32;
const RESULT_ROW_HEIGHT = 56;
const MAX_LIST_HEIGHT = 360;
const EMPTY_LIST_HEIGHT = 64;

function verticalBox(params) {
    return new St.BoxLayout({...params, orientation: Clutter.Orientation.VERTICAL});
}

function normalize(text) {
    return (text ?? '').trim().toLocaleLowerCase();
}

class AppLauncher {
    constructor(settings) {
        this._settings = settings;
        this._appSystem = Shell.AppSystem.get_default();
        this._appUsage = Shell.AppUsage.get_default();

        this._apps = [];
        this._results = [];
        this._buttons = [];
        this._selectedIndex = -1;
        this._hoverGuardPosition = null;

        this._dialog = new ModalDialog({
            styleClass: 'super-launcher-dialog',
            shellReactive: true,
            destroyOnClose: false,
            shouldFadeIn: false,
            shouldFadeOut: false,
        });

        this._dialog.contentLayout.width = 680;
        this._dialog.contentLayout.spacing = 12;

        // Follow the system light/dark preference, live. This is GNOME's
        // own interface schema, not one shipped by this extension.
        this._interfaceSettings = new Gio.Settings({schema_id: INTERFACE_SCHEMA});
        this._interfaceSettings.connectObject(`changed::${COLOR_SCHEME_KEY}`,
            () => this._syncColorScheme(), this);
        this._settings.connectObject(
            `changed::${COLOR_SCHEME_KEY}`, () => this._syncColorScheme(),
            `changed::${MAX_RESULTS_KEY}`, () => {
                if (this.visible)
                    this._refreshResults();
            },
            this);
        this._syncColorScheme();

        this._entry = new St.Entry({
            style_class: 'super-launcher-entry',
            hint_text: 'Type to search apps...',
            can_focus: true,
            x_expand: true,
        });
        this._dialog.contentLayout.add_child(this._entry);

        this._list = verticalBox({
            style_class: 'super-launcher-list',
            x_expand: true,
        });

        this._scroll = new St.ScrollView({
            style_class: 'super-launcher-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            x_expand: true,
        });
        this._scroll.set_child(this._list);
        this._dialog.contentLayout.add_child(this._scroll);

        this._entry.clutter_text.connectObject(
            'text-changed', () => this._refreshResults(),
            'activate', () => this._activateAtIndex(this._selectedIndex),
            'key-press-event', (_actor, event) => this._onKeyPress(event),
            this);
        this._dialog.connectObject(
            'key-press-event', (_actor, event) => this._onKeyPress(event),
            'button-press-event', (_actor, event) => this._onButtonPress(event),
            'closed', () => this._onClosed(),
            this);

        this._appSystem.connectObject('installed-changed',
            () => this._reloadApps(), this);

        // Never leave the launcher (and the relaxed overlay-key action mode)
        // up across a lock screen or other session-mode change.
        Main.sessionMode.connectObject('updated', () => this.hide(), this);

        this._reloadApps();
    }

    get visible() {
        return this._dialog?.visible ?? false;
    }

    show() {
        if (Main.overview.visibleTarget)
            Main.overview.hide();

        // Usage stats change as apps are launched; re-rank on every open so
        // the empty-query list reflects recent use.
        this._sortApps();

        // Allow Super to reach our overlay-key handler while the modal
        // launcher holds a grab. Mutter only dispatches overlay-key in the
        // action modes allowed here, which default to NORMAL | OVERVIEW.
        Main.wm.allowKeybinding('overlay-key', Shell.ActionMode.ALL);

        this._entry.set_text('');
        this._refreshResults();

        if (!this._dialog.open(global.get_current_time(), false)) {
            // Could not grab (e.g. another modal is active).
            this._restoreOverlayKeyMode();
            return;
        }
        this._entry.grab_key_focus();
    }

    hide() {
        if (this._dialog?.visible)
            this._dialog.close();
    }

    destroy() {
        this.hide();
        this._restoreOverlayKeyMode();

        this._appSystem.disconnectObject(this);
        Main.sessionMode.disconnectObject(this);
        this._interfaceSettings.disconnectObject(this);
        this._interfaceSettings = null;
        this._settings.disconnectObject(this);
        this._settings = null;

        this._entry.clutter_text.disconnectObject(this);
        this._dialog.disconnectObject(this);

        // The scroll view owns the list and its result rows.
        this._scroll.destroy();
        this._scroll = null;
        this._list = null;
        this._entry.destroy();
        this._entry = null;
        this._dialog.destroy();
        this._dialog = null;
        this._appSystem = null;
        this._appUsage = null;
        this._apps = [];
        this._results = [];
        this._buttons = [];
        this._hoverGuardPosition = null;
    }

    _syncColorScheme() {
        // The extension's own setting can force a style; 'system' follows
        // GNOME, where 'default' and 'prefer-light' are light and only
        // 'prefer-dark' is dark.
        const scheme = this._settings.get_string(COLOR_SCHEME_KEY);
        const dark = scheme === 'system'
            ? this._interfaceSettings.get_string(COLOR_SCHEME_KEY) === 'prefer-dark'
            : scheme === 'dark';
        const layout = this._dialog.dialogLayout;
        if (dark)
            layout.remove_style_class_name(LIGHT_STYLE_CLASS);
        else
            layout.add_style_class_name(LIGHT_STYLE_CLASS);
    }

    _reloadApps() {
        const apps = [];
        const seen = new Set();

        for (const info of this._appSystem.get_installed()) {
            try {
                const id = info.get_id();
                if (!id || seen.has(id))
                    continue;

                if (!info.should_show())
                    continue;

                const app = this._appSystem.lookup_app(id);
                if (!app || seen.has(app.get_id()))
                    continue;

                seen.add(id);
                seen.add(app.get_id());
                apps.push(app);
            } catch {
                // Ignore stale or malformed desktop entries.
            }
        }

        this._apps = apps;
        this._sortApps();

        if (this.visible)
            this._refreshResults();
    }

    _sortApps() {
        this._apps.sort((a, b) =>
            this._appUsage.compare(a.get_id(), b.get_id()) ||
            a.get_name().localeCompare(b.get_name()));
    }

    _refreshResults() {
        if (!this._list)
            return;

        // A newly created row can emit hover while the pointer is stationary.
        // Keep the initial keyboard selection on the first result until the
        // user actually moves the pointer.
        const [pointerX, pointerY] = global.get_pointer();
        this._hoverGuardPosition = [pointerX, pointerY];

        this._list.destroy_all_children();
        this._buttons = [];
        this._results = this._search(this._entry.get_text());
        this._selectedIndex = -1;
        this._scroll.height = this._results.length === 0
            ? EMPTY_LIST_HEIGHT
            : Math.min(MAX_LIST_HEIGHT, this._results.length * RESULT_ROW_HEIGHT);

        if (this._results.length === 0) {
            this._list.add_child(new St.Label({
                text: 'No applications found',
                style_class: 'super-launcher-empty',
                x_align: Clutter.ActorAlign.CENTER,
            }));
            return;
        }

        this._results.forEach((app, index) => {
            const button = this._createResultButton(app, index);
            this._buttons.push(button);
            this._list.add_child(button);
        });

        this._select(0, false);
    }

    _search(text) {
        const query = normalize(text);

        if (query.length === 0)
            return this._apps.slice(0, this._maxResults());

        const results = [];
        const seen = new Set();

        try {
            for (const group of Shell.AppSystem.search(query)) {
                const apps = group
                    .map(id => this._appSystem.lookup_app(id))
                    .filter(app => app && app.app_info?.should_show() !== false)
                    .sort((a, b) => this._appUsage.compare(a.get_id(), b.get_id()));

                for (const app of apps) {
                    const id = app.get_id();
                    if (seen.has(id))
                        continue;

                    seen.add(id);
                    results.push(app);
                }
            }
        } catch (e) {
            console.debug(`super-launcher: app search failed: ${e}`);
        }

        // Fall back to a simple substring matcher to fill remaining slots.
        for (const app of this._apps) {
            if (results.length >= this._maxResults())
                break;

            const id = app.get_id();
            if (seen.has(id) || !this._appMatches(app, query))
                continue;

            seen.add(id);
            results.push(app);
        }

        return results.slice(0, this._maxResults());
    }

    _maxResults() {
        return this._settings.get_int(MAX_RESULTS_KEY);
    }

    _appMatches(app, query) {
        return normalize(app.get_name()).includes(query) ||
            normalize(app.get_description()).includes(query) ||
            normalize(app.get_id()).includes(query);
    }

    _createResultButton(app, index) {
        const icon = app.create_icon_texture(RESULT_ICON_SIZE);
        icon.y_align = Clutter.ActorAlign.CENTER;

        const name = new St.Label({
            text: app.get_name(),
            style_class: 'super-launcher-result-name',
            x_expand: true,
        });
        name.clutter_text.ellipsize = Pango.EllipsizeMode.END;

        const textBox = verticalBox({
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        textBox.add_child(name);

        const descriptionText = app.get_description();
        if (descriptionText) {
            const description = new St.Label({
                text: descriptionText,
                style_class: 'super-launcher-result-description',
                x_expand: true,
            });
            description.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            textBox.add_child(description);
        }

        const content = new St.BoxLayout({
            style_class: 'super-launcher-result-content',
            x_expand: true,
        });
        content.add_child(icon);
        content.add_child(textBox);

        const button = new St.Button({
            style_class: 'super-launcher-result',
            can_focus: true,
            x_expand: true,
            child: content,
        });

        button.connect('clicked', () => this._activateAtIndex(index));
        button.connect('notify::hover', () => {
            if (!button.hover)
                return;

            const [pointerX, pointerY] = global.get_pointer();
            if (this._hoverGuardPosition &&
                pointerX === this._hoverGuardPosition[0] &&
                pointerY === this._hoverGuardPosition[1])
                return;

            this._hoverGuardPosition = null;
            if (this._focusedItemIndex() >= 0)
                this._focusItem(index);
            else
                this._select(index);
        });

        return button;
    }

    _select(index, ensureVisible = true) {
        if (this._results.length === 0) {
            this._selectedIndex = -1;
            return;
        }

        const count = this._results.length;
        this._selectedIndex = ((index % count) + count) % count;

        this._buttons.forEach((button, buttonIndex) => {
            if (buttonIndex === this._selectedIndex)
                button.add_style_class_name('selected');
            else
                button.remove_style_class_name('selected');
        });

        if (ensureVisible) {
            try {
                ensureActorVisibleInScrollView(
                    this._scroll, this._buttons[this._selectedIndex]);
            } catch {
                // The result may not have been allocated yet.
            }
        }
    }

    _focusedItemIndex() {
        const focus = global.stage.get_key_focus();
        return focus ? this._buttons.indexOf(focus) : -1;
    }

    _focusItem(index) {
        this._select(index);
        this._buttons[this._selectedIndex]?.grab_key_focus();
    }

    _focusEntry() {
        this._entry.grab_key_focus();
        this._select(0, true);
    }

    // Tab cycles: entry -> first result -> ... -> last result -> entry.
    // Shift+Tab walks the same cycle backwards.
    _cycleFocus(backward) {
        const count = this._buttons.length;
        if (count === 0)
            return;

        const current = this._focusedItemIndex();
        let next;
        if (current < 0)
            next = backward ? count - 1 : 0;
        else
            next = backward ? current - 1 : current + 1;

        if (next < 0 || next >= count)
            this._focusEntry();
        else
            this._focusItem(next);
    }

    // While a result has focus, typing goes back to the search entry.
    _redirectTypingToEntry(event, symbol, state) {
        if (this._focusedItemIndex() < 0)
            return false;

        const modifiers = Clutter.ModifierType.CONTROL_MASK |
            Clutter.ModifierType.MOD1_MASK | Clutter.ModifierType.SUPER_MASK;
        if ((state & modifiers) !== 0)
            return false;

        const text = this._entry.clutter_text;
        if (symbol === Clutter.KEY_BackSpace) {
            this._entry.grab_key_focus();
            text.set_cursor_position(-1);
            const length = text.get_text().length;
            if (length > 0)
                text.delete_text(length - 1, length);
            return true;
        }

        const unicode = event.get_key_unicode();
        if (!unicode || unicode < ' ' || unicode === '\x7f')
            return false;

        this._entry.grab_key_focus();
        text.set_cursor_position(-1);
        text.insert_text(unicode, -1);
        return true;
    }

    _onKeyPress(event) {
        const symbol = event.get_key_symbol();
        const state = event.get_state();

        switch (symbol) {
        case Clutter.KEY_Tab:
        case Clutter.KEY_KP_Tab:
            this._cycleFocus(
                (state & Clutter.ModifierType.SHIFT_MASK) !== 0);
            return Clutter.EVENT_STOP;

        case Clutter.KEY_ISO_Left_Tab:
            this._cycleFocus(true);
            return Clutter.EVENT_STOP;

        case Clutter.KEY_Escape:
            this.hide();
            return Clutter.EVENT_STOP;

        case Clutter.KEY_Return:
        case Clutter.KEY_KP_Enter:
        case Clutter.KEY_ISO_Enter:
            // ClutterText emits "activate" for the entry. Only handle Enter
            // ourselves when focus has moved away from the entry.
            if (this._entry.clutter_text.has_key_focus())
                return Clutter.EVENT_PROPAGATE;
            this._activateAtIndex(this._selectedIndex);
            return Clutter.EVENT_STOP;

        case Clutter.KEY_Up:
        case Clutter.KEY_KP_Up:
            if (this._focusedItemIndex() >= 0)
                this._focusItem(this._selectedIndex - 1);
            else
                this._select(this._selectedIndex - 1);
            return Clutter.EVENT_STOP;

        case Clutter.KEY_Down:
        case Clutter.KEY_KP_Down:
            if (this._focusedItemIndex() >= 0)
                this._focusItem(this._selectedIndex + 1);
            else
                this._select(this._selectedIndex + 1);
            return Clutter.EVENT_STOP;
        }

        if (this._redirectTypingToEntry(event, symbol, state))
            return Clutter.EVENT_STOP;

        if ((state & Clutter.ModifierType.CONTROL_MASK) !== 0 &&
            symbol >= Clutter.KEY_1 && symbol <= Clutter.KEY_9) {
            this._activateAtIndex(symbol - Clutter.KEY_1);
            return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _onButtonPress(event) {
        const [x, y] = event.get_coords();
        const layout = this._dialog.dialogLayout;
        const [dialogX, dialogY] = layout.get_transformed_position();
        const [dialogWidth, dialogHeight] = layout.get_transformed_size();

        const outside =
            x < dialogX || x > dialogX + dialogWidth ||
            y < dialogY || y > dialogY + dialogHeight;

        if (outside) {
            this.hide();
            return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
    }

    _activateAtIndex(index) {
        if (index < 0 || index >= this._results.length)
            return;

        const app = this._results[index];
        this.hide();
        app.activate();
    }

    _onClosed() {
        this._selectedIndex = -1;
        this._buttons.forEach(button =>
            button.remove_style_class_name('selected'));
        this._restoreOverlayKeyMode();
    }

    _restoreOverlayKeyMode() {
        // Same action mode GNOME Shell sets in main.js:_sessionUpdated().
        Main.wm.allowKeybinding('overlay-key',
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
    }
}

export default class SuperLauncherExtension extends Extension {
    enable() {
        this._a11ySettings = new Gio.Settings({schema_id: A11Y_SCHEMA});
        this._settings = this.getSettings();
        this._launcher = new AppLauncher(this._settings);

        // GNOME's overview connects its own overlay-key handler at startup
        // (overviewControls.js). Block it while enabled so the overview does
        // not open alongside the launcher.
        this._overviewHandlerId = GObject.signal_handler_find(
            global.display, {signalId: 'overlay-key'});
        if (this._overviewHandlerId > 0)
            global.display.block_signal_handler(this._overviewHandlerId);
        else
            this._overviewHandlerId = null;

        global.display.connectObject('overlay-key', () => {
            if (this._a11ySettings.get_boolean(STICKY_KEYS_ENABLE))
                return;

            if (this._launcher.visible)
                this._launcher.hide();
            else if (!Main.overview.animationInProgress)
                this._launcher.show();
        }, this);
    }

    disable() {
        global.display.disconnectObject(this);

        if (this._overviewHandlerId &&
            GObject.signal_handler_is_connected(global.display, this._overviewHandlerId))
            global.display.unblock_signal_handler(this._overviewHandlerId);
        this._overviewHandlerId = null;

        this._launcher?.destroy();
        this._launcher = null;
        this._a11ySettings = null;
        this._settings = null;
    }
}
