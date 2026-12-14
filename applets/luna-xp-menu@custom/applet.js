/*
 * Luna XP Start Menu (luna-xp-menu@custom)
 *
 * A Windows XP Luna-inspired, two-column start menu applet for Cinnamon.
 * Independent of the stock menu@cinnamon.org applet: it has its own UUID,
 * its own settings and a stylesheet whose rules are all namespaced with
 * the "luna-xp-" prefix.
 *
 * APIs were checked against the Cinnamon source tags 6.4.14 and 6.8.6
 * (js/ui/applet.js, popupMenu.js, settings.js, appFavorites.js,
 * userWidget.js, misc/gnomeSession.js and the stock menu applet).
 *
 * License: GPL-3.0-or-later (same as the upstream theme).
 */

const Applet = imports.ui.applet;
const AppFavorites = imports.ui.appFavorites;
const Main = imports.ui.main;
const PopupMenu = imports.ui.popupMenu;
const Settings = imports.ui.settings;
const UserWidget = imports.ui.userWidget;
const GnomeSession = imports.misc.gnomeSession;
const SignalManager = imports.misc.signalManager;
const Util = imports.misc.util;
const Mainloop = imports.mainloop;
const Gettext = imports.gettext;

const AccountsService = imports.gi.AccountsService;
const Cinnamon = imports.gi.Cinnamon;
const Clutter = imports.gi.Clutter;
const CMenu = imports.gi.CMenu;
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;
const St = imports.gi.St;

const UUID = "luna-xp-menu@custom";

/* Local module loading differs between Cinnamon releases: 6.8 provides
 * Extension.getCurrentExtension().imports, while 6.4/6.6 (Linux Mint 22.x)
 * pass a require() function to xlet modules. */
let SessionDialog = null;
try {
    let Extension = imports.ui.extension;
    if (typeof Extension.getCurrentExtension === "function")
        SessionDialog = Extension.getCurrentExtension().imports.sessionDialog;
    else
        SessionDialog = require("./sessionDialog");
} catch (e) {
    global.logError(`${UUID}: could not load sessionDialog.js, the stock Log Off/Turn Off dialogs will be used: ${e.message}`);
}

Gettext.bindtextdomain(UUID, GLib.get_home_dir() + "/.local/share/locale");

function _(str) {
    let translated = Gettext.dgettext(UUID, str);
    if (translated !== str)
        return translated;
    return Gettext.gettext(str);
}

const MAX_SEARCH_RESULTS = 30;
const AVATAR_SIZE = 48;

/* Columns used for keyboard navigation. */
const Column = Object.freeze({
    LEFT: "left",
    RIGHT: "right",
    FOOTER: "footer",
    CATEGORIES: "categories",
    APPS: "apps",
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function decompose(str) {
    if (!str)
        return "";
    return str.normalize("NFKD").replace(/\p{Grapheme_Extend}/gu, "").toLowerCase();
}

function themedIcon(names, size, symbolic = false) {
    return new St.Icon({
        gicon: Gio.ThemedIcon.new_from_names(names),
        icon_size: size,
        icon_type: symbolic ? St.IconType.SYMBOLIC : St.IconType.FULLCOLOR,
    });
}

function specialDir(kind) {
    let path = GLib.get_user_special_dir(kind);
    if (!path || path === GLib.get_home_dir())
        return null;
    if (!GLib.file_test(path, GLib.FileTest.IS_DIR))
        return null;
    return path;
}

/* ------------------------------------------------------------------ */
/* Menu items                                                          */
/* ------------------------------------------------------------------ */

/*
 * One clickable row: icon, title and an optional grey subtitle.
 * params: { title, subtitle, icon (actor), bold, styleClass, column,
 *           onActivate(item, event), onSecondary(item), arrow, app }
 */
class XpItem {
    constructor(applet, params) {
        this.applet = applet;
        this.params = params;
        this.column = params.column;
        this.app = params.app || null;

        let styleClass = "luna-xp-item";
        if (params.styleClass)
            styleClass += " " + params.styleClass;
        if (params.bold)
            styleClass += " luna-xp-item-bold";

        this.actor = new St.Button({
            style_class: styleClass,
            reactive: true,
            can_focus: true,
            track_hover: true,
            x_fill: true,
            y_fill: true,
            x_expand: true,
            button_mask: St.ButtonMask.ONE | St.ButtonMask.THREE,
        });
        this.actor._xpItem = this;
        this.actor.set_accessible_name(params.title);

        let box = new St.BoxLayout({ style_class: "luna-xp-item-box", x_expand: true });
        this.actor.set_child(box);

        this.icon = params.icon || null;
        if (params.icon) {
            let iconBin = new St.Bin({ style_class: "luna-xp-item-icon" });
            iconBin.set_child(params.icon);
            box.add(iconBin, { y_fill: false, y_align: St.Align.MIDDLE });
        }

        let textBox = new St.BoxLayout({ vertical: true, x_expand: true, y_align: Clutter.ActorAlign.CENTER });
        this.label = new St.Label({ text: params.title, style_class: "luna-xp-item-title" });
        if (params.alignEnd)
            textBox.add(this.label, { x_fill: false, x_align: St.Align.END, y_fill: false });
        else
            textBox.add(this.label, { x_fill: true, y_fill: false });
        if (params.subtitle) {
            textBox.add(new St.Label({ text: params.subtitle, style_class: "luna-xp-item-subtitle" }),
                        { x_fill: true, y_fill: false });
        }
        box.add(textBox, { expand: true, y_fill: false, y_align: St.Align.MIDDLE });

        if (params.trailingIcon) {
            this.icon = params.trailingIcon;
            let trailingBin = new St.Bin({ style_class: "luna-xp-item-icon luna-xp-item-trailing-icon" });
            trailingBin.set_child(params.trailingIcon);
            box.add(trailingBin, { y_fill: false, y_align: St.Align.MIDDLE });
        }

        if (params.arrow) {
            box.add(themedIcon(["pan-end-symbolic", "go-next-symbolic"], 12, true),
                    { y_fill: false, y_align: St.Align.MIDDLE });
            this.actor.add_style_class_name("luna-xp-item-has-arrow");
        }

        this.actor.connect("clicked", (actor, button) => {
            if (button === 3) {
                if (this.params.onSecondary)
                    this.params.onSecondary(this);
                return;
            }
            if (this.params.onActivate)
                this.params.onActivate(this);
        });
        this.actor.connect("enter-event", () => {
            this.actor.grab_key_focus();
            this.applet._onItemHover(this);
            return Clutter.EVENT_PROPAGATE;
        });
        this.actor.connect("key-focus-in", () => this.applet._onItemFocus(this));
        this.actor.connect("key-press-event", (actor, event) => {
            let symbol = event.get_key_symbol();
            if (symbol === Clutter.KEY_Menu && this.params.onSecondary) {
                this.params.onSecondary(this);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }

    setSelected(selected) {
        if (selected)
            this.actor.add_style_pseudo_class("checked");
        else
            this.actor.remove_style_pseudo_class("checked");
    }

    destroy() {
        this.actor._xpItem = null;
        this.actor.destroy();
    }
}

/* Footer button (Log Off / Turn Off Computer). */
class XpFooterButton {
    constructor(applet, iconNames, title, styleClass, onActivate) {
        this.column = Column.FOOTER;
        this.actor = new St.Button({
            style_class: "luna-xp-footer-button " + styleClass,
            reactive: true,
            can_focus: true,
            track_hover: true,
        });
        this.actor._xpItem = this;
        this.actor.set_accessible_name(title);

        let box = new St.BoxLayout({ style_class: "luna-xp-footer-button-box" });
        let iconBin = new St.Bin({ style_class: "luna-xp-footer-icon" });
        iconBin.set_child(themedIcon(iconNames, 22));
        box.add(iconBin, { y_fill: false, y_align: St.Align.MIDDLE });
        box.add(new St.Label({ text: title, style_class: "luna-xp-footer-label", y_align: Clutter.ActorAlign.CENTER }),
                { y_fill: false, y_align: St.Align.MIDDLE });
        this.actor.set_child(box);

        this.actor.connect("clicked", () => onActivate());
        this.actor.connect("enter-event", () => {
            this.actor.grab_key_focus();
            applet._onItemHover(this);
            return Clutter.EVENT_PROPAGATE;
        });
    }
}

/* ------------------------------------------------------------------ */
/* Popup menu                                                          */
/* ------------------------------------------------------------------ */

class XpMenu extends Applet.AppletPopupMenu {
    constructor(launcher, orientation) {
        super(launcher, orientation);
        this._launcher = launcher;
        this.setCustomStyleClass("luna-xp-startmenu");
    }

    /* Keys are handled by the applet; returning false lets the event go on. */
    _onKeyPressEvent(actor, event) {
        return this._launcher._onMenuKeyPress(event);
    }

    /*
     * Keep the menu's left edge aligned with the start button on
     * horizontal panels, so it does not jump sideways when the All Programs
     * flyout makes it wider. Vertical placement is left to Cinnamon.
     */
    _calculatePosition() {
        let [xPos, yPos] = super._calculatePosition();

        if (this._orientation !== St.Side.TOP && this._orientation !== St.Side.BOTTOM)
            return [xPos, yPos];

        let monitor = Main.layoutManager.findMonitorForActor(this.sourceActor);
        if (!monitor)
            return [xPos, yPos];

        let sourceBox = Cinnamon.util_get_transformed_allocation(this.sourceActor);
        let [, , natWidth] = this.actor.get_preferred_size();
        let x1 = monitor.x;
        let x2 = monitor.x + monitor.width;

        xPos = sourceBox.x1;
        if (xPos + natWidth > x2)
            xPos = x2 - natWidth;
        if (xPos < x1)
            xPos = x1;

        return [Math.round(xPos), yPos];
    }
}

/* ------------------------------------------------------------------ */
/* Applet                                                              */
/* ------------------------------------------------------------------ */

class LunaXpMenuApplet extends Applet.TextIconApplet {
    constructor(metadata, orientation, panelHeight, instanceId) {
        super(orientation, panelHeight, instanceId);

        this._meta = metadata;
        this._orientation = orientation;
        this._signals = new SignalManager.SignalManager(null);
        this._timeouts = {};
        this._appsys = Cinnamon.AppSystem.get_default();
        this._session = new GnomeSession.SessionManager();
        this._categoryCache = null;
        this._leftItems = [];
        this._rightItems = [];
        this._footerItems = [];
        this._categoryItems = [];
        this._appItems = [];
        this._flyoutOpen = false;
        this._activeCategory = null;
        this._leftView = "default";   // default | search | programs
        this._inlineActions = null;

        this.setAllowedLayout(Applet.AllowedLayout.BOTH);
        this.set_applet_tooltip(_("Click here to begin"));

        this._bindSettings(instanceId);

        this.menuManager = new PopupMenu.PopupMenuManager(this);
        this.menu = new XpMenu(this, orientation);
        this.menuManager.addMenu(this.menu);
        this._signals.connect(this.menu, "open-state-changed", (menu, open) => this._onOpenStateChanged(open));

        this._buildMenu();
        this._updateStartButton();
        this._updateKeybinding();
        this._updateSessionDialog();

        this._signals.connect(this._appsys, "installed-changed", () => {
            this._categoryCache = null;
            if (this.menu.isOpen)
                this._refreshLeft();
        });
        this._signals.connect(AppFavorites.getAppFavorites(), "changed", () => {
            if (this.menu.isOpen && this._leftView === "default")
                this._refreshLeft();
        });

        this._user = AccountsService.UserManager.get_default().get_user(GLib.get_user_name());
        this._signals.connect(this._user, "notify::is-loaded", () => this._refreshHeader());
        this._signals.connect(this._user, "changed", () => this._refreshHeader());
        this._refreshHeader();

        if (typeof this.set_show_label_in_vertical_panels === "function")
            this.set_show_label_in_vertical_panels(false);
    }

    /* -------------------------- settings -------------------------- */

    _bindSettings(instanceId) {
        this.settings = new Settings.AppletSettings(this, this._meta.uuid, instanceId);
        let rebuildLeft = () => { if (this.menu && this.menu.isOpen) this._refreshLeft(); };
        let resize = () => this._applySizes();

        this.settings.bind("show-internet", "showInternet", rebuildLeft);
        this.settings.bind("browser-app", "browserApp", rebuildLeft);
        this.settings.bind("show-email", "showEmail", rebuildLeft);
        this.settings.bind("email-app", "emailApp", rebuildLeft);
        this.settings.bind("show-favorites", "showFavorites", rebuildLeft);
        this.settings.bind("show-search", "showSearch", () => this._updateSearchVisibility());
        this.settings.bind("show-avatar", "showAvatar", () => this._refreshHeader());
        this.settings.bind("show-recent", "showRecent", rebuildLeft);
        this.settings.bind("recent-limit", "recentLimit", rebuildLeft);
        this.settings.bind("recent-apps", "recentApps");
        this.settings.bind("start-button-style", "startButtonStyle", () => this._updateStartButton());
        this.settings.bind("menu-label", "menuLabel", () => this._updateStartButton());
        this.settings.bind("menu-icon", "menuIcon", () => this._updateStartButton());
        this.settings.bind("menu-icon-size", "menuIconSize", () => this._updateStartButton());
        this.settings.bind("left-width", "leftWidth", resize);
        this.settings.bind("right-width", "rightWidth", resize);
        this.settings.bind("body-height", "bodyHeight", resize);
        this.settings.bind("large-icon-size", "largeIconSize", rebuildLeft);
        this.settings.bind("small-icon-size", "smallIconSize", () => this._buildRightColumn());
        this.settings.bind("all-programs-mode", "allProgramsMode", () => this._closePrograms());
        this.settings.bind("hover-delay", "hoverDelay");
        this.settings.bind("overlay-key", "overlayKey", () => this._updateKeybinding());
        this.settings.bind("xp-session-dialog", "xpSessionDialog", () => this._updateSessionDialog());
    }

    /* XP-style Log Off / Turn Off dialogs (see sessionDialog.js). */
    _updateSessionDialog() {
        if (!SessionDialog)
            return;
        try {
            if (this.xpSessionDialog)
                SessionDialog.enable(this, this._meta.path + "/assets/start-icon.svg");
            else
                SessionDialog.disable(this);
        } catch (e) {
            global.logError(`${UUID}: session dialog: ${e.message}`);
        }
    }

    /* Settings button callbacks (names referenced in settings-schema.json). */
    clearRecentApps() {
        this.settings.setValue("recent-apps", []);
        if (this.menu.isOpen)
            this._refreshLeft();
    }

    resetMenuSize() {
        for (let key of ["left-width", "right-width", "body-height", "large-icon-size", "small-icon-size"])
            this.settings.setValue(key, this.settings.getDefaultValue(key));
        this._applySizes();
    }

    launchMenuEditor() {
        this._spawn(["cinnamon-menu-editor"]);
    }

    /* -------------------------- panel button -------------------------- */

    _updateStartButton() {
        if (this.startButtonStyle)
            this.actor.add_style_class_name("luna-xp-start-button");
        else
            this.actor.remove_style_class_name("luna-xp-start-button");

        let icon = (this.menuIcon || "").trim();
        if (!icon) {
            this.set_applet_icon_path(this._meta.path + "/assets/start-icon.svg");
        } else if (GLib.path_is_absolute(icon) && GLib.file_test(icon, GLib.FileTest.EXISTS)) {
            this.set_applet_icon_path(icon);
        } else if (icon.endsWith("-symbolic")) {
            this.set_applet_icon_symbolic_name(icon);
        } else {
            this.set_applet_icon_name(icon);
        }

        if (this._applet_icon) {
            let size = Math.min(this.menuIconSize, this._panelHeight || this.menuIconSize);
            this._applet_icon.set_icon_size(size);
        }

        let vertical = this._orientation === St.Side.LEFT || this._orientation === St.Side.RIGHT;
        this.set_applet_label(vertical ? "" : (this.menuLabel || ""));
    }

    on_orientation_changed(orientation) {
        this._orientation = orientation;
        this._updateStartButton();
    }

    on_panel_icon_size_changed() {
        this._updateStartButton();
    }

    on_applet_clicked() {
        this.menu.toggle();
    }

    /* -------------------------- keybinding -------------------------- */

    _updateKeybinding() {
        this._removeKeybinding();
        if (!this.overlayKey)
            return;

        let toggle = () => this.menu.toggle();
        if (typeof Main.keybindingManager.addXletHotKey === "function") {
            Main.keybindingManager.addXletHotKey(this, "overlay-key", this.overlayKey, toggle);
        } else {
            Main.keybindingManager.addHotKey("luna-xp-overlay-key-" + this.instance_id, this.overlayKey, toggle);
        }
        this._hotkeyActive = true;
    }

    _removeKeybinding() {
        if (!this._hotkeyActive)
            return;
        if (typeof Main.keybindingManager.removeXletHotKey === "function")
            Main.keybindingManager.removeXletHotKey(this, "overlay-key");
        else
            Main.keybindingManager.removeHotKey("luna-xp-overlay-key-" + this.instance_id);
        this._hotkeyActive = false;
    }

    /* -------------------------- layout -------------------------- */

    _buildMenu() {
        let section = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(section);

        this._root = new St.BoxLayout({ style_class: "luna-xp-root", vertical: false });
        section.actor.add_actor(this._root);

        /* The start panel: header, body (two columns) and footer. */
        this._startPanel = new St.BoxLayout({ style_class: "luna-xp-panel", vertical: true });
        this._root.add(this._startPanel, { y_fill: true });

        /* Header */
        this._header = new St.BoxLayout({ style_class: "luna-xp-header" });
        this._avatarFrame = new St.Bin({ style_class: "luna-xp-avatar-frame" });
        this._header.add(this._avatarFrame, { y_fill: false, y_align: St.Align.MIDDLE });
        this._userLabel = new St.Label({ style_class: "luna-xp-user-name", y_align: Clutter.ActorAlign.CENTER });
        this._header.add(this._userLabel, { expand: true, y_fill: false, y_align: St.Align.MIDDLE });
        this._startPanel.add(this._header, { x_fill: true });
        this._startPanel.add(new St.Widget({ style_class: "luna-xp-header-line" }), { x_fill: true });

        /* Body */
        this._body = new St.BoxLayout({ style_class: "luna-xp-body", vertical: false });
        this._startPanel.add(this._body, { expand: true, x_fill: true, y_fill: true });

        /* Left column */
        this._left = new St.BoxLayout({ style_class: "luna-xp-left", vertical: true });
        this._body.add(this._left, { y_fill: true });

        this._leftScroll = new St.ScrollView({ style_class: "luna-xp-scroll luna-xp-left-scroll" });
        this._leftScroll.set_policy(St.PolicyType.NEVER, St.PolicyType.AUTOMATIC);
        this._leftScroll.set_clip_to_allocation(true);
        this._leftBox = new St.BoxLayout({ style_class: "luna-xp-left-box", vertical: true });
        this._leftScroll.add_actor(this._leftBox);
        this._left.add(this._leftScroll, { expand: true, x_fill: true, y_fill: true });

        this._searchEntry = new St.Entry({
            style_class: "luna-xp-search",
            hint_text: _("Search programs"),
            track_hover: true,
            can_focus: true,
        });
        this._searchEntry.set_primary_icon(themedIcon(["edit-find-symbolic", "system-search-symbolic"], 14, true));
        this._searchEntry.clutter_text.connect("text-changed", () => this._onSearchChanged());
        this._searchEntry.clutter_text.connect("activate", () => this._activateFirstResult());
        this._left.add(this._searchEntry, { x_fill: true });

        this._left.add(new St.Widget({ style_class: "luna-xp-separator luna-xp-all-programs-separator" }), { x_fill: true });

        this._allProgramsItem = new XpItem(this, {
            title: _("All Programs"),
            column: Column.LEFT,
            styleClass: "luna-xp-all-programs",
            bold: true,
            alignEnd: true,
            trailingIcon: themedIcon(["go-next-symbolic", "pan-end-symbolic"], 16, true),
            onActivate: () => this._onAllProgramsActivated(),
        });
        this._allProgramsItem.isAllPrograms = true;
        this._left.add(this._allProgramsItem.actor, { x_fill: true });

        /* Right column */
        this._right = new St.BoxLayout({ style_class: "luna-xp-right", vertical: true });
        this._body.add(this._right, { y_fill: true });
        this._buildRightColumn();

        /* Footer */
        this._footer = new St.BoxLayout({ style_class: "luna-xp-footer" });
        this._footer.add(new St.Widget({ x_expand: true }), { expand: true });
        let logOff = new XpFooterButton(this, ["system-log-out", "application-exit", "system-log-out-symbolic"],
                                        _("Log Off"), "luna-xp-logoff", () => {
            this.menu.close(false);
            this._session.LogoutRemote(0);
        });
        let turnOff = new XpFooterButton(this, ["system-shutdown", "system-shutdown-symbolic"],
                                         _("Turn Off Computer"), "luna-xp-turnoff", () => {
            this.menu.close(false);
            this._session.ShutdownRemote();
        });
        this._footerItems = [logOff, turnOff];
        this._footer.add(logOff.actor, { y_fill: false, y_align: St.Align.MIDDLE });
        this._footer.add(turnOff.actor, { y_fill: false, y_align: St.Align.MIDDLE });
        this._startPanel.add(this._footer, { x_fill: true });

        /* All Programs flyout (hidden until used). */
        this._flyout = new St.BoxLayout({ style_class: "luna-xp-flyout", vertical: false });
        this._flyout.hide();
        this._root.add(this._flyout, { y_fill: false, y_align: St.Align.END });

        this._catScroll = new St.ScrollView({ style_class: "luna-xp-scroll luna-xp-flyout-column" });
        this._catScroll.set_policy(St.PolicyType.NEVER, St.PolicyType.AUTOMATIC);
        this._catScroll.set_clip_to_allocation(true);
        this._catBox = new St.BoxLayout({ vertical: true, style_class: "luna-xp-flyout-box" });
        this._catScroll.add_actor(this._catBox);
        this._flyout.add(this._catScroll, { y_fill: true });

        this._appScroll = new St.ScrollView({ style_class: "luna-xp-scroll luna-xp-flyout-column luna-xp-flyout-apps" });
        this._appScroll.set_policy(St.PolicyType.NEVER, St.PolicyType.AUTOMATIC);
        this._appScroll.set_clip_to_allocation(true);
        this._appBox = new St.BoxLayout({ vertical: true, style_class: "luna-xp-flyout-box" });
        this._appScroll.add_actor(this._appBox);
        this._flyout.add(this._appScroll, { y_fill: true });
        this._appScroll.hide();

        this._applySizes();
        this._updateSearchVisibility();
    }

    _monitor() {
        return Main.layoutManager.findMonitorForActor(this.actor) || Main.layoutManager.primaryMonitor;
    }

    _applySizes() {
        if (!this._body)
            return;
        let monitor = this._monitor();
        let scale = global.ui_scale || 1;
        let bodyHeight = this.bodyHeight;
        if (monitor) {
            /* Leave room for the panel, header and footer on small screens. */
            let maxBody = Math.floor(monitor.height / scale) - 210;
            bodyHeight = Math.max(200, Math.min(bodyHeight, maxBody));
        }
        this._body.set_style(`height: ${bodyHeight}px;`);
        this._left.set_style(`width: ${this.leftWidth}px;`);
        this._right.set_style(`width: ${this.rightWidth}px;`);
    }

    _useInlinePrograms() {
        if (this.allProgramsMode === "inline")
            return true;
        /* Fall back to inline when a flyout would not fit on the monitor. */
        let monitor = this._monitor();
        if (!monitor)
            return false;
        let scale = global.ui_scale || 1;
        let needed = this.leftWidth + this.rightWidth + 2 * 220;
        return needed > Math.floor(monitor.width / scale);
    }

    _updateSearchVisibility() {
        if (!this._searchEntry)
            return;
        if (this.showSearch) {
            this._searchEntry.show();
        } else {
            this._searchEntry.hide();
            this._searchEntry.set_text("");
        }
    }

    /* -------------------------- header -------------------------- */

    _refreshHeader() {
        if (!this._userLabel || !this._user)
            return;

        let name = "";
        if (this._user.is_loaded)
            name = this._user.get_real_name() || "";
        if (!name) {
            name = GLib.get_real_name();
            if (!name || name === "Unknown")
                name = GLib.get_user_name();
        }
        this._userLabel.set_text(name);

        if (this.showAvatar) {
            if (!this._avatar) {
                this._avatar = new UserWidget.Avatar(this._user, {
                    iconSize: AVATAR_SIZE,
                    styleClass: "luna-xp-avatar",
                    reactive: false,
                });
                this._avatarFrame.set_child(this._avatar);
            }
            if (this._user.is_loaded)
                this._avatar.update();
            this._avatarFrame.show();
        } else {
            this._avatarFrame.hide();
        }
    }

    /* -------------------------- right column -------------------------- */

    _buildRightColumn() {
        if (!this._right)
            return;
        this._right.destroy_all_children();
        this._rightItems = [];
        let size = this.smallIconSize;

        let addItem = (params) => {
            params.column = Column.RIGHT;
            let item = new XpItem(this, params);
            this._rightItems.push(item);
            this._right.add(item.actor, { x_fill: true });
            return item;
        };
        let addSeparator = () => this._right.add(new St.Widget({ style_class: "luna-xp-separator luna-xp-right-separator" }), { x_fill: true });

        let places = [
            [GLib.UserDirectory.DIRECTORY_DOCUMENTS, _("My Documents"), ["folder-documents", "folder"]],
            [GLib.UserDirectory.DIRECTORY_PICTURES, _("My Pictures"), ["folder-pictures", "folder-images", "folder"]],
            [GLib.UserDirectory.DIRECTORY_MUSIC, _("My Music"), ["folder-music", "folder-sound", "folder"]],
        ];
        for (let [kind, title, icons] of places) {
            let path = specialDir(kind);
            if (!path)
                continue;
            addItem({
                title: title,
                bold: true,
                icon: themedIcon(icons, size),
                onActivate: () => this._openPath(path),
            });
        }
        addItem({
            title: _("My Computer"),
            bold: true,
            icon: themedIcon(["computer", "user-home"], size),
            onActivate: () => this._openComputer(),
        });

        addSeparator();

        let controlPanel = this._findApp(["cinnamon-settings.desktop"]);
        if (controlPanel) {
            addItem({
                title: _("Control Panel"),
                icon: themedIcon(["preferences-system", "cinnamon-settings", "preferences-desktop"], size),
                onActivate: () => this._launchApp(controlPanel, false),
            });
        }
        let printers = this._findApp(["system-config-printer.desktop", "org.gnome.Settings-printers-panel.desktop",
                                      "gnome-printers-panel.desktop"]);
        if (printers) {
            addItem({
                title: _("Printers and Faxes"),
                icon: themedIcon(["printer", "printer-symbolic"], size),
                onActivate: () => this._launchApp(printers, false),
            });
        }

        addSeparator();

        addItem({
            title: _("Search"),
            icon: themedIcon(["system-search", "edit-find"], size),
            onActivate: () => this._onSearchActivated(),
        });
        addItem({
            title: _("Run..."),
            icon: themedIcon(["system-run", "application-x-executable"], size),
            onActivate: () => {
                this.menu.close(false);
                Main.getRunDialog().open();
            },
        });
    }

    /* -------------------------- left column -------------------------- */

    _clearLeft() {
        this._removeInlineActions();
        for (let item of this._leftItems)
            item.destroy();
        this._leftItems = [];
        this._leftBox.destroy_all_children();
    }

    _addLeftItem(params) {
        params.column = Column.LEFT;
        let item = new XpItem(this, params);
        this._leftItems.push(item);
        this._leftBox.add(item.actor, { x_fill: true });
        return item;
    }

    _addLeftSeparator() {
        this._leftBox.add(new St.Widget({ style_class: "luna-xp-separator" }), { x_fill: true });
    }

    _appItemParams(app, iconSize, extra = {}) {
        let params = {
            title: app.get_name(),
            icon: app.create_icon_texture(iconSize),
            app: app,
            onActivate: () => this._launchApp(app, true),
            onSecondary: (item) => this._showInlineActions(item),
        };
        return Object.assign(params, extra);
    }

    _refreshLeft() {
        if (this._leftView === "search") {
            this._showSearchResults();
            return;
        }
        if (this._leftView === "programs") {
            this._showInlinePrograms();
            return;
        }

        this._clearLeft();
        let size = this.largeIconSize;
        let shown = new Set();

        let pinnedTop = [];
        if (this.showInternet) {
            let browser = this._resolveApp(this.browserApp, "http");
            if (browser)
                pinnedTop.push([browser, _("Internet")]);
        }
        if (this.showEmail) {
            let mail = this._resolveApp(this.emailApp, "mailto");
            if (mail)
                pinnedTop.push([mail, _("E-mail")]);
        }
        for (let [app, title] of pinnedTop) {
            if (shown.has(app.get_id()))
                continue;
            shown.add(app.get_id());
            this._addLeftItem(this._appItemParams(app, size, {
                title: title,
                subtitle: app.get_name(),
                bold: true,
                styleClass: "luna-xp-pinned-top",
            }));
        }

        let favorites = this.showFavorites ? AppFavorites.getAppFavorites().getFavorites() : [];
        let favoriteItems = favorites.filter(app => app && !shown.has(app.get_id()));

        if (pinnedTop.length > 0 && favoriteItems.length > 0)
            this._addLeftSeparator();
        for (let app of favoriteItems) {
            shown.add(app.get_id());
            this._addLeftItem(this._appItemParams(app, size));
        }

        if (this.showRecent) {
            let recent = [];
            for (let id of (this.recentApps || [])) {
                if (recent.length >= this.recentLimit)
                    break;
                if (shown.has(id))
                    continue;
                let app = this._appsys.lookup_app(id);
                if (!app)
                    continue;
                shown.add(id);
                recent.push(app);
            }
            if (recent.length > 0 && (pinnedTop.length > 0 || favoriteItems.length > 0))
                this._addLeftSeparator();
            for (let app of recent)
                this._addLeftItem(this._appItemParams(app, size, { styleClass: "luna-xp-recent" }));
        }

        if (this._leftItems.length === 0) {
            this._leftBox.add(new St.Label({
                text: _("Right-click a program in All Programs to pin it here."),
                style_class: "luna-xp-empty-label",
            }), { x_fill: true });
        }

        this._setAllProgramsLabel(false);
    }

    _setAllProgramsLabel(back) {
        this._allProgramsItem.label.set_text(back ? _("Back") : _("All Programs"));
        this._allProgramsItem.icon.set_gicon(Gio.ThemedIcon.new_from_names(back ? ["go-previous-symbolic", "pan-start-symbolic"]
                                                          : ["go-next-symbolic", "pan-end-symbolic"]));
    }

    /* Inline "Pin to Start menu" / "Unpin" actions shown under an app item. */
    _showInlineActions(item) {
        if (!item.app)
            return;
        let same = this._inlineActions && this._inlineActions.item === item;
        this._removeInlineActions();
        if (same)
            return;

        let favorites = AppFavorites.getAppFavorites();
        let id = item.app.get_id();
        let pinned = favorites.isFavorite(id);

        let box = new St.BoxLayout({ style_class: "luna-xp-inline-actions", vertical: true });
        let action = new St.Button({
            style_class: "luna-xp-inline-action",
            label: pinned ? _("Unpin from Start menu") : _("Pin to Start menu"),
            can_focus: true,
            track_hover: true,
            x_fill: true,
        });
        action._xpItem = { column: item.column, actor: action };
        action.connect("clicked", () => {
            box.hide();
            /* Defer destroying actors until the click has been delivered. */
            Mainloop.idle_add(() => {
                this._removeInlineActions();
                if (pinned)
                    favorites.removeFavorite(id);
                else
                    favorites.addFavorite(id);
                if (this._leftView === "default" && this.menu.isOpen)
                    this._refreshLeft();
                return false;
            });
        });
        box.add(action, { x_fill: true });

        let parent = item.actor.get_parent();
        if (!parent)
            return;
        parent.insert_child_above(box, item.actor);
        this._inlineActions = { item: item, actor: box, button: action };
        action.grab_key_focus();
    }

    _removeInlineActions() {
        if (!this._inlineActions)
            return;
        this._inlineActions.actor.destroy();
        this._inlineActions = null;
    }

    /* -------------------------- search -------------------------- */

    _searchText() {
        return this._searchEntry ? this._searchEntry.get_text().trim() : "";
    }

    _onSearchActivated() {
        let finder = this._findApp(["catfish.desktop", "org.xfce.Catfish.desktop"]);
        if (finder) {
            this._launchApp(finder, false);
            return;
        }
        if (this.showSearch) {
            this._searchEntry.grab_key_focus();
            return;
        }
        this._notifyError(_("Search"), _("No file search tool was found. Enable the program search box in the applet settings, or install Catfish."));
    }

    _onSearchChanged() {
        let text = this._searchText();
        if (text) {
            this._closeFlyout();
            this._leftView = "search";
            this._showSearchResults();
        } else if (this._leftView === "search") {
            this._leftView = "default";
            this._refreshLeft();
        }
    }

    _clearSearch() {
        if (this._searchEntry.get_text() !== "")
            this._searchEntry.set_text("");
    }

    _allApps() {
        let seen = new Set();
        let apps = [];
        for (let category of this._getCategories()) {
            for (let app of category.apps) {
                if (seen.has(app.get_id()))
                    continue;
                seen.add(app.get_id());
                apps.push(app);
            }
        }
        return apps;
    }

    _showSearchResults() {
        this._clearLeft();
        let query = decompose(this._searchText());
        if (!query)
            return;

        let scored = [];
        for (let app of this._allApps()) {
            let name = decompose(app.get_name());
            let score = -1;
            if (name.startsWith(query))
                score = 0;
            else if (name.includes(query))
                score = 1;
            else {
                let extra = [];
                try {
                    extra.push(app.get_description() || "");
                    extra.push(app.get_keywords ? (app.get_keywords() || "") : "");
                    let info = app.get_app_info();
                    if (info && info.get_generic_name)
                        extra.push(info.get_generic_name() || "");
                } catch (e) {
                    /* Some entries lack these fields: ignore. */
                }
                if (decompose(extra.join(" ")).includes(query))
                    score = 2;
            }
            if (score >= 0)
                scored.push([score, app]);
        }
        scored.sort((a, b) => a[0] - b[0] || a[1].get_name().localeCompare(b[1].get_name()));

        for (let [, app] of scored.slice(0, MAX_SEARCH_RESULTS))
            this._addLeftItem(this._appItemParams(app, this.smallIconSize, { styleClass: "luna-xp-search-result" }));

        if (scored.length === 0) {
            this._leftBox.add(new St.Label({
                text: _("No programs match your search."),
                style_class: "luna-xp-empty-label",
            }), { x_fill: true });
        }
        this._setAllProgramsLabel(false);
    }

    _activateFirstResult() {
        if (this._leftView !== "search" || this._leftItems.length === 0)
            return;
        let app = this._leftItems[0].app;
        if (app)
            this._launchApp(app, true);
    }

    /* -------------------------- All Programs -------------------------- */

    /* Returns [{dir, name, icon, apps: [Cinnamon.App]}] built from the native menu tree. */
    _getCategories() {
        if (this._categoryCache)
            return this._categoryCache;

        let categories = [];
        let tree = this._appsys.get_tree();
        let root = tree.get_root_directory();
        let iter = root.iter();
        let nextType;
        while ((nextType = iter.next()) !== CMenu.TreeItemType.INVALID) {
            if (nextType !== CMenu.TreeItemType.DIRECTORY)
                continue;
            let dir = iter.get_directory();
            if (dir.get_is_nodisplay())
                continue;
            let apps = new Map();
            this._loadDirectory(dir, apps);
            if (apps.size === 0)
                continue;
            let sorted = Array.from(apps.values()).sort((a, b) =>
                a.get_name().localeCompare(b.get_name(), undefined, { sensitivity: "base", ignorePunctuation: true }));
            categories.push({ dir: dir, id: dir.get_menu_id(), name: dir.get_name(), icon: dir.get_icon(), apps: sorted });
        }

        let bottom = ["other", "preferences", "administration"];
        categories.sort((a, b) => {
            let ia = bottom.indexOf(a.id.toLowerCase());
            let ib = bottom.indexOf(b.id.toLowerCase());
            if (ia < 0 && ib < 0)
                return a.name.localeCompare(b.name);
            if (ia < 0)
                return -1;
            if (ib < 0)
                return 1;
            return ia - ib;
        });

        this._categoryCache = categories;
        return categories;
    }

    _loadDirectory(dir, apps) {
        let iter = dir.iter();
        let nextType;
        while ((nextType = iter.next()) !== CMenu.TreeItemType.INVALID) {
            if (nextType === CMenu.TreeItemType.ENTRY) {
                let id = iter.get_entry().get_desktop_file_id();
                let app = this._appsys.lookup_app(id);
                if (app && !app.get_nodisplay() && !apps.has(app.get_id()))
                    apps.set(app.get_id(), app);
            } else if (nextType === CMenu.TreeItemType.DIRECTORY) {
                this._loadDirectory(iter.get_directory(), apps);
            }
        }
    }

    _categoryIcon(category, size) {
        if (category.icon)
            return new St.Icon({ gicon: category.icon, icon_size: size, icon_type: St.IconType.FULLCOLOR });
        return themedIcon(["applications-other", "folder"], size);
    }

    _onAllProgramsActivated() {
        if (this._leftView === "programs" || this._flyoutOpen) {
            this._closePrograms();
            this._allProgramsItem.actor.grab_key_focus();
            return;
        }
        this._openPrograms(true);
    }

    _openPrograms(focusFirst) {
        this._cancelTimeout("closeFlyout");
        if (this._useInlinePrograms()) {
            this._clearSearch();
            this._leftView = "programs";
            this._showInlinePrograms();
            if (focusFirst && this._leftItems.length > 0)
                this._leftItems[0].actor.grab_key_focus();
        } else {
            this._openFlyout(focusFirst);
        }
    }

    _closePrograms() {
        this._closeFlyout();
        if (this._leftView === "programs") {
            this._leftView = "default";
            if (this.menu && this.menu.isOpen)
                this._refreshLeft();
        }
    }

    _showInlinePrograms() {
        this._clearLeft();
        for (let category of this._getCategories()) {
            let header = new St.BoxLayout({ style_class: "luna-xp-inline-category" });
            header.add(this._categoryIcon(category, 16), { y_fill: false, y_align: St.Align.MIDDLE });
            header.add(new St.Label({ text: category.name, style_class: "luna-xp-inline-category-label" }),
                       { y_fill: false, y_align: St.Align.MIDDLE });
            this._leftBox.add(header, { x_fill: true });
            for (let app of category.apps)
                this._addLeftItem(this._appItemParams(app, this.smallIconSize, { styleClass: "luna-xp-inline-app" }));
        }
        this._setAllProgramsLabel(true);
    }

    _openFlyout(focusFirst) {
        if (!this._flyoutOpen) {
            this._buildCategoryColumn();
            let height = this._startPanel.get_height();
            if (height > 0)
                this._flyout.set_height(height);
            this._flyout.show();
            this._flyoutOpen = true;
            this._allProgramsItem.setSelected(true);
        }
        if (focusFirst && this._categoryItems.length > 0)
            this._categoryItems[0].actor.grab_key_focus();
    }

    _closeFlyout() {
        this._cancelTimeout("openFlyout");
        this._cancelTimeout("closeFlyout");
        this._cancelTimeout("openCategory");
        if (!this._flyoutOpen)
            return;
        this._flyoutOpen = false;
        this._activeCategory = null;
        /* Only hide here: this can run from inside an item's "clicked"
         * handler, so the columns are rebuilt (and old items destroyed)
         * the next time the flyout opens. */
        this._flyout.hide();
        this._appScroll.hide();
        for (let item of this._categoryItems)
            item.setSelected(false);
        this._allProgramsItem.setSelected(false);
    }

    _clearColumn(items, box) {
        for (let item of items)
            item.destroy();
        box.destroy_all_children();
    }

    _buildCategoryColumn() {
        this._clearColumn(this._categoryItems, this._catBox);
        this._categoryItems = [];
        this._clearColumn(this._appItems, this._appBox);
        this._appItems = [];
        this._activeCategory = null;
        for (let category of this._getCategories()) {
            let item = new XpItem(this, {
                title: category.name,
                icon: this._categoryIcon(category, this.smallIconSize),
                column: Column.CATEGORIES,
                arrow: true,
                styleClass: "luna-xp-category",
                onActivate: () => this._openCategory(item, true),
            });
            item.category = category;
            this._categoryItems.push(item);
            this._catBox.add(item.actor, { x_fill: true });
        }
    }

    _openCategory(item, focusFirst) {
        this._cancelTimeout("openCategory");
        if (this._activeCategory !== item) {
            if (this._activeCategory)
                this._activeCategory.setSelected(false);
            this._activeCategory = item;
            item.setSelected(true);

            this._clearColumn(this._appItems, this._appBox);
            this._appItems = [];
            for (let app of item.category.apps) {
                let appItem = new XpItem(this, this._appItemParams(app, this.smallIconSize, {
                    column: Column.APPS,
                    styleClass: "luna-xp-flyout-app",
                }));
                appItem.column = Column.APPS;
                this._appItems.push(appItem);
                this._appBox.add(appItem.actor, { x_fill: true });
            }
            this._appScroll.show();
            this._scrollTo(this._appScroll, null);
        }
        if (focusFirst && this._appItems.length > 0)
            this._appItems[0].actor.grab_key_focus();
    }

    /* -------------------------- hover / focus -------------------------- */

    _onItemHover(item) {
        let delay = Math.max(0, this.hoverDelay);

        if (item === this._allProgramsItem) {
            this._cancelTimeout("closeFlyout");
            if (!this._flyoutOpen && !this._useInlinePrograms())
                this._setTimeout("openFlyout", delay, () => this._openFlyout(false));
            return;
        }
        this._cancelTimeout("openFlyout");

        if (item.column === Column.CATEGORIES) {
            this._cancelTimeout("closeFlyout");
            this._setTimeout("openCategory", delay, () => this._openCategory(item, false));
            return;
        }
        if (item.column === Column.APPS) {
            this._cancelTimeout("closeFlyout");
            this._cancelTimeout("openCategory");
            return;
        }
        if (this._flyoutOpen)
            this._setTimeout("closeFlyout", delay + 200, () => this._closeFlyout());
    }

    _onItemFocus(item) {
        if (item.column === Column.LEFT)
            this._scrollTo(this._leftScroll, item.actor);
        else if (item.column === Column.CATEGORIES)
            this._scrollTo(this._catScroll, item.actor);
        else if (item.column === Column.APPS)
            this._scrollTo(this._appScroll, item.actor);
    }

    _scrollTo(scrollView, actor) {
        let adjustment = scrollView.get_vscroll_bar().get_adjustment();
        if (!actor || actor.get_parent() !== scrollView.get_child()) {
            if (!actor)
                adjustment.set_value(0);
            return;
        }
        let viewBox = scrollView.get_allocation_box();
        let viewHeight = viewBox.y2 - viewBox.y1;
        let box = actor.get_allocation_box();
        let value = adjustment.get_value();
        if (box.y1 < value)
            value = box.y1;
        else if (box.y2 > value + viewHeight)
            value = box.y2 - viewHeight;
        adjustment.set_value(value);
    }

    _setTimeout(name, delay, callback) {
        this._cancelTimeout(name);
        this._timeouts[name] = Mainloop.timeout_add(delay, () => {
            this._timeouts[name] = 0;
            callback();
            return false;
        });
    }

    _cancelTimeout(name) {
        if (this._timeouts[name]) {
            Mainloop.source_remove(this._timeouts[name]);
            this._timeouts[name] = 0;
        }
    }

    /* -------------------------- keyboard -------------------------- */

    _navActors(column) {
        let items;
        switch (column) {
            case Column.LEFT: {
                let actors = [];
                for (let child of this._leftBox.get_children()) {
                    if (child._xpItem)
                        actors.push(child);
                    else if (this._inlineActions && child === this._inlineActions.actor)
                        actors.push(this._inlineActions.button);
                }
                if (this.showSearch && this._searchEntry.visible)
                    actors.push(this._searchEntry);
                actors.push(this._allProgramsItem.actor);
                return actors.filter(a => a.visible);
            }
            case Column.RIGHT: items = this._rightItems; break;
            case Column.FOOTER: items = this._footerItems; break;
            case Column.CATEGORIES: items = this._categoryItems; break;
            case Column.APPS: {
                let actors = [];
                for (let child of this._appBox.get_children()) {
                    if (child._xpItem)
                        actors.push(child);
                    else if (this._inlineActions && child === this._inlineActions.actor)
                        actors.push(this._inlineActions.button);
                }
                return actors;
            }
            default: return [];
        }
        return items.map(i => i.actor).filter(a => a.visible);
    }

    _columnOf(actor) {
        if (!actor)
            return null;
        if (actor === this._searchEntry || actor === this._searchEntry.clutter_text)
            return Column.LEFT;
        if (actor._xpItem)
            return actor._xpItem.column;
        return null;
    }

    _focusIn(column, index) {
        let actors = this._navActors(column);
        if (actors.length === 0)
            return false;
        if (index < 0)
            index = actors.length - 1;
        index = Math.min(index, actors.length - 1);
        actors[index].grab_key_focus();
        return true;
    }

    _moveVertical(column, actor, delta) {
        let actors = this._navActors(column);
        if (actors.length === 0)
            return;
        let current = actor === this._searchEntry.clutter_text ? this._searchEntry : actor;
        let index = actors.indexOf(current);
        let next = index < 0 ? 0 : (index + delta + actors.length) % actors.length;
        actors[next].grab_key_focus();
    }

    _onMenuKeyPress(event) {
        let symbol = event.get_key_symbol();
        let focus = global.stage.get_key_focus();
        let column = this._columnOf(focus);
        let inEntry = focus === this._searchEntry || focus === this._searchEntry.clutter_text;

        switch (symbol) {
            case Clutter.KEY_Escape:
                if (this._inlineActions) {
                    let item = this._inlineActions.item;
                    this._removeInlineActions();
                    item.actor.grab_key_focus();
                } else if (this._flyoutOpen) {
                    this._closeFlyout();
                    this._allProgramsItem.actor.grab_key_focus();
                } else if (this._leftView === "programs") {
                    this._closePrograms();
                    this._allProgramsItem.actor.grab_key_focus();
                } else if (this._searchText()) {
                    this._clearSearch();
                    this._searchEntry.grab_key_focus();
                } else {
                    this.menu.close(false);
                }
                return Clutter.EVENT_STOP;

            case Clutter.KEY_Up:
            case Clutter.KEY_KP_Up:
            case Clutter.KEY_Down:
            case Clutter.KEY_KP_Down: {
                let delta = (symbol === Clutter.KEY_Up || symbol === Clutter.KEY_KP_Up) ? -1 : 1;
                if (!column) {
                    this._focusIn(Column.LEFT, delta > 0 ? 0 : -1);
                } else if (column === Column.FOOTER) {
                    if (delta < 0)
                        this._focusIn(Column.RIGHT, -1);
                } else {
                    this._moveVertical(column, focus, delta);
                }
                return Clutter.EVENT_STOP;
            }

            case Clutter.KEY_Right:
            case Clutter.KEY_KP_Right:
                if (inEntry)
                    return Clutter.EVENT_PROPAGATE;
                if (column === Column.LEFT) {
                    if (focus === this._allProgramsItem.actor && !this._useInlinePrograms())
                        this._openPrograms(true);
                    else
                        this._focusIn(Column.RIGHT, 0);
                } else if (column === Column.CATEGORIES && focus._xpItem) {
                    this._openCategory(focus._xpItem, true);
                } else if (column === Column.FOOTER) {
                    this._moveVertical(Column.FOOTER, focus, 1);
                } else if (!column) {
                    this._focusIn(Column.LEFT, 0);
                }
                return Clutter.EVENT_STOP;

            case Clutter.KEY_Left:
            case Clutter.KEY_KP_Left:
                if (inEntry)
                    return Clutter.EVENT_PROPAGATE;
                if (column === Column.RIGHT) {
                    this._focusIn(Column.LEFT, 0);
                } else if (column === Column.CATEGORIES) {
                    this._closeFlyout();
                    this._allProgramsItem.actor.grab_key_focus();
                } else if (column === Column.APPS) {
                    if (this._activeCategory)
                        this._activeCategory.actor.grab_key_focus();
                } else if (column === Column.FOOTER) {
                    this._moveVertical(Column.FOOTER, focus, -1);
                } else if (column === Column.LEFT && this._leftView === "programs") {
                    this._closePrograms();
                    this._allProgramsItem.actor.grab_key_focus();
                }
                return Clutter.EVENT_STOP;

            case Clutter.KEY_Tab:
            case Clutter.KEY_ISO_Left_Tab: {
                let order = [Column.LEFT, Column.RIGHT, Column.FOOTER];
                if (this._flyoutOpen)
                    order.splice(1, 0, Column.CATEGORIES);
                let index = order.indexOf(column);
                let delta = symbol === Clutter.KEY_ISO_Left_Tab ? -1 : 1;
                let next = order[(index < 0 ? 0 : index + delta + order.length) % order.length];
                this._focusIn(next, 0);
                return Clutter.EVENT_STOP;
            }

            case Clutter.KEY_Return:
            case Clutter.KEY_KP_Enter:
                if (inEntry) {
                    this._activateFirstResult();
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
        }

        /* Typing while an item has focus goes to the search box. */
        if (this.showSearch && !inEntry) {
            let state = event.get_state();
            let modifiers = Clutter.ModifierType.CONTROL_MASK | Clutter.ModifierType.MOD1_MASK |
                            Clutter.ModifierType.SUPER_MASK | Clutter.ModifierType.MOD4_MASK;
            let code = Clutter.keysym_to_unicode(symbol);
            if (!(state & modifiers) && code > 32 && code !== 127) {
                let text = this._searchEntry.clutter_text;
                this._searchEntry.grab_key_focus();
                text.insert_text(String.fromCodePoint(code), -1);
                text.set_cursor_position(-1);
                return Clutter.EVENT_STOP;
            }
        }
        return Clutter.EVENT_PROPAGATE;
    }

    /* -------------------------- open / close -------------------------- */

    _onOpenStateChanged(open) {
        if (open) {
            this.actor.add_style_pseudo_class("active");
            this._applySizes();
            this._buildRightColumn();
            this._refreshHeader();
            this._leftView = "default";
            this._refreshLeft();
            this._scrollTo(this._leftScroll, null);

            if (this.showSearch)
                global.stage.set_key_focus(this._searchEntry);
            else if (!this._focusIn(Column.LEFT, 0))
                this._focusIn(Column.RIGHT, 0);
        } else {
            this.actor.remove_style_pseudo_class("active");
            this._closeFlyout();
            this._removeInlineActions();
            this._clearSearch();
            this._leftView = "default";
        }
    }

    /* -------------------------- launching -------------------------- */

    _findApp(ids) {
        for (let id of ids) {
            let app = this._appsys.lookup_app(id);
            if (app)
                return app;
        }
        return null;
    }

    _resolveApp(configured, scheme) {
        let id = (configured || "").trim();
        if (id) {
            if (!id.endsWith(".desktop"))
                id += ".desktop";
            let app = this._appsys.lookup_app(id);
            if (app)
                return app;
        }
        try {
            let info = Gio.AppInfo.get_default_for_uri_scheme(scheme);
            if (info && info.get_id())
                return this._appsys.lookup_app(info.get_id());
        } catch (e) {
            global.logWarning(`${UUID}: no default handler for ${scheme}: ${e.message}`);
        }
        return null;
    }

    _launchApp(app, remember) {
        this.menu.close(false);
        try {
            app.open_new_window(-1);
        } catch (e) {
            this._notifyError(_("Could not start program"), `${app.get_name()}: ${e.message}`);
            return;
        }
        if (remember)
            this._rememberApp(app.get_id());
    }

    _rememberApp(id) {
        if (!this.showRecent || !id)
            return;
        let list = (this.recentApps || []).filter(x => x !== id);
        list.unshift(id);
        /* Keep a little more than shown, so pinned/hidden apps don't empty the list. */
        this.settings.setValue("recent-apps", list.slice(0, 20));
    }

    _openPath(path) {
        this.menu.close(false);
        try {
            let uri = Gio.File.new_for_path(path).get_uri();
            Gio.app_info_launch_default_for_uri(uri, global.create_app_launch_context());
        } catch (e) {
            this._notifyError(_("Could not open folder"), `${path}: ${e.message}`);
        }
    }

    _openComputer() {
        this.menu.close(false);
        try {
            let fileManager = Gio.AppInfo.get_default_for_type("inode/directory", false);
            let id = fileManager ? (fileManager.get_id() || "") : "";
            if (id.startsWith("nemo")) {
                fileManager.launch_uris(["computer:///"], global.create_app_launch_context());
                return;
            }
            let uri = Gio.File.new_for_path(GLib.get_home_dir()).get_uri();
            Gio.app_info_launch_default_for_uri(uri, global.create_app_launch_context());
        } catch (e) {
            this._notifyError(_("Could not open My Computer"), e.message);
        }
    }

    _spawn(argv) {
        try {
            Util.spawn(argv);
        } catch (e) {
            this._notifyError(_("Could not start program"), `${argv[0]}: ${e.message}`);
        }
    }

    _notifyError(title, details) {
        global.logError(`${UUID}: ${title}: ${details}`);
        try {
            Main.notifyError(title, details);
        } catch (e) {
            /* Notifications are optional. */
        }
    }

    /* -------------------------- teardown -------------------------- */

    on_applet_removed_from_panel() {
        this._removeKeybinding();
        if (SessionDialog) {
            try {
                SessionDialog.disable(this);
            } catch (e) {
                global.logError(`${UUID}: session dialog: ${e.message}`);
            }
        }
        for (let name of Object.keys(this._timeouts))
            this._cancelTimeout(name);
        this._signals.disconnectAllSignals();
        if (this._avatar)
            this._avatar = null;
        this.menu.close(false);
        this.menuManager.removeMenu(this.menu);
        this.menu.destroy();
        this.settings.finalize();
    }
}

function main(metadata, orientation, panelHeight, instanceId) {
    return new LunaXpMenuApplet(metadata, orientation, panelHeight, instanceId);
}
